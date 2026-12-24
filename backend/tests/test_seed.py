from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import sessionmaker

from app import ledger, prepare, seed
from app.db import Base, make_engine
from app.models import Batch, Bin, Partner, Pickup, PickupStatus, Vendor


def test_an_old_example_plant_catches_up_to_today(plant, tmp_path, monkeypatch):
    engine = make_engine(f"sqlite:///{(tmp_path / 'demo.db').as_posix()}")
    Base.metadata.create_all(engine)
    session = sessionmaker(engine)
    monkeypatch.setattr(seed, "SessionLocal", session)
    monkeypatch.setattr(seed, "DAYS", 9)
    built = datetime(2026, 11, 4, 12, tzinfo=UTC)

    def state(now):
        monkeypatch.setattr(seed, "utcnow", lambda: now)
        seed.demo()
        with session() as db:
            assert all(ledger.verify_chain(b) is None for b in db.scalars(select(Batch)))
            due = dict(db.execute(select(Pickup.due_on, func.count()).where(
                Pickup.status == PickupStatus.ASSIGNED).group_by(Pickup.due_on)).all())
            return db.scalar(select(func.count()).select_from(Batch)), due

    first, due = state(built)
    assert set(due) == {"2026-11-04"}
    later, due = state(built + timedelta(days=6))
    assert later > first and set(due) == {"2026-11-10"}, "old pickups were cancelled"
    assert state(built + timedelta(days=6, hours=2)) == (later, due), "nothing to add twice a day"
    with session() as db:  # what a visitor could do as the manager
        for row in (*db.scalars(select(Bin)), *db.scalars(select(Vendor)),
                    *db.scalars(select(Partner))):
            row.active = False
        db.commit()
    monkeypatch.setattr(prepare, "SessionLocal", session)
    monkeypatch.setattr(prepare.command, "upgrade", lambda *_: None)
    monkeypatch.setattr(seed, "utcnow", lambda: built + timedelta(days=9))
    prepare.main()  # must not raise, or the server would never start again
    engine.dispose()
