"""Turns a filter into SQL and a sentence. The model never sees or writes either."""

from datetime import datetime, time, timedelta

from sqlalchemy import Float, case, cast, func, select
from sqlalchemy.orm import Session

from .. import ledger
from ..db import utcnow
from ..domain import PLANT_TZ, kg
from ..errors import NotFound
from ..models import (
    Anomaly,
    AnomalyStatus,
    Batch,
    BatchStatus,
    CustodyEvent,
    EventType,
    Partner,
    User,
    Vendor,
)
from .parser import Reading

STOCK = (BatchStatus.RECEIVED, BatchStatus.SEGREGATED, BatchStatus.PROCESSED, BatchStatus.READY)


def _spec(metric: str):
    """(value expression, date column, extra conditions, unit, sentence, needs events)"""
    loss = func.sum(CustodyEvent.input_kg - CustodyEvent.output_kg)
    fed = func.nullif(func.sum(CustodyEvent.input_kg), 0)
    processed = [CustodyEvent.type == EventType.PROCESSED]
    return {
        "received": (func.sum(Batch.intake_kg), Batch.created_at, [Batch.parent_id.is_(None)],
                     "kg", "{v} received", False),
        "dispatched": (func.sum(Batch.current_kg), Batch.dispatched_at,
                       [Batch.status == BatchStatus.DISPATCHED], "kg", "{v} dispatched", False),
        "co2e": (func.sum(Batch.co2e_kg), Batch.dispatched_at,
                 [Batch.status == BatchStatus.DISPATCHED], "kg",
                 "{v} of CO₂e avoided by dispatched material", False),
        "stock": (func.sum(Batch.current_kg), None, [Batch.status.in_(STOCK)], "kg",
                  "{v} in the plant now", False),
        "loads": (func.count(func.distinct(Batch.id)), Batch.created_at,
                  [Batch.parent_id.is_(None)], "count", "{v} loads received", False),
        "contamination": (func.avg(Batch.contamination_pct), Batch.created_at,
                          [Batch.parent_id.is_(None), Batch.contamination_pct.is_not(None)],
                          "pct", "Average contamination was {v}", False),
        "trust": (func.avg(Batch.trust_score), Batch.created_at, [], "score",
                  "Average trust score was {v}", False),
        "yield": (cast(func.sum(CustodyEvent.output_kg), Float) / fed * 100, CustodyEvent.at,
                  processed, "pct", "Processing recovered {v} of what went in", True),
        "loss": (loss, CustodyEvent.at, processed, "kg", "{v} lost in processing", True),
        "flags": (func.sum(case((Anomaly.status == AnomalyStatus.OPEN, 1), else_=0)),
                  None, [], "count", "{v} flags open", False),
    }[metric]


def _show(value, unit: str) -> str:
    if unit == "kg":
        return kg(float(value))
    if unit == "pct":
        return f"{float(value):.1f}%"
    if unit == "score":
        return f"{float(value):.0f} of 100"
    return f"{int(value):,}"


def run(db: Session, r: Reading) -> dict:
    metric = r.metric or "received"
    value, when, conditions, unit, sentence, needs_events = _spec(metric)
    group = {"material": Batch.material, "vendor": Vendor.name}.get(r.group_by)
    if r.group_by == "month" and when is not None:
        # Months of the plant's clock, like the reports.
        group = func.strftime("%Y-%m", when, "+330 minutes") if db.bind.dialect.name == "sqlite" \
            else func.to_char(func.timezone(PLANT_TZ.key, when), "YYYY-MM")

    def build(*columns):
        q = select(*columns).select_from(Batch).join(Vendor, Vendor.id == Batch.vendor_id)
        if needs_events:
            q = q.join(CustodyEvent, CustodyEvent.batch_id == Batch.id)
        if metric == "flags":
            q = q.join(Anomaly, Anomaly.batch_id == Batch.id)
        q = q.where(*conditions)
        if r.material:
            q = q.where(Batch.material == r.material)
        if r.vendor_id:
            q = q.where(Batch.vendor_id == r.vendor_id)
        if when is not None and r.group_by != "month":
            start, end = period
            q = q.where(when >= start, when < end)
        return q

    today = utcnow().astimezone(PLANT_TZ).date()
    first, last = r.period or (today - timedelta(days=29), today)
    period = (datetime.combine(first, time(), PLANT_TZ),
              datetime.combine(last + timedelta(days=1), time(), PLANT_TZ))

    total = db.scalar(build(value))
    scope = []
    if r.material:
        from ..domain import MATERIALS
        from ..models import Material

        scope.append(f"of {MATERIALS[Material(r.material)].label}")
    if r.vendor_id:
        scope.append(f"from {db.get(Vendor, r.vendor_id).name}")
    if when is not None and r.group_by != "month":
        scope.append(r.period_label or "in the last 30 days")
    tail = (" " + " ".join(scope)) if scope else ""
    if total is None:
        return {"kind": "answer", "text": f"No records match{tail or ' that'}."}
    text = sentence.format(v=_show(total, unit)) + tail + "."
    reply = {"kind": "answer", "text": text}
    if group is not None:
        rows = db.execute(
            build(group.label("g"), value.label("v")).group_by(group)
            .order_by(group if r.group_by == "month" else value.desc()).limit(12)).all()
        rows = [(g, v) for g, v in rows if v]
        heading = {"received": "Received", "dispatched": "Dispatched", "co2e": "CO₂e avoided",
                   "stock": "In the plant", "loads": "Loads", "contamination": "Contamination",
                   "yield": "Recovered", "loss": "Lost", "flags": "Open flags",
                   "trust": "Trust score"}[metric]
        reply |= {"columns": [r.group_by.capitalize(), heading],
                  "rows": [[str(g), _show(v, unit)] for g, v in rows]}
        if rows and r.group_by != "month":
            reply["text"] += f" Highest: {rows[0][0]}, {_show(rows[0][1], unit)}."
    if metric == "flags":
        reply["link"] = "/flags"
    return reply


def batch_status(db: Session, batch_id: str) -> dict:
    b = db.get(Batch, batch_id)
    if b is None:
        raise NotFound(f"There is no batch {batch_id}.")
    rows = []
    for e in b.events:
        weight = e.output_kg if e.output_kg is not None else e.input_kg
        rows.append([e.type.replace("_", " ").capitalize(),
                     f"{e.at.astimezone(PLANT_TZ):%d %b %Y, %H:%M}",
                     kg(weight) if weight is not None else ""])
    open_flags = sum(a.status == AnomalyStatus.OPEN for a in b.anomalies)
    text = (f"{b.id} is {b.status.lower()}: {kg(b.current_kg)} of {b.material} from "
            f"{b.vendor.name}, trust score {b.trust_score}.")
    if b.partner_id:
        text += f" Sold to {db.get(Partner, b.partner_id).name}, and its passport is sealed."
    if open_flags:
        text += f" {open_flags} flag{'s' if open_flags > 1 else ''} waiting for review."
    if problem := ledger.verify_chain(b):
        text += f" Its records do not verify: {problem}"
    return {"kind": "answer", "text": text, "columns": ["Step", "When", "Weight"], "rows": rows,
            "link": f"/batches/{b.id}"}


def my_pickups(db: Session, user: User) -> dict:
    from ..models import Pickup, PickupStatus

    today = f"{utcnow().astimezone(PLANT_TZ):%Y-%m-%d}"
    rows = db.scalars(select(Pickup).where(
        Pickup.worker_id == user.id, Pickup.status == PickupStatus.ASSIGNED,
        Pickup.due_on <= today)).all()
    if not rows:
        return {"kind": "answer", "text": "You have no pickups left today."}
    return {"kind": "answer", "text": f"You have {len(rows)} pickups left today.",
            "columns": ["Bin", "Place"], "rows": [[p.bin_id, p.bin.name] for p in rows],
            "link": "/pickups"}
