"""Every change of custody. Each function is one step and one transaction; callers commit."""

import hashlib
import secrets
from datetime import datetime

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from . import checks, ledger, ml
from .config import get_settings
from .db import utcnow
from .domain import (
    GRADE_ORDER,
    MATERIALS,
    PLANT,
    co2e_avoided,
    distance_km,
    kg,
    local,
    loss_pct,
)
from .errors import Conflict, DomainError, NotFound
from .models import (
    Batch,
    BatchStatus,
    Bin,
    Channel,
    EventType,
    Grade,
    LotRequest,
    Material,
    Partner,
    Passport,
    Pickup,
    PickupStatus,
    Prediction,
    RequestStatus,
    User,
    Vendor,
)

_ALPHABET = "23456789ABCDEFGHJKMNPQRSTVWXYZ"  # no characters that look alike on a printed tag
TYPO_FACTOR = 1.5  # an output this far above its input is a typing error, not a reading


def _new_id(db: Session, model, prefix: str, at: datetime) -> str:
    while True:
        code = "".join(secrets.choice(_ALPHABET) for _ in range(4))
        candidate = f"{prefix}-{local(at):%Y%m%d}-{code}"
        if db.get(model, candidate) is None:
            return candidate


def get_batch(db: Session, batch_id: str) -> Batch:
    batch = db.get(Batch, batch_id.strip().upper())
    if batch is None:
        raise NotFound(f"There is no batch {batch_id}.")
    return batch


def _expect(batch: Batch, *allowed: BatchStatus) -> None:
    if batch.status not in allowed:
        wanted = " or ".join(s.value.lower() for s in allowed)
        raise Conflict(f"{batch.id} is {batch.status.lower()}. This step needs it to be {wanted}.")


def _touch(batch: Batch, at: datetime) -> None:
    batch.updated_at = at


# Collection


def assign_pickup(db: Session, bin_id: str, worker_id: int, due_on: str) -> Pickup:
    bin_, worker = db.get(Bin, bin_id), db.get(User, worker_id)
    if bin_ is None or not bin_.active:
        raise NotFound(f"There is no active bin {bin_id}.")
    if worker is None or worker.role != "worker" or not worker.active:
        raise DomainError("Choose an active field worker.", "worker_id")
    existing = db.scalar(
        select(Pickup).where(
            Pickup.bin_id == bin_id,
            Pickup.due_on == due_on,
            Pickup.status == PickupStatus.ASSIGNED,
        )
    )
    if existing:
        raise Conflict(f"{bin_id} is already assigned to {existing.worker.name} for {due_on}.")
    pickup = Pickup(
        id=_new_id(db, Pickup, "P", utcnow()),
        bin_id=bin_id,
        worker_id=worker_id,
        status=PickupStatus.ASSIGNED,
        due_on=due_on,
    )
    db.add(pickup)
    db.flush()
    return pickup


def collect(
    db: Session, user: User, *, bin_id: str, material: str, estimated_kg: float,
    client_ref: str, lat=None, lng=None, accuracy_m=None, note=None,
    channel: str = Channel.QR_SCAN, at: datetime | None = None,
) -> Pickup:
    repeat = db.scalar(select(Pickup).where(Pickup.client_ref == client_ref))
    if repeat:
        if repeat.worker_id != user.id:
            raise Conflict("That scan reference is already in use.")
        return repeat
    bin_ = db.get(Bin, bin_id.strip().upper())
    if bin_ is None or not bin_.active:
        raise NotFound(f"There is no active bin {bin_id}. Check the number on the label.")
    at = at or utcnow()
    pickup = db.scalar(
        select(Pickup)
        .where(
            Pickup.bin_id == bin_.id,
            Pickup.worker_id == user.id,
            Pickup.status == PickupStatus.ASSIGNED,
        )
        .order_by(Pickup.due_on)
    )
    if pickup is None:
        pickup = Pickup(
            id=_new_id(db, Pickup, "P", at),
            bin_id=bin_.id,
            worker_id=user.id,
            due_on=f"{local(at):%Y-%m-%d}",
            created_at=at,
        )
        db.add(pickup)
    pickup.status = PickupStatus.COLLECTED
    pickup.material = material
    pickup.estimated_kg = estimated_kg
    pickup.lat, pickup.lng, pickup.accuracy_m = lat, lng, accuracy_m
    if lat is not None and lng is not None:
        metres = distance_km(lat, lng, bin_.lat, bin_.lng) * 1000
        # Give the phone the benefit of its own stated error.
        pickup.distance_m = round(max(0.0, metres - min(accuracy_m or 0, 1000)), 1)
    pickup.channel = channel
    pickup.note = note
    pickup.client_ref = client_ref
    pickup.collected_at = at
    db.flush()
    return pickup


# Plant


def receive(
    db: Session, user: User, *, vendor_id: str | None = None, material: str | None = None,
    intake_kg: float, contamination_pct: float | None = None, pickup_id: str | None = None,
    channel: str = Channel.MANUAL, at: datetime | None = None,
) -> Batch:
    """Weigh a load in, either from a pickup or bought directly at the gate."""
    at = at or utcnow()
    pickup = None
    if pickup_id:
        pickup = db.get(Pickup, pickup_id)
        if pickup is None:
            raise NotFound(f"There is no pickup {pickup_id}.")
        # Claim it in one statement, so two people weighing it at once cannot make two batches.
        claimed = db.execute(
            update(Pickup)
            .where(Pickup.id == pickup_id, Pickup.status == PickupStatus.COLLECTED)
            .values(status=PickupStatus.RECEIVED).execution_options(synchronize_session=False))
        db.refresh(pickup)
        if claimed.rowcount != 1:
            raise Conflict(f"Pickup {pickup_id} is {pickup.status.lower()}, not waiting.")
        vendor_id = pickup.bin.vendor_id
        material = material or pickup.material
    vendor = db.get(Vendor, vendor_id) if vendor_id else None
    if vendor is None or not vendor.active:
        raise DomainError("Choose an active vendor.", "vendor_id")
    if material is None:
        raise DomainError("Choose a material.", "material")

    batch_id = _new_id(db, Batch, "B", at)
    batch = Batch(
        id=batch_id, root_id=batch_id, vendor_id=vendor.id, material=material,
        status=BatchStatus.RECEIVED, intake_kg=intake_kg, current_kg=intake_kg,
        contamination_pct=contamination_pct, created_at=at, updated_at=at,
        trust_score=0, trust_factors=[],
    )
    db.add(batch)
    db.flush()
    if pickup:
        ledger.append(
            db, batch, EventType.COLLECTED, at=pickup.collected_at, actor_id=pickup.worker_id,
            channel=pickup.channel, output_kg=pickup.estimated_kg,
            data={
                "pickup_id": pickup.id, "bin_id": pickup.bin_id, "bin_name": pickup.bin.name,
                "lat": pickup.lat, "lng": pickup.lng, "distance_m": pickup.distance_m,
                "estimated": True,
            },
        )
        pickup.batch_id = batch.id
        db.flush()
    event = ledger.append(
        db, batch, EventType.RECEIVED, at=at, actor_id=user.id, channel=channel,
        output_kg=intake_kg,
        data={"material": str(material), "vendor_id": vendor.id,
              "contamination_pct": contamination_pct},
    )
    checks.check_receipt(db, batch, event, pickup)
    db.flush()
    checks.score_trust(db, batch)
    if material != Material.MIXED:
        _predict(db, batch, at)
    return batch


def _predict(db: Session, batch: Batch, at: datetime) -> None:
    p = ml.predict_yield(
        batch.material, batch.current_kg, batch.contamination_pct,
        ml.vendor_contamination(db, batch.vendor_id), at.month,
    )
    if p:
        db.add(Prediction(batch_id=batch.id, model_version=p.version, yield_pct=p.mid,
                          low_pct=p.low, high_pct=p.high, created_at=at))


def segregate(
    db: Session, user: User, batch: Batch, *, outputs: list[tuple[str, float]],
    reject_kg: float = 0.0, duration_min: float | None = None,
    channel: str = Channel.MANUAL, at: datetime | None = None,
) -> list[Batch]:
    """Sort a batch. One material out continues the batch; several split it into children."""
    _expect(batch, BatchStatus.RECEIVED)
    at = at or utcnow()
    materials = [m for m, _ in outputs]
    if len(set(materials)) != len(materials):
        raise DomainError("List each material once.", "outputs")
    if Material.MIXED in materials and batch.material != Material.MIXED:
        raise DomainError("Sorting cannot turn one material into mixed.", "outputs")
    total = round(sum(w for _, w in outputs), 2)
    if total + reject_kg > batch.current_kg * TYPO_FACTOR:
        raise DomainError(
            f"{kg(total + reject_kg)} out of {kg(batch.current_kg)} is not possible. "
            "Check the weights.", "outputs",
        )
    event = ledger.append(
        db, batch, EventType.SEGREGATED, at=at, actor_id=user.id, channel=channel,
        input_kg=batch.current_kg, output_kg=total, duration_min=duration_min,
        data={"outputs": [{"material": str(m), "kg": w} for m, w in outputs],
              "reject_kg": reject_kg},
    )
    checks.check_segregation(db, batch, event, reject_kg)
    _touch(batch, at)
    db.flush()

    if len(outputs) == 1:
        new_material, weight = outputs[0]
        changed = new_material != batch.material
        batch.material, batch.current_kg = new_material, weight
        batch.status = BatchStatus.SEGREGATED
        checks.score_trust(db, batch)
        if changed:
            _predict(db, batch, at)
        return [batch]

    batch.status = BatchStatus.SPLIT
    batch.current_kg = 0
    children = []
    for material, weight in outputs:
        child = Batch(
            id=_new_id(db, Batch, "B", at), parent_id=batch.id, root_id=batch.root_id,
            vendor_id=batch.vendor_id, material=material, status=BatchStatus.SEGREGATED,
            intake_kg=weight, current_kg=weight,
            # Sorting removes rejects, so the parent's contamination reading no longer applies.
            contamination_pct=None, created_at=at, updated_at=at, trust_score=0, trust_factors=[],
        )
        db.add(child)
        db.flush()
        ledger.append(
            db, child, EventType.SPLIT_FROM, at=at, actor_id=user.id, channel=channel,
            output_kg=weight, data={"parent_id": batch.id, "parent_hash": event.hash},
        )
        checks.score_trust(db, child)
        _predict(db, child, at)
        children.append(child)
    checks.score_trust(db, batch)
    return children


def process(
    db: Session, user: User, batch: Batch, *, output_kg: float, duration_min: float | None = None,
    method: str = "WASH_SHRED", channel: str = Channel.MANUAL, at: datetime | None = None,
) -> Batch:
    _expect(batch, BatchStatus.RECEIVED, BatchStatus.SEGREGATED)
    if batch.material == Material.MIXED:
        raise Conflict("Mixed material has to be sorted before it is processed.")
    if output_kg > batch.current_kg * TYPO_FACTOR:
        raise DomainError(
            f"{kg(output_kg)} out of {kg(batch.current_kg)} is not possible. Check the weight.",
            "output_kg",
        )
    at = at or utcnow()
    event = ledger.append(
        db, batch, EventType.PROCESSED, at=at, actor_id=user.id, channel=channel,
        input_kg=batch.current_kg, output_kg=output_kg, duration_min=duration_min,
        data={"method": method},
    )
    checks.check_processing(db, batch, event)
    for p in batch.predictions:
        if p.actual_pct is None:
            p.actual_pct = round(output_kg / batch.current_kg * 100, 2)
            p.settled_at = at
    batch.current_kg = output_kg
    batch.status = BatchStatus.PROCESSED
    _touch(batch, at)
    db.flush()
    checks.score_trust(db, batch)
    return batch


def grade(
    db: Session, user: User, batch: Batch, *, grade: str, purity_pct: float | None = None,
    ask_price_per_kg: float | None = None, channel: str = Channel.MANUAL,
    at: datetime | None = None,
) -> Batch:
    _expect(batch, BatchStatus.PROCESSED)
    at = at or utcnow()
    ledger.append(
        db, batch, EventType.GRADED, at=at, actor_id=user.id, channel=channel,
        input_kg=batch.current_kg, output_kg=batch.current_kg,
        data={"grade": str(grade), "purity_pct": purity_pct},
    )
    batch.grade = grade
    batch.ask_price_per_kg = ask_price_per_kg
    batch.status = BatchStatus.REJECTED if grade == Grade.REJECT else BatchStatus.READY
    _touch(batch, at)
    db.flush()
    checks.score_trust(db, batch)
    return batch


# Dispatch


def match_partners(db: Session, batch: Batch) -> list[dict]:
    """Four factors of 25 points. A partner who cannot take the lot is listed with the reason."""
    results = []
    for p in db.scalars(select(Partner).where(Partner.active)):
        blocked = None
        gap = GRADE_ORDER[Grade(p.min_grade)] - GRADE_ORDER[Grade(batch.grade or Grade.C)]
        km = distance_km(PLANT["lat"], PLANT["lng"], p.lat, p.lng)
        if batch.material not in p.materials:
            blocked = f"Does not take {MATERIALS[Material(batch.material)].label}."
        elif gap > 1:
            blocked = f"Needs grade {p.min_grade} or better."
        elif not p.min_kg * 0.8 <= batch.current_kg <= p.max_kg * 1.2:
            blocked = f"Takes {kg(p.min_kg)} to {kg(p.max_kg)} per order."
        in_range = p.min_kg <= batch.current_kg <= p.max_kg
        factors = [
            {"label": "Grade", "points": 25 if gap <= 0 else 10,
             "reason": f"Accepts grade {p.min_grade} and better."},
            {"label": "Quantity", "points": 25 if in_range else 10,
             "reason": f"Takes {kg(p.min_kg)} to {kg(p.max_kg)}."},
            {"label": "Distance",
             "points": 25 if km < 50 else 15 if km < 200 else 8 if km < 500 else 2,
             "reason": f"{km:,.0f} km from the plant."},
            {"label": "Reliability", "points": round(p.reliability * 25),
             "reason": f"{p.reliability:.0%} of past orders settled as agreed."},
        ]
        results.append({
            "partner_id": p.id, "name": p.name, "city": p.city, "distance_km": round(km, 1),
            "score": 0 if blocked else sum(f["points"] for f in factors),
            "factors": [] if blocked else factors, "blocked_reason": blocked,
        })
    return sorted(results, key=lambda r: (-r["score"], r["distance_km"]))


def dispatch(
    db: Session, user: User, batch: Batch, *, partner_id: str, vehicle: str | None = None,
    channel: str = Channel.MANUAL, at: datetime | None = None,
) -> Passport:
    _expect(batch, BatchStatus.READY)
    blocking = checks.blocking_anomalies(db, batch)
    if blocking:
        raise Conflict(
            f"{batch.id} has {len(blocking)} serious flag{'s' if len(blocking) > 1 else ''} "
            "waiting for review. Review before dispatch."
        )
    partner = db.get(Partner, partner_id)
    if partner is None or not partner.active:
        raise DomainError("Choose an active buyer.", "partner_id")
    fit = next(m for m in match_partners(db, batch) if m["partner_id"] == partner_id)
    if fit["blocked_reason"]:
        raise DomainError(f"{partner.name} cannot take this lot. {fit['blocked_reason']}",
                          "partner_id")
    at = at or utcnow()
    co2e = co2e_avoided(batch.material, batch.current_kg)
    ledger.append(
        db, batch, EventType.DISPATCHED, at=at, actor_id=user.id, channel=channel,
        input_kg=batch.current_kg, output_kg=batch.current_kg,
        data={"partner_id": partner.id, "vehicle": vehicle, "co2e_kg": co2e},
    )
    batch.partner_id = partner.id
    batch.co2e_kg = co2e
    batch.status = BatchStatus.DISPATCHED
    batch.dispatched_at = at
    _touch(batch, at)
    db.flush()
    checks.score_trust(db, batch)
    for request in db.scalars(
        select(LotRequest).where(
            LotRequest.batch_id == batch.id, LotRequest.status == RequestStatus.OPEN
        )
    ):
        won = request.partner_id == partner.id
        request.status = RequestStatus.ACCEPTED if won else RequestStatus.DECLINED
    return _seal(db, batch, partner, at)


def _seal(db: Session, batch: Batch, partner: Partner, at: datetime) -> Passport:
    """Freeze what the public can see. Vendors, prices and people are left out."""
    lineage = [batch]
    while lineage[-1].parent_id:
        lineage.append(db.get(Batch, lineage[-1].parent_id))
    steps = []
    for b in reversed(lineage):
        problem = ledger.verify_chain(b)
        if problem:
            raise Conflict(f"{b.id} cannot be sealed. {problem}")
        for e in b.events:
            step = {
                "batch_id": b.id, "type": str(e.type), "at": ledger.iso(e.at),
                "input_kg": e.input_kg, "output_kg": e.output_kg, "hash": e.hash,
            }
            if e.type == EventType.COLLECTED:
                step["place"] = e.data["bin_name"]
                step["estimated"] = True
            if e.type == EventType.SEGREGATED:
                step["reject_kg"] = e.data["reject_kg"]
            if e.type == EventType.GRADED:
                step["grade"] = e.data["grade"]
            steps.append(step)
    processed = [e for e in batch.events if e.type == EventType.PROCESSED]
    entered = processed[0].input_kg if processed else batch.intake_kg
    flags = [a for b in lineage for a in b.anomalies]
    body = {
        "format": "circulens-passport/1",
        "batch_id": batch.id,
        "root_id": batch.root_id,
        "material": str(batch.material),
        "grade": str(batch.grade),
        "plant": f"{PLANT['name']}, {PLANT['city']}",
        "buyer": f"{partner.name}, {partner.city}",
        "sealed_at": ledger.iso(at),
        "mass": {
            "entered_kg": entered,
            "dispatched_kg": batch.current_kg,
            "lost_kg": round(entered - batch.current_kg, 2),
            "loss_pct": loss_pct(entered, batch.current_kg),
        },
        "co2e_avoided_kg": batch.co2e_kg,
        "co2e_factor": MATERIALS[Material(batch.material)].co2e_per_kg,
        "trust": {"score": batch.trust_score, "factors": batch.trust_factors},
        "checks": [
            {"rule": a.rule, "label": checks.RULE_LABELS[a.rule], "severity": str(a.severity),
             "status": str(a.status)}
            for a in flags
        ],
        "steps": steps,
        "head_hash": batch.events[-1].hash,
        "demo": get_settings().demo,
    }
    payload = ledger.canonical(body)
    passport = Passport(
        batch_id=batch.id, payload=payload,
        sha256=hashlib.sha256(payload.encode()).hexdigest(),
        signature=ledger.sign(payload), key_id=ledger.key_id(), sealed_at=at,
    )
    db.add(passport)
    db.flush()
    return passport
