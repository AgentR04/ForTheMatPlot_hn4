"""A small model of the plant, used where no real records exist.

It feeds two things: the training set for the models, and the demo plant's history. It is not
evidence about real recycling. The shape follows the published direction of each effect (dirty and
wet input loses more, small lots lose more to handling); the sizes are assumptions.
"""

from dataclasses import dataclass

import numpy as np

from .domain import MATERIALS
from .models import Material

SORTED_MATERIALS = [m for m in Material if m != Material.MIXED]
MONSOON = {6, 7, 8, 9}
BASE_CONTAMINATION = {
    Material.PET: 4.5, Material.HDPE: 3.5, Material.ALUMINIUM: 2.0, Material.CARDBOARD: 5.0,
    Material.EWASTE: 3.0, Material.OIL: 4.0, Material.MIXED: 9.0,
}


@dataclass
class Run:
    loss_pct: float
    duration_min: float


def contamination(rng: np.random.Generator, material: Material, vendor_quality: float) -> float:
    """vendor_quality is 1.0 for typical; higher is dirtier."""
    mean = BASE_CONTAMINATION[material] * vendor_quality
    return float(np.clip(rng.gamma(shape=6, scale=mean / 6), 0.2, 45))


def processing(rng: np.random.Generator, material: Material, kg: float, contamination_pct: float,
               month: int) -> Run:
    facts = MATERIALS[material]
    loss = facts.loss_mean - 0.75 * BASE_CONTAMINATION[material] + 0.75 * contamination_pct
    if month in MONSOON:
        loss += {Material.CARDBOARD: 4.0, Material.PET: 1.2}.get(material, 0.6)
    loss += 2.5 * np.exp(-kg / 120)
    loss += max(0.0, contamination_pct - 10) * 0.35  # very dirty loads clog the washer
    loss += rng.normal(0, 1.3)
    rate = facts.max_kg_per_min * float(np.clip(rng.normal(0.42, 0.07), 0.22, 0.75))
    return Run(float(np.clip(loss, 0.5, 60)), kg / rate)


def training_rows(n: int, seed: int) -> list[dict]:
    rng = np.random.default_rng(seed)
    vendors = rng.lognormal(0, 0.35, size=24)
    rows = []
    for i in range(n):
        material = SORTED_MATERIALS[rng.integers(len(SORTED_MATERIALS))]
        vendor = int(rng.integers(len(vendors)))
        kg = float(np.clip(rng.lognormal(4.9, 0.9), 8, 3000))
        month = int(rng.integers(1, 13))
        dirt = contamination(rng, material, vendors[vendor])
        # The worker's reading of contamination is an estimate, not the true value.
        read = float(np.clip(dirt * rng.normal(1, 0.15), 0, 50))
        if rng.random() < 0.25:  # sorted from a mixed load: cleaner, and not measured again
            dirt, read = dirt / 2, None
        run = processing(rng, material, kg, dirt, month)
        rows.append({
            "material": material, "kg": kg, "contamination_pct": read, "vendor": vendor,
            "vendor_contamination": BASE_CONTAMINATION[material] * vendors[vendor],
            "month": month, "yield_pct": 100 - run.loss_pct, "loss_pct": run.loss_pct,
            "duration_min": run.duration_min, "order": i,
        })
    return rows


def with_faults(rows: list[dict], share: float, seed: int) -> tuple[list[dict], list[bool]]:
    """Copy rows and tamper with some, to measure what the checks catch."""
    rng = np.random.default_rng(seed)
    out, labels = [], []
    for row in rows:
        row = dict(row)
        bad = bool(rng.random() < share)
        if bad:
            kind = rng.integers(4)
            if kind == 0:  # material taken out
                row["loss_pct"] += rng.uniform(8, 25)
            elif kind == 1:  # weight added
                row["loss_pct"] = -rng.uniform(3, 15)
            elif kind == 2:  # step skipped
                row["duration_min"] *= rng.uniform(0.1, 0.4)
            else:  # a quieter mix of both
                row["loss_pct"] += rng.uniform(4, 9)
                row["duration_min"] *= rng.uniform(0.45, 0.65)
        out.append(row)
        labels.append(bad)
    return out, labels
