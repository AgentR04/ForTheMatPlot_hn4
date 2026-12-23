"""Re-checks the plant on a schedule: every chain, every seal, and work that has stalled."""

import asyncio
import hashlib
import logging
from datetime import timedelta

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from . import ledger
from .config import get_settings
from .db import SessionLocal, utcnow
from .models import (
    Anomaly,
    AnomalyStatus,
    AuditRun,
    Batch,
    BatchStatus,
    Passport,
    Pickup,
    PickupStatus,
)

log = logging.getLogger("circulens.auditor")


def run(db: Session, trigger: str = "schedule") -> AuditRun:
    now = utcnow()
    findings = []

    def found(kind: str, batch_id: str | None, text: str):
        findings.append({"kind": kind, "batch_id": batch_id, "text": text})

    # ponytail: re-hashes every batch each run. Past ~100k events, check only those touched since
    # the last run and do the full pass weekly.
    batches = db.scalars(select(Batch).options(selectinload(Batch.events))).all()
    for b in batches:
        if problem := ledger.verify_chain(b):
            found("tampered", b.id, problem)
        idle = now - b.updated_at
        if b.status in (BatchStatus.RECEIVED, BatchStatus.SEGREGATED, BatchStatus.PROCESSED) \
                and idle > timedelta(days=7):
            found("stalled", b.id, f"No step recorded for {idle.days} days.")
    for p in db.scalars(select(Passport)):
        if hashlib.sha256(p.payload.encode()).hexdigest() != p.sha256 or (
            p.key_id == ledger.key_id() and not ledger.signature_valid(p.payload, p.signature)
        ):
            found("seal", p.batch_id, "The passport no longer matches its seal.")
    for p in db.scalars(select(Pickup).where(Pickup.status == PickupStatus.COLLECTED)):
        if now - p.collected_at > timedelta(hours=48):
            found("in_transit", None,
                  f"Pickup {p.id} from {p.bin_id} has not been weighed in for "
                  f"{(now - p.collected_at).days} days.")
    waiting = db.scalars(select(Anomaly).where(
        Anomaly.status == AnomalyStatus.OPEN, Anomaly.severity == "HIGH",
        Anomaly.created_at < now - timedelta(hours=24))).all()
    for a in waiting:
        found("unreviewed", a.batch_id, "A serious flag has waited over a day for review.")
    audit = AuditRun(started_at=now, batches_checked=len(batches), findings=findings,
                     trigger=trigger)
    db.add(audit)
    db.commit()
    log.info("audit: %d batches, %d findings", len(batches), len(findings))
    return audit


def _run_once() -> None:
    with SessionLocal() as db:
        run(db)


async def loop() -> None:
    # ponytail: runs inside the web process, so two web processes would audit twice. Harmless.
    interval = get_settings().auditor_interval_hours * 3600
    while True:
        await asyncio.sleep(interval)
        try:
            await asyncio.to_thread(_run_once)
        except Exception:
            log.exception("audit failed")
