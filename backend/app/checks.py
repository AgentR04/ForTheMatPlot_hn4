"""Anomaly rules, the statistical check, and the trust score.

Every flag stores the numbers that caused it, and its explanation is written from those numbers.
"""

from datetime import datetime

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from . import ml
from .db import utcnow
from .domain import MATERIALS, kg, loss_pct
from .models import (
    Anomaly,
    AnomalyStatus,
    Batch,
    BatchStatus,
    CustodyEvent,
    EventType,
    Material,
    Pickup,
    Severity,
    Vendor,
)

SCALE_TOLERANCE = 0.02  # two weighbridges can honestly disagree by this much
FAR_FROM_BIN_M = 500
MIN_HISTORY = 20

RULE_LABELS = {
    "WEIGHT_GAIN": "Weight went up",
    "EXCESSIVE_LOSS": "Unusual loss",
    "TOO_FAST": "Processed too fast",
    "UNACCOUNTED": "Material unaccounted for",
    "TRANSIT_LOSS": "Lighter on arrival",
    "FAR_FROM_BIN": "Scanned away from the bin",
    "VENDOR_QUALITY": "Dirtier than usual for this vendor",
    "UNUSUAL_PATTERN": "Unusual combination of readings",
}


def loss_baseline(db: Session, material: str) -> tuple[float, float, int]:
    """Mean and spread of processing loss for a material, from this plant once it has history."""
    rows = db.execute(
        select(CustodyEvent.input_kg, CustodyEvent.output_kg)
        .join(Batch, Batch.id == CustodyEvent.batch_id)
        .where(CustodyEvent.type == EventType.PROCESSED, Batch.material == material)
        .order_by(CustodyEvent.id.desc())
        .limit(300)
    ).all()
    losses = sorted(loss_pct(i, o) for i, o in rows if i and o is not None and 0 <= o <= i)
    facts = MATERIALS[Material(material)]
    if len(losses) < MIN_HISTORY:
        return facts.loss_mean, facts.loss_std, len(losses)
    # Median and quartiles, so earlier faults do not stretch the limit and hide new ones.
    n = len(losses)
    median = losses[n // 2]
    spread = (losses[(3 * n) // 4] - losses[n // 4]) / 1.35
    return median, max(spread, 1.0), n


def _flag(db, batch, event, rule, severity, explanation, at: datetime | None = None, **evidence):
    anomaly = Anomaly(
        batch_id=batch.id,
        event_id=event.id if event else None,
        rule=rule,
        severity=severity,
        explanation=explanation,
        evidence=evidence,
        status=AnomalyStatus.OPEN,
        created_at=at or utcnow(),
    )
    batch.anomalies.append(anomaly)
    return anomaly


def check_receipt(db: Session, batch: Batch, event: CustodyEvent, pickup: Pickup | None) -> None:
    if pickup:
        if pickup.distance_m is not None and pickup.distance_m > FAR_FROM_BIN_M:
            _flag(
                db, batch, event, "FAR_FROM_BIN", Severity.MEDIUM,
                f"The scan for {pickup.bin_id} was made {pickup.distance_m / 1000:.1f} km from "
                "where the bin stands. The code may have been scanned from a photo, or the bin "
                "has moved.",
                event.at, distance_m=pickup.distance_m, limit_m=FAR_FROM_BIN_M,
            )
        est = pickup.estimated_kg
        if est and batch.intake_kg < est * 0.65 and est - batch.intake_kg > 10:
            gap = est - batch.intake_kg
            _flag(
                db, batch, event, "TRANSIT_LOSS", Severity.MEDIUM,
                f"The worker estimated {kg(est)} at the bin and the weighbridge read "
                f"{kg(batch.intake_kg)}, {kg(gap)} less. Material may have left the load on the "
                "way, or the estimate was too high.",
                event.at, estimated_kg=est, weighed_kg=batch.intake_kg,
            )
    if batch.contamination_pct is not None:
        avg, n = db.execute(
            select(func.avg(Batch.contamination_pct), func.count(Batch.contamination_pct)).where(
                Batch.vendor_id == batch.vendor_id,
                Batch.material == batch.material,
                Batch.parent_id.is_(None),
                Batch.id != batch.id,
            )
        ).one()
        if n >= 5 and batch.contamination_pct > max(avg * 2, 6):
            name = db.get(Vendor, batch.vendor_id).name
            _flag(
                db, batch, event, "VENDOR_QUALITY", Severity.LOW,
                f"This load is {batch.contamination_pct:.1f}% contaminated. {name} usually brings "
                f"{avg:.1f}% for this material. Expect a lower yield.",
                event.at, contamination_pct=batch.contamination_pct, usual_pct=round(avg, 1),
                loads_compared=n,
            )


def check_segregation(db: Session, batch: Batch, event: CustodyEvent, reject_kg: float) -> None:
    accounted = event.output_kg + reject_kg
    gap = event.input_kg - accounted
    if gap < -event.input_kg * SCALE_TOLERANCE:
        _flag(
            db, batch, event, "WEIGHT_GAIN", Severity.HIGH,
            f"Sorting {kg(event.input_kg)} produced {kg(accounted)}. Sorting cannot add weight, "
            "so a reading is wrong or other material was mixed in.",
            event.at, input_kg=event.input_kg, output_kg=accounted,
        )
    elif gap > event.input_kg * 0.10:
        _flag(
            db, batch, event, "UNACCOUNTED", Severity.HIGH,
            f"{kg(event.input_kg)} went into sorting but only {kg(accounted)} was weighed out, "
            f"counting rejects. {kg(gap)} has no record.",
            event.at, input_kg=event.input_kg, output_kg=accounted, missing_kg=round(gap, 1),
        )


def check_processing(db: Session, batch: Batch, event: CustodyEvent) -> None:
    facts = MATERIALS[Material(batch.material)]
    lost = loss_pct(event.input_kg, event.output_kg)
    flagged = False
    if event.output_kg > event.input_kg * (1 + SCALE_TOLERANCE):
        _flag(
            db, batch, event, "WEIGHT_GAIN", Severity.HIGH,
            f"{kg(event.input_kg)} went in and {kg(event.output_kg)} came out. Processing cannot "
            "add weight, so a reading is wrong, the material was wet, or other material was "
            "mixed in.",
            event.at, input_kg=event.input_kg, output_kg=event.output_kg,
        )
        flagged = True
    mean, std, n = loss_baseline(db, batch.material)
    limit = mean + 3 * std
    if lost > limit:
        _flag(
            db, batch, event, "EXCESSIVE_LOSS",
            Severity.HIGH if lost > mean + 5 * std else Severity.MEDIUM,
            f"{lost:.1f}% of this batch was lost in processing. {facts.label} here usually loses "
            f"about {mean:.0f}%, and rarely more than {limit:.0f}%. Check the reject bin and the "
            "scale readings.",
            event.at, loss_pct=lost, usual_pct=round(mean, 1), limit_pct=round(limit, 1),
            batches_compared=n,
        )
        flagged = True
    if event.duration_min:
        rate = event.input_kg / event.duration_min
        if rate > facts.max_kg_per_min:
            minimum = event.input_kg / facts.max_kg_per_min
            _flag(
                db, batch, event, "TOO_FAST", Severity.MEDIUM,
                f"{kg(event.input_kg)} was recorded as processed in {event.duration_min:.0f} "
                f"minutes. The line needs at least {minimum:.0f} minutes for that much, so a step "
                "may have been skipped or the time entered wrongly.",
                event.at, duration_min=event.duration_min, minimum_min=round(minimum),
            )
            flagged = True
        if not flagged:
            score = ml.unusual_score(
                batch.material, event.input_kg, lost, event.duration_min, batch.contamination_pct
            )
            if score is not None and score > 0:
                _flag(
                    db, batch, event, "UNUSUAL_PATTERN", Severity.LOW,
                    f"Each reading is within limits, but {lost:.1f}% loss at "
                    f"{rate:.1f} kg a minute is a rare combination for {facts.label}. Worth a "
                    "quick look.",
                    event.at, loss_pct=lost, kg_per_min=round(rate, 1), score=round(score, 3),
                )


def _lineage(db: Session, batch: Batch) -> list[Batch]:
    chain = [batch]
    while chain[-1].parent_id:
        chain.append(db.get(Batch, chain[-1].parent_id))
    return chain


def score_trust(db: Session, batch: Batch) -> None:
    """Five factors, 100 points. Each keeps the sentence that explains it."""
    chain = _lineage(db, batch)
    events = {e.type: e for b in reversed(chain) for e in b.events}
    pickup = db.scalar(select(Pickup).where(Pickup.batch_id == chain[-1].id))
    factors = []

    def add(key, label, points, out_of, reason):
        factors.append(
            {"key": key, "label": label, "points": points, "out_of": out_of, "reason": reason}
        )

    if pickup is None:
        add("origin", "Origin", 12, 25, "Bought at the gate, so there is no scan at a bin.")
    elif pickup.distance_m is None:
        add("origin", "Origin", 17, 25, "Scanned at pickup, but the phone gave no location.")
    elif pickup.distance_m > FAR_FROM_BIN_M:
        add("origin", "Origin", 5, 25,
            f"Scanned {pickup.distance_m / 1000:.1f} km away from the bin.")
    else:
        add("origin", "Origin", 25, 25, f"Scanned within {pickup.distance_m:.0f} m of the bin.")

    processed = events.get(EventType.PROCESSED)
    if processed is None:
        add("mass", "Mass balance", 25, 25, "No processing losses recorded yet.")
    else:
        mean, std, _ = loss_baseline(db, batch.material)
        lost = loss_pct(processed.input_kg, processed.output_kg)
        off = abs(lost - mean) / std
        points = 25 if off <= 2 else 15 if off <= 3 else 5
        if lost < -SCALE_TOLERANCE * 100:
            points = 0
        add("mass", "Mass balance", points, 25,
            f"{abs(lost):.1f}% {'gained' if lost < 0 else 'lost'} in processing; "
            f"a loss of {mean:.0f}% is usual for this material.")

    flags = [a for b in chain for a in b.anomalies if a.status != AnomalyStatus.DISMISSED]
    cost = {Severity.HIGH: 20, Severity.MEDIUM: 10, Severity.LOW: 4}
    lost_points = min(25, sum(cost[Severity(a.severity)] for a in flags))
    add("flags", "Checks", 25 - lost_points, 25,
        f"{len(flags)} flag{'s' if len(flags) != 1 else ''} open or confirmed."
        if flags else "No open or confirmed flags.")

    total, bad = db.execute(
        select(
            func.count(func.distinct(Batch.id)),
            func.count(func.distinct(Anomaly.batch_id)),
        )
        .select_from(Batch)
        .outerjoin(
            Anomaly,
            (Anomaly.batch_id == Batch.id) & (Anomaly.status == AnomalyStatus.CONFIRMED),
        )
        .where(Batch.vendor_id == batch.vendor_id, Batch.root_id != batch.root_id)
    ).one()
    if total < 5:
        add("vendor", "Vendor record", 10, 15, "New vendor, with fewer than 5 earlier batches.")
    else:
        share = bad / total
        add("vendor", "Vendor record", round(15 * max(0.0, 1 - share * 5)), 15,
            f"{bad} of {total} earlier batches had a confirmed problem.")

    received = events.get(EventType.RECEIVED)
    if pickup and pickup.collected_at and received:
        hours = (received.at - pickup.collected_at).total_seconds() / 3600
        points = 10 if hours <= 24 else 6 if hours <= 72 else 2
        add("timing", "Timing", points, 10, f"Weighed in {hours:.0f} hours after pickup.")
    else:
        add("timing", "Timing", 8, 10, "Weighed in on arrival; no transit time to check.")

    batch.trust_factors = factors
    batch.trust_score = sum(f["points"] for f in factors)


def blocking_anomalies(db: Session, batch: Batch) -> list[Anomaly]:
    return [
        a
        for b in _lineage(db, batch)
        for a in b.anomalies
        if a.status == AnomalyStatus.OPEN and a.severity == Severity.HIGH
    ]


def rescore_open_batches(db: Session, root_id: str) -> None:
    """After a review, refresh every batch in the family that is not already sealed."""
    for b in db.scalars(select(Batch).where(Batch.root_id == root_id)):
        if b.status != BatchStatus.DISPATCHED:
            score_trust(db, b)
