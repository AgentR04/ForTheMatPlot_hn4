"""Commands for setting up a plant.

    python -m app.seed demo                          an example plant with four months of history
    python -m app.seed admin EMAIL NAME              the first manager of a real plant
"""

import argparse
import getpass
import os
from contextlib import suppress
from datetime import datetime, timedelta
from itertools import count

import numpy as np
from sqlalchemy import func, select

from . import checks, custody, simulator
from .api import DEMO_PASSWORD
from .config import get_settings
from .db import SessionLocal, utcnow
from .domain import MATERIALS, PLANT_TZ, local
from .errors import DomainError
from .models import (
    Anomaly,
    AnomalyStatus,
    Batch,
    BatchStatus,
    Bin,
    Channel,
    CustodyEvent,
    EprTarget,
    Grade,
    LotRequest,
    Material,
    Partner,
    Pickup,
    PickupStatus,
    Role,
    User,
    Vendor,
)
from .security import hash_password

VENDORS = [  # id, name, area, lat, lng, how dirty loads are (1.0 is typical)
    ("V-01", "Rajan Traders", "Chembur", 19.0522, 72.9005, 0.75),
    ("V-02", "Mehta Scrap", "Kurla West", 19.0726, 72.8845, 1.15),
    ("V-03", "Anand Recyclers", "Ghatkopar", 19.0860, 72.9081, 0.70),
    ("V-04", "Priya Waste Co.", "Dharavi", 19.0380, 72.8538, 1.65),
    ("V-05", "Mumbai Plastics Hub", "Govandi", 19.0550, 72.9155, 1.0),
]
BINS = [
    ("BIN-017", "Jogeshwari Station West", "SV Road, near the ticket office", 19.1364, 72.8489,
     "HDPE", "V-03"),
    ("BIN-023", "Kurla Terminus", "LTT parking, gate 2", 19.0700, 72.8920, "PET", "V-02"),
    ("BIN-031", "Bandra Reclamation", "Promenade car park", 19.0510, 72.8230, "ALUMINIUM", "V-05"),
    ("BIN-042", "Andheri East", "Chakala Metro, exit 1", 19.1116, 72.8637, "PET", "V-01"),
    ("BIN-058", "Sion Circle", "Opposite the flyover ramp", 19.0390, 72.8619, "CARDBOARD", "V-04"),
    ("BIN-064", "Powai Hiranandani", "Central Avenue", 19.1197, 72.9081, "MIXED", "V-03"),
    ("BIN-077", "Dadar Market", "Senapati Bapat Marg", 19.0186, 72.8424, "MIXED", "V-04"),
    ("BIN-091", "Goregaon Aarey Gate", "Aarey Colony, west gate", 19.1663, 72.8526, "MIXED",
     "V-05"),
]
PARTNERS = [
    ("P-01", "Thane Polyfibre", "Thane", 19.2183, 72.9781, ["PET"], "B", 60, 1500, 0.94),
    ("P-02", "Bhiwandi Mouldings", "Bhiwandi", 19.2967, 73.0631, ["HDPE", "PET"], "C", 40, 900,
     0.82),
    ("P-03", "Vapi Paper Mills", "Vapi", 20.3893, 72.9106, ["CARDBOARD"], "C", 80, 3000, 0.88),
    ("P-04", "Pune Alloy Castings", "Pune", 18.5204, 73.8567, ["ALUMINIUM"], "B", 15, 800, 0.91),
    ("P-05", "Taloja E-Recovery", "Taloja", 19.0660, 73.1020, ["EWASTE"], "C", 10, 500, 0.79),
    ("P-06", "Nashik Re-refinery", "Nashik", 19.9975, 73.7898, ["OIL"], "C", 30, 1200, 0.85),
    ("P-07", "Surat Weaves", "Surat", 21.1702, 72.8311, ["PET"], "A", 100, 2500, 0.97),
    ("P-08", "Dharavi Reclaim Co-op", "Mumbai", 19.0402, 72.8508,
     ["PET", "HDPE", "ALUMINIUM", "CARDBOARD", "EWASTE", "OIL"], "C", 5, 250, 0.72),
]
ACCOUNTS = [
    ("manager", "Deepika Nair", Role.MANAGER, "+919800000001", None),
    ("worker", "Arvind Singh", Role.WORKER, "+919800000002", None),
    ("brand", "Priya Menon", Role.BRAND, None, None),
    ("buyer", "Rohan Gupta", Role.PARTNER, None, "P-01"),
]
PRICES = {"PET": 62, "HDPE": 58, "ALUMINIUM": 168, "CARDBOARD": 14, "EWASTE": 95, "OIL": 38}
METHODS = {"ALUMINIUM": "MELT", "CARDBOARD": "BALE", "EWASTE": "DISMANTLE", "OIL": "REFINE"}
DAYS = 120


def _master(db) -> tuple[User, list[User]]:
    vendors = [Vendor(id=i, name=n, area=a, lat=la, lng=ln) for i, n, a, la, ln, _ in VENDORS]
    partners = [
        Partner(id=i, name=n, city=c, lat=la, lng=ln, materials=m, min_grade=g, min_kg=lo,
                max_kg=hi, reliability=r) for i, n, c, la, ln, m, g, lo, hi, r in PARTNERS]
    db.add_all(vendors + partners)
    db.flush()
    db.add_all(Bin(id=i, name=n, address=a, lat=la, lng=ln, material=m, vendor_id=v)
               for i, n, a, la, ln, m, v in BINS)
    password = hash_password(DEMO_PASSWORD)
    users = [User(email=f"{e}@demo.circulens.app", name=n, role=r, phone=p, partner_id=pid,
                  password_hash=password) for e, n, r, p, pid in ACCOUNTS]
    # A second worker, so the plant does not depend on one person. No sign-in is offered.
    second = User(email="sunita@staff.circulens.app", name="Sunita Pawar", role=Role.WORKER,
                  password_hash=hash_password(os.urandom(16).hex()))
    db.add_all([*users, second])
    year = utcnow().year
    # Near a year of sales at this pace, so some materials are ahead and some behind.
    targets = {"PET": 38000, "HDPE": 18000, "ALUMINIUM": 12000, "CARDBOARD": 15000,
               "EWASTE": 6000, "OIL": 11000}
    for y in (year - 1, year):
        db.add_all(EprTarget(year=y, material=m, target_kg=t) for m, t in targets.items())
    db.flush()
    return users[0], [users[1], second]


def demo(seed: int = 7) -> None:
    """Load the example plant, or bring an older one up to today by simulating the days since."""
    quality = {v[0]: v[5] for v in VENDORS}
    now = utcnow()
    midnight = local(now).replace(hour=0, minute=0, second=0, microsecond=0)

    with SessionLocal() as db:
        manager = db.scalar(select(User).where(User.email == "manager@demo.circulens.app"))
        if manager:
            workers = list(db.scalars(select(User).where(User.email.in_(
                ("worker@demo.circulens.app", "sunita@staff.circulens.app"))).order_by(User.id)))
            last = local(db.scalar(select(func.max(CustodyEvent.at)))).date()
            # ponytail: at most 30 days, so that a long sleep cannot make starting slow.
            days = min((midnight.date() - last).days - 1, 30)
            if days < 0:
                return
        elif db.scalar(select(func.count()).select_from(User)):
            raise SystemExit("This database already has accounts, and the example plant needs an "
                             "empty one. For a real plant set CIRCULENS_DEMO=false.")
        else:
            manager, workers = _master(db)
            days = DAYS
        rng = np.random.default_rng(seed if days == DAYS else midnight.toordinal())
        ref = (f"seed-{midnight:%y%m%d}-{n}" for n in count())

        def clock(day: datetime, low: float, high: float) -> datetime:
            return day + timedelta(minutes=float(rng.uniform(low * 60, high * 60)))

        def later(at: datetime, low_h: float, high_h: float) -> datetime:
            """Some hours on, moved into the working day."""
            t = (at + timedelta(hours=float(rng.uniform(low_h, high_h)))).astimezone(PLANT_TZ)
            if t.hour < 8:
                t = t.replace(hour=8, minute=int(rng.integers(5, 55)))
            elif t.hour >= 19:
                t = (t + timedelta(days=1)).replace(hour=8, minute=int(rng.integers(5, 55)))
            return t

        def finish(batch: Batch, at: datetime, dirt: float) -> None:
            """Process, grade and sell, stopping where the present cuts in."""
            at = later(at, 3, 40)
            if at > now:
                return
            run = simulator.processing(rng, Material(batch.material), batch.current_kg, dirt,
                                       at.month)
            out, minutes = batch.current_kg * (1 - run.loss_pct / 100), run.duration_min
            fault = rng.random()
            if fault < 0.02:
                out *= rng.uniform(0.62, 0.78)
            elif fault < 0.03:
                out = batch.current_kg * rng.uniform(1.05, 1.12)
            elif fault < 0.045:
                minutes *= rng.uniform(0.12, 0.3)
            custody.process(db, manager, batch, output_kg=round(out, 1),
                            method=METHODS.get(batch.material, "WASH_SHRED"),
                            duration_min=round(minutes), at=at,
                            channel=Channel.WHATSAPP if rng.random() < 0.3 else Channel.MANUAL)
            at = later(at, 1, 12)
            if at > now:
                return
            recovery = 100 - run.loss_pct
            usual = 100 - MATERIALS[Material(batch.material)].loss_mean
            letter = (Grade.A if recovery > usual else Grade.B if recovery > usual - 5
                      else Grade.C)
            price = PRICES[batch.material] * {"A": 1.0, "B": 0.88, "C": 0.7}[letter]
            custody.grade(db, manager, batch, grade=letter, ask_price_per_kg=round(price),
                          purity_pct=round(float(np.clip(99.6 - dirt * 0.25, 85, 99.8)), 1), at=at)
            age_days = (now - at).days
            for a in db.scalars(select(Anomaly).join(Batch).where(
                    Batch.root_id == batch.root_id, Anomaly.status == AnomalyStatus.OPEN)):
                if age_days < 6:
                    continue
                real = a.severity == "HIGH" or rng.random() < 0.35
                a.status = AnomalyStatus.CONFIRMED if real else AnomalyStatus.DISMISSED
                a.note = ("Scale re-checked. The shortfall is real and the shift lead was told."
                          if real else "Checked with the operator. The reading is right.")
                a.reviewed_by, a.reviewed_at = manager.id, a.created_at + timedelta(hours=5)
            checks.score_trust(db, batch)
            db.flush()
            at = later(at, 18, 120)
            if at > now:
                return
            options = [m for m in custody.match_partners(db, batch) if not m["blocked_reason"]]
            if not options or rng.random() < 0.05:
                return
            try:
                custody.dispatch(db, manager, batch, partner_id=options[0]["partner_id"],
                                 vehicle=f"MH-0{rng.integers(1, 5)}-AB-{rng.integers(1000, 9999)}",
                                 at=at)
            except DomainError:
                return  # a serious flag is waiting for review

        def journey(day: datetime) -> None:
            by_bin = rng.random() < 0.6
            if by_bin:
                bin_ = db.get(Bin, BINS[rng.integers(len(BINS))][0])
                material, vendor_id = Material(bin_.material), bin_.vendor_id
                estimate = float(np.clip(rng.lognormal(4.7, 0.45), 25, 480))
                picked = clock(day, 7.5, 12)
                if picked > now:
                    return
                far = rng.random() < 0.02
                pickup = custody.collect(
                    db, workers[int(rng.random() < 0.4)], bin_id=bin_.id, material=material,
                    estimated_kg=round(estimate), client_ref=next(ref),
                    lat=bin_.lat + float(rng.normal(0, 0.0004)) + (0.03 if far else 0),
                    lng=bin_.lng + float(rng.normal(0, 0.0004)),
                    accuracy_m=float(rng.uniform(5, 25)), at=picked,
                    channel=Channel.QR_SCAN if rng.random() < 0.75 else Channel.WHATSAPP)
                arrive = later(picked, 1.5, 7)
                if arrive > now:
                    return
                weight = estimate * float(rng.normal(1.0, 0.08))
                if rng.random() < 0.025:
                    weight = estimate * float(rng.uniform(0.4, 0.6))
                source = {"pickup_id": pickup.id}
            else:
                material = Material(rng.choice(
                    ["PET", "HDPE", "ALUMINIUM", "CARDBOARD", "EWASTE", "OIL", "MIXED"],
                    p=[0.27, 0.2, 0.1, 0.16, 0.08, 0.07, 0.12]))
                vendor_id = VENDORS[rng.choice(5, p=[0.28, 0.2, 0.22, 0.12, 0.18])][0]
                weight = float(np.clip(rng.lognormal(5.3, 0.5), 40, 900))
                arrive = clock(day, 9, 18)
                if arrive > now:
                    return
                source = {"vendor_id": vendor_id, "material": material,
                          "channel": Channel.WHATSAPP if rng.random() < 0.35 else Channel.MANUAL}
            dirt = simulator.contamination(rng, material, quality[vendor_id])
            batch = custody.receive(db, manager, intake_kg=round(weight, 1),
                                    contamination_pct=round(dirt, 1), at=arrive, **source)
            if material != Material.MIXED:
                finish(batch, arrive, dirt)
                return
            at = later(arrive, 2, 20)
            if at > now:
                return
            keep = rng.dirichlet([9, 6, 5, 1.6]) * batch.current_kg * (1 - dirt / 100)
            missing = 0.82 if rng.random() < 0.05 else 1.0
            outputs = [(m, round(float(w) * missing, 1)) for m, w in
                       zip((Material.PET, Material.HDPE, Material.CARDBOARD, Material.ALUMINIUM),
                           keep, strict=True) if w > 3]
            children = custody.segregate(
                db, manager, batch, outputs=outputs, at=at,
                reject_kg=round(batch.current_kg * dirt / 100, 1),
                duration_min=round(batch.current_kg / 6))
            for child in children:
                finish(child, at, dirt / 2)

        if days < DAYS:
            for p in db.scalars(select(Pickup).where(Pickup.due_on < f"{midnight:%Y-%m-%d}")).all():
                if p.status == PickupStatus.ASSIGNED:
                    p.status = PickupStatus.CANCELLED
                elif p.status == PickupStatus.COLLECTED:
                    custody.receive(db, manager, pickup_id=p.id, contamination_pct=4.0,
                                    intake_kg=round(p.estimated_kg * 0.97, 1),
                                    at=p.collected_at + timedelta(hours=3))

        for d in range(days, -1, -1):
            day = midnight - timedelta(days=d)
            if day.weekday() == 6:
                continue
            for _ in range(rng.poisson(2.1)):
                journey(day)
            db.commit()

        # Work for today, whatever the time of day.
        today = f"{midnight:%Y-%m-%d}"
        for bin_id, worker in (("BIN-042", 0), ("BIN-023", 0), ("BIN-064", 0), ("BIN-077", 1)):
            with suppress(DomainError):  # a visitor may already have assigned or closed it
                custody.assign_pickup(db, bin_id, workers[worker].id, today)
        bin_ = db.get(Bin, "BIN-017")
        custody.collect(db, workers[1], bin_id=bin_.id, material=Material.HDPE, estimated_kg=95,
                        lat=bin_.lat, lng=bin_.lng, accuracy_m=9, client_ref=next(ref),
                        at=now - timedelta(hours=2))
        # One serious fault waiting for review, so the demo always has something to decide.
        if not db.scalar(select(Anomaly.id).where(Anomaly.status == AnomalyStatus.OPEN,
                                                  Anomaly.severity == "HIGH").limit(1)):
            yesterday = later(now - timedelta(hours=30), 0, 1)
            suspect = custody.receive(db, manager, vendor_id="V-04", material=Material.PET,
                                      intake_kg=312.0, contamination_pct=8.5, at=yesterday)
            custody.process(db, manager, suspect, output_kg=201.5, duration_min=64,
                            at=yesterday + timedelta(hours=3))
        lot = next((b for b in db.scalars(select(Batch).where(
            Batch.status == BatchStatus.READY, Batch.material == "PET"))
            if any(m["partner_id"] == "P-01" and not m["blocked_reason"]
                   for m in custody.match_partners(db, b))), None)
        if lot and not db.scalar(select(LotRequest.id).where(LotRequest.status == "OPEN").limit(1)):
            db.add(LotRequest(batch_id=lot.id, partner_id="P-01",
                              offer_per_kg=lot.ask_price_per_kg - 3,
                              note="Can collect from the plant on Friday."))
        db.commit()
        counts = dict(db.execute(select(Batch.status, func.count()).group_by(Batch.status)).all())
        print("Demo plant ready.", counts)


def admin(email: str, name: str) -> None:
    password = os.environ.get("CIRCULENS_ADMIN_PASSWORD") or getpass.getpass("Password: ")
    if len(password) < 10:
        raise SystemExit("Use at least 10 characters.")
    with SessionLocal() as db:
        db.add(User(email=email.strip().lower(), name=name, role=Role.MANAGER,
                    password_hash=hash_password(password)))
        db.commit()
    print(f"Manager account created for {email}.")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    commands = parser.add_subparsers(dest="command", required=True)
    commands.add_parser("demo")
    add = commands.add_parser("admin")
    add.add_argument("email")
    add.add_argument("name")
    args = parser.parse_args()
    if args.command == "demo":
        if not get_settings().demo:
            raise SystemExit("Set CIRCULENS_DEMO=true to load the demo plant.")
        demo()
    else:
        admin(args.email, args.name)
