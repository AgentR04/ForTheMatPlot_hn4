"""Reports computed from the ledger and batches."""

from collections import defaultdict
from datetime import datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session, selectinload

from .db import utcnow
from .domain import MATERIALS, kg, local
from .models import (
    Anomaly,
    AnomalyStatus,
    Batch,
    BatchStatus,
    EprTarget,
    EventType,
    LotRequest,
    Material,
    Passport,
    Pickup,
    PickupStatus,
    Prediction,
    RequestStatus,
    Vendor,
)

FINISHED = (BatchStatus.READY, BatchStatus.DISPATCHED)


def label(material: str) -> str:
    return MATERIALS[Material(material)].label


def _families(db: Session, start: datetime, end: datetime) -> list[Batch]:
    """Every batch whose original load arrived in the window."""
    # ponytail: loads the window into memory. Fine to tens of thousands of batches; past that,
    # keep daily totals in a table.
    roots = select(Batch.id).where(
        Batch.parent_id.is_(None), Batch.created_at >= start, Batch.created_at < end
    )
    return list(db.scalars(
        select(Batch).where(Batch.root_id.in_(roots))
        .options(selectinload(Batch.events), selectinload(Batch.vendor))
    ))


def lost_kg(b: Batch) -> tuple[float, float]:
    """(rejected and missing at sorting, lost in processing or graded out)."""
    sorting = processing = 0.0
    for e in b.events:
        if e.type == EventType.SEGREGATED:
            sorting += e.input_kg - e.output_kg
        elif e.type == EventType.PROCESSED:
            processing += e.input_kg - e.output_kg
    if b.status == BatchStatus.REJECTED:
        processing += b.current_kg
    return sorting, processing


def _kpis(families: list[Batch], db: Session, start: datetime, end: datetime) -> dict:
    received = sum(b.intake_kg for b in families if b.parent_id is None)
    done_in = done_out = 0.0
    for b in families:
        for e in b.events:
            if e.type == EventType.PROCESSED:
                done_in += e.input_kg
                done_out += 0 if b.status == BatchStatus.REJECTED else e.output_kg
    sold, co2e = db.execute(
        select(func.coalesce(func.sum(Batch.current_kg), 0.0),
               func.coalesce(func.sum(Batch.co2e_kg), 0.0))
        .where(Batch.dispatched_at >= start, Batch.dispatched_at < end)
    ).one()
    return {
        "received_kg": round(received, 1),
        "recovery_pct": round(done_out / done_in * 100, 1) if done_in else 0.0,
        "dispatched_kg": round(sold, 1),
        "co2e_kg": round(co2e, 1),
    }


def _flow(families: list[Batch]) -> tuple[list[dict], list[dict]]:
    """Vendor, then material as received, then where it ended up. Columns always balance."""
    links: dict[tuple[str, str], float] = defaultdict(float)
    nodes: dict[str, dict] = {}
    material_of_root = {}

    def node(id_, text, column, kind):
        nodes.setdefault(id_, {"id": id_, "label": text, "column": column, "kind": kind})
        return id_

    for b in families:
        if b.parent_id is None:
            received = next(e for e in b.events if e.type == EventType.RECEIVED)
            material_of_root[b.id] = received.data["material"]
            links[(node(f"v:{b.vendor_id}", b.vendor.name, 0, "vendor"),
                   node(f"m:{received.data['material']}",
                        label(received.data["material"]), 1, "material"))] += b.intake_kg
    for b in families:
        source = f"m:{material_of_root[b.root_id]}"
        sorting, processing = lost_kg(b)
        if sorting:
            links[(source, node("x:sorting", "Lost in sorting", 2, "lost"))] += sorting
        if processing:
            links[(source, node("x:processing", "Lost in processing", 2, "lost"))] += processing
        if b.status == BatchStatus.DISPATCHED:
            target = node(f"s:{b.material}", f"{label(b.material)} sold", 2, "sold")
            links[(source, target)] += b.current_kg
        elif b.status not in (BatchStatus.SPLIT, BatchStatus.REJECTED):
            links[(source, node("i:stock", "Still in the plant", 2, "stock"))] += b.current_kg
    # A recorded weight gain makes a loss negative. It is reported as a flag, not drawn.
    out_links = [{"source": s, "target": t, "kg": round(v, 1)}
                 for (s, t), v in links.items() if v > 0.05]
    totals = defaultdict(float)
    for link in out_links:
        totals[link["target"]] += link["kg"]
        if link["source"].startswith("v:"):
            totals[link["source"]] += link["kg"]
    out_nodes = [n | {"kg": round(totals[id_], 1)} for id_, n in nodes.items() if totals[id_]]
    return out_nodes, out_links


def attention(db: Session, limit: int = 12) -> list[dict]:
    items = []
    for a in db.scalars(
        select(Anomaly).where(Anomaly.status == AnomalyStatus.OPEN)
        .order_by(Anomaly.created_at.desc())
    ):
        from .checks import RULE_LABELS

        items.append((0 if a.severity == "HIGH" else 2, {
            "kind": "flag", "title": f"{RULE_LABELS[a.rule]}: {a.batch_id}",
            "detail": a.explanation, "link": f"/batches/{a.batch_id}", "at": a.created_at}))
    for r in db.scalars(select(LotRequest).where(LotRequest.status == RequestStatus.OPEN)):
        offer = f" at ₹{r.offer_per_kg:g} a kg" if r.offer_per_kg else ""
        items.append((1, {
            "kind": "request", "title": f"{r.partner.name} wants {r.batch_id}",
            "detail": f"{kg(r.batch.current_kg)} of {label(r.batch.material)}{offer}.",
            "link": f"/batches/{r.batch_id}", "at": r.created_at}))
    for p in db.scalars(select(Pickup).where(Pickup.status == PickupStatus.COLLECTED)):
        items.append((1, {
            "kind": "arrival", "title": f"Weigh in {label(p.material)} from {p.bin.name}",
            "detail": f"{p.worker.name} estimated {kg(p.estimated_kg)}.",
            "link": f"/intake?pickup={p.id}", "at": p.collected_at}))
    items.sort(key=lambda i: (i[0], -i[1]["at"].timestamp()))
    return [i for _, i in items[:limit]]


def overview(db: Session, days: int) -> dict:
    now = utcnow()
    start = now - timedelta(days=days)
    current = _families(db, start, now)
    a = _kpis(current, db, start, now)
    before_start = start - timedelta(days=days)
    earlier = _families(db, before_start, start)
    b = _kpis(earlier, db, before_start, start) if earlier else {}
    nodes, links = _flow(current)
    return {
        "days": days,
        **{k: {"value": v, "previous": b.get(k)} for k, v in a.items()},
        "flow_nodes": nodes, "flow_links": links,
        "attention": attention(db), "generated_at": now,
    }


def carbon(db: Session) -> dict:
    months: dict[str, dict] = defaultdict(lambda: {"co2e_kg": 0.0, "kg": 0.0})
    materials: dict[str, dict] = defaultdict(lambda: {"co2e_kg": 0.0, "kg": 0.0})
    for b in db.scalars(select(Batch).where(Batch.status == BatchStatus.DISPATCHED)):
        for bucket in (months[f"{local(b.dispatched_at):%Y-%m}"], materials[b.material]):
            bucket["co2e_kg"] += b.co2e_kg
            bucket["kg"] += b.current_kg
    total = sum(m["co2e_kg"] for m in months.values())
    return {
        "total_co2e_kg": round(total, 1),
        "months": [{"month": m, "co2e_kg": round(v["co2e_kg"], 1), "kg": round(v["kg"], 1)}
                   for m, v in sorted(months.items())][-12:],
        "by_material": sorted(
            ({"material": m, "label": label(m), "co2e_kg": round(v["co2e_kg"], 1),
              "kg": round(v["kg"], 1)} for m, v in materials.items()),
            key=lambda r: -r["co2e_kg"]),
        # From the project specification: per tonne, 50 trees for a year or 4,500 km by petrol car.
        "equivalents": {"tree_years": round(total / 1000 * 50),
                        "petrol_car_km": round(total / 1000 * 4500)},
        "factors": {m.value: f.co2e_per_kg for m, f in MATERIALS.items()},
    }


def passport_rows(db: Session, start: str | None = None, end: str | None = None) -> list[dict]:
    query = (select(Batch).join(Passport, Passport.batch_id == Batch.id)
             .options(selectinload(Batch.partner)).order_by(Batch.dispatched_at.desc()))
    rows = []
    for b in db.scalars(query):
        month = f"{local(b.dispatched_at):%Y-%m}"
        if (start and month < start) or (end and month > end):
            continue
        rows.append({
            "batch_id": b.id, "material": b.material, "grade": b.grade, "kg": b.current_kg,
            "co2e_kg": b.co2e_kg, "trust_score": b.trust_score,
            "buyer": f"{b.partner.name}, {b.partner.city}", "sealed_at": b.dispatched_at})
    return rows


def epr(db: Session, start: str, end: str) -> dict:
    register = passport_rows(db, start, end)
    years = range(int(start[:4]), int(end[:4]) + 1)
    targets: dict[str, float] = defaultdict(float)
    for t in db.scalars(select(EprTarget).where(EprTarget.year.in_(years))):
        # Annual targets, scaled to the months of that year inside the period.
        first = max(start, f"{t.year}-01")
        last = min(end, f"{t.year}-12")
        targets[t.material] += t.target_kg * (int(last[5:]) - int(first[5:]) + 1) / 12
    totals: dict[str, dict] = defaultdict(lambda: {"kg": 0.0, "co2e": 0.0})
    for r in register:
        totals[r["material"]]["kg"] += r["kg"]
        totals[r["material"]]["co2e"] += r["co2e_kg"]
    trust = [r["trust_score"] for r in register]
    return {
        "from_month": start, "to_month": end,
        "total_kg": round(sum(r["kg"] for r in register), 1),
        "total_co2e_kg": round(sum(r["co2e_kg"] for r in register), 1),
        "batches": len(register),
        "average_trust": round(sum(trust) / len(trust), 1) if trust else None,
        "materials": [
            {"material": m, "dispatched_kg": round(totals[m]["kg"], 1),
             "co2e_kg": round(totals[m]["co2e"], 1),
             "target_kg": round(targets[m], 1) if m in targets else None}
            for m in Material if m in totals or m in targets],
        "entries": register,
    }


def vendor_scores(db: Session) -> list[dict]:
    rows = []
    for v in db.scalars(select(Vendor).order_by(Vendor.name)):
        batches = list(db.scalars(
            select(Batch).where(Batch.vendor_id == v.id).options(selectinload(Batch.events))))
        roots = [b for b in batches if b.parent_id is None]
        dirt = [b.contamination_pct for b in roots if b.contamination_pct is not None]
        runs = [e for b in batches for e in b.events if e.type == EventType.PROCESSED]
        fed = sum(e.input_kg for e in runs)
        flags = db.scalar(
            select(func.count()).select_from(Anomaly).join(Batch, Batch.id == Anomaly.batch_id)
            .where(Batch.vendor_id == v.id, Anomaly.status != AnomalyStatus.DISMISSED))
        rows.append({
            "id": v.id, "name": v.name, "area": v.area, "phone": v.phone, "lat": v.lat,
            "lng": v.lng, "active": v.active, "loads": len(roots),
            "intake_kg": round(sum(b.intake_kg for b in roots), 1),
            "contamination_pct": round(sum(dirt) / len(dirt), 1) if dirt else None,
            "yield_pct": round(sum(e.output_kg for e in runs) / fed * 100, 1) if fed else None,
            "flags": flags,
            "trust_score": round(sum(b.trust_score for b in batches) / len(batches), 1)
            if batches else None})
    return rows


def yield_points(db: Session, limit: int = 60) -> list[dict]:
    rows = db.execute(
        select(Prediction, Batch.material).join(Batch, Batch.id == Prediction.batch_id)
        .where(Prediction.actual_pct.is_not(None))
        .order_by(Prediction.settled_at.desc()).limit(limit)).all()
    return [{"batch_id": p.batch_id, "material": m, "at": p.settled_at, "predicted": p.yield_pct,
             "low": p.low_pct, "high": p.high_pct, "actual": p.actual_pct}
            for p, m in reversed(rows)]


def drift(db: Session) -> dict:
    """Compare recent error with what the model achieved on held-out runs."""
    from . import ml

    points = yield_points(db)
    info = ml.info()
    recent = points[-30:]
    if not info or len(recent) < 10:
        return {"recent": points, "recent_mae": None, "drifting": False,
                "drift_note": "At least 10 processed batches are needed to judge the model."}
    errors = sorted(abs(p["predicted"] - p["actual"]) for p in recent)
    # Median, scaled to a mean, so one faulty batch does not look like a failing model.
    typical = errors[len(errors) // 2] * 1.18
    expected = info["yield"]["mae_model"]
    drifting = typical > expected * 1.75
    note = (f"Typical error over the last {len(recent)} batches is {typical:.1f} points; "
            f"{expected:.1f} was expected. "
            + ("Retrain on recent records." if drifting else "The model is holding up."))
    return {"recent": points, "recent_mae": round(typical, 2), "drifting": drifting,
            "drift_note": note}


