"""Yield prediction and the statistical anomaly check.

    python -m app.ml train            train on simulated runs
    python -m app.ml train --plant    train on this plant's own records, if there are enough
"""

import argparse
import json
import logging
from dataclasses import dataclass
from datetime import UTC, datetime
from functools import lru_cache

import joblib
import numpy as np
from sklearn.ensemble import HistGradientBoostingRegressor, IsolationForest
from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .config import get_settings
from .domain import MATERIALS
from .models import Batch, Material

log = logging.getLogger("circulens.ml")
MATERIAL_CODES = {m.value: i for i, m in enumerate(Material)}
SEED = 20260325
MIN_PLANT_ROWS = 400
FLAG_SHARE = 0.01


@dataclass
class YieldPrediction:
    version: str
    low: float
    mid: float
    high: float


def _yield_features(material, kg, contamination_pct, vendor_contamination, month) -> list[float]:
    angle = 2 * np.pi * month / 12
    nan = float("nan")
    return [
        MATERIAL_CODES[str(material)], np.log1p(kg),
        nan if contamination_pct is None else contamination_pct,
        nan if vendor_contamination is None else vendor_contamination,
        np.sin(angle), np.cos(angle),
    ]


def _run_features(material, kg, loss, duration_min, contamination_pct) -> list[float]:
    """Relative to what is normal for the material, so one forest serves them all."""
    facts = MATERIALS[Material(material)]
    dirt = 5.0 if contamination_pct is None else contamination_pct
    return [
        (loss - facts.loss_mean) / facts.loss_std,
        kg / duration_min / facts.max_kg_per_min,
        dirt / 5.0,
        (loss - dirt) / facts.loss_mean,
    ]


def _path():
    return get_settings().data_dir / "models.joblib"


@lru_cache
def _models() -> dict | None:
    path = _path()
    if not path.exists():
        log.warning("no trained models at %s; run: python -m app.ml train", path)
        return None
    return joblib.load(path)


def info() -> dict | None:
    models = _models()
    return models["info"] if models else None


def predict_yield(material, kg, contamination_pct, vendor_contamination, month):
    models = _models()
    if models is None:
        return None
    x = np.array([_yield_features(material, kg, contamination_pct, vendor_contamination, month)])
    low, mid, high = (float(np.clip(models["yield"][q].predict(x)[0], 0, 100))
                      for q in (0.1, 0.5, 0.9))
    pad = models["pad"]
    low, high = min(low - pad, mid), max(high + pad, mid)
    return YieldPrediction(models["info"]["version"], round(max(low, 0), 1), round(mid, 1),
                           round(min(high, 100), 1))


def unusual_score(material, kg, loss, duration_min, contamination_pct) -> float | None:
    """Above zero is more unusual than 99% of normal training runs."""
    models = _models()
    if models is None:
        return None
    x = np.array([_run_features(material, kg, loss, duration_min, contamination_pct)])
    return float(-models["forest"].score_samples(x)[0] - models["forest_limit"])


def vendor_contamination(db: Session, vendor_id: str) -> float | None:
    avg, n = db.execute(
        select(func.avg(Batch.contamination_pct), func.count(Batch.contamination_pct)).where(
            Batch.vendor_id == vendor_id, Batch.parent_id.is_(None)
        )
    ).one()
    return float(avg) if n >= 3 else None


def _fit(rows: list[dict]):
    x = np.array([_yield_features(r["material"], r["kg"], r["contamination_pct"],
                                  r["vendor_contamination"], r["month"]) for r in rows])
    y = np.array([r["yield_pct"] for r in rows])
    models = {
        q: HistGradientBoostingRegressor(
            loss="quantile", quantile=q, categorical_features=[0], max_iter=220,
            learning_rate=0.06, max_leaf_nodes=15, min_samples_leaf=25, l2_regularization=1.0,
            random_state=SEED,
        ).fit(x, y)
        for q in (0.1, 0.5, 0.9)
    }
    runs = np.array([_run_features(r["material"], r["kg"], r["loss_pct"], r["duration_min"],
                                   r["contamination_pct"]) for r in rows])
    forest = IsolationForest(n_estimators=150, random_state=SEED).fit(runs)
    limit = float(np.quantile(-forest.score_samples(runs), 1 - FLAG_SHARE))
    return models, forest, limit, x, y


def _rules_catch(row: dict) -> bool:
    facts = MATERIALS[Material(row["material"])]
    return (
        row["loss_pct"] > facts.loss_mean + 3 * facts.loss_std
        or row["loss_pct"] < -2
        or row["kg"] / row["duration_min"] > facts.max_kg_per_min
    )


def _detection(caught: list[bool], truth: list[bool]) -> dict:
    hits = sum(c and t for c, t in zip(caught, truth, strict=True))
    clean = len(truth) - sum(truth)
    false = sum(c and not t for c, t in zip(caught, truth, strict=True))
    return {
        "precision": round(hits / max(1, sum(caught)), 3),
        "recall": round(hits / max(1, sum(truth)), 3),
        "false_alarm_rate": round(false / max(1, clean), 4),
    }


def _plant_rows() -> list[dict]:
    from .db import SessionLocal
    from .models import AnomalyStatus, CustodyEvent, EventType

    rows = []
    with SessionLocal() as db:
        events = db.scalars(
            select(CustodyEvent).where(CustodyEvent.type == EventType.PROCESSED)
            .order_by(CustodyEvent.at)
        )
        for e in events:
            b = e.batch
            # Confirmed faults are not what normal looks like.
            if any(a.status == AnomalyStatus.CONFIRMED for a in b.anomalies):
                continue
            if not e.duration_min or e.output_kg > e.input_kg:
                continue
            y = e.output_kg / e.input_kg * 100
            rows.append({
                "material": b.material, "kg": e.input_kg, "month": e.at.month,
                "contamination_pct": b.contamination_pct, "yield_pct": y, "loss_pct": 100 - y,
                "vendor_contamination": vendor_contamination(db, b.vendor_id),
                "duration_min": e.duration_min,
            })
    return rows


def train(from_plant: bool = False, n: int = 6000) -> dict:
    from .simulator import training_rows, with_faults

    rows = _plant_rows() if from_plant else training_rows(n, SEED)
    if from_plant and len(rows) < MIN_PLANT_ROWS:
        raise SystemExit(
            f"This plant has {len(rows)} usable runs. Training needs {MIN_PLANT_ROWS}."
        )
    # Oldest 70% to fit, next 15% to size the interval, newest 15% to report on.
    a, b = int(len(rows) * 0.70), int(len(rows) * 0.85)
    fit, calibrate, test = rows[:a], rows[a:b], rows[b:]
    models, forest, limit, _, _ = _fit(fit)

    def xy(part):
        x = np.array([_yield_features(r["material"], r["kg"], r["contamination_pct"],
                                      r["vendor_contamination"], r["month"]) for r in part])
        return x, np.array([r["yield_pct"] for r in part])

    # Conformal step: widen the interval by what calibration says it misses.
    cx, cy = xy(calibrate)
    miss = np.maximum(models[0.1].predict(cx) - cy, cy - models[0.9].predict(cx))
    pad = float(np.quantile(miss, min(1.0, 0.8 * (1 + 1 / len(cy)))))

    x, y = xy(test)
    mid = models[0.5].predict(x)
    means = {m: np.mean([r["yield_pct"] for r in fit if r["material"] == m])
             for m in {r["material"] for r in fit}}
    overall = np.mean([r["yield_pct"] for r in fit])
    base = np.array([means.get(r["material"], overall) for r in test])
    inside = (y >= models[0.1].predict(x) - pad) & (y <= models[0.9].predict(x) + pad)

    faulty, truth = with_faults(test, 0.12, SEED + 1)
    rules = [_rules_catch(r) for r in faulty]
    runs = np.array([_run_features(r["material"], r["kg"], r["loss_pct"], r["duration_min"],
                                   r["contamination_pct"]) for r in faulty])
    odd = list(-forest.score_samples(runs) > limit)
    both = [r or o for r, o in zip(rules, odd, strict=True)]

    now = datetime.now(UTC)
    info_ = {
        "version": f"{'plant' if from_plant else 'sim'}-{now:%Y%m%d}",
        "trained_at": now.isoformat(timespec="seconds"),
        "source": "plant records" if from_plant else "simulated runs",
        "rows": {"fit": len(fit), "calibrate": len(calibrate), "test": len(test)},
        "yield": {
            "mae_model": round(float(np.mean(np.abs(mid - y))), 2),
            "mae_material_average": round(float(np.mean(np.abs(base - y))), 2),
            "interval_target": 0.8,
            "interval_coverage": round(float(np.mean(inside)), 3),
        },
        "faults": {
            "rules": _detection(rules, truth),
            "forest": _detection(odd, truth),
            "together": _detection(both, truth),
        },
    }
    path = _path()
    path.parent.mkdir(parents=True, exist_ok=True)
    joblib.dump({"yield": models, "pad": pad, "forest": forest, "forest_limit": limit,
                 "info": info_}, path, compress=3)
    _models.cache_clear()
    return info_


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("command", choices=["train"])
    parser.add_argument("--plant", action="store_true")
    # Imported under its real name so the pickled cache and this process agree.
    from app import ml

    print(json.dumps(ml.train(parser.parse_args().plant), indent=2))
