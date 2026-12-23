import base64
import hashlib
import json

import pytest
from conftest import ok
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from sqlalchemy import text
from sqlalchemy.exc import DatabaseError

from app import auditor, ledger
from app.config import get_settings
from app.models import Batch, Passport


@pytest.mark.parametrize("change", [
    "UPDATE custody_events SET output_kg = output_kg + 50 WHERE batch_id = :id",
    "DELETE FROM custody_events WHERE batch_id = :id",
    "UPDATE passports SET payload = '{}' WHERE batch_id = :id",
    "DELETE FROM passports WHERE batch_id = :id",
])
def test_database_refuses_edits(db, sold, change):
    b = sold()
    with pytest.raises(DatabaseError, match="append-only"):
        db.execute(text(change), {"id": b["id"]})
    db.rollback()


def _without_triggers(db, sql, **args):
    """What someone with full control of the database could do."""
    if db.bind.dialect.name == "sqlite":
        saved = db.execute(text(
            "SELECT name, sql FROM sqlite_master WHERE type = 'trigger'")).all()
        for name, _ in saved:
            db.execute(text(f"DROP TRIGGER {name}"))
        db.execute(text(sql), args)
        for _, create in saved:
            db.execute(text(create))
    else:
        for table in ("custody_events", "passports"):
            db.execute(text(f"ALTER TABLE {table} DISABLE TRIGGER USER"))
        db.execute(text(sql), args)
        for table in ("custody_events", "passports"):
            db.execute(text(f"ALTER TABLE {table} ENABLE TRIGGER USER"))
    db.commit()
    db.expire_all()


def test_a_changed_weight_is_found_and_shown_to_the_public(db, sold, anyone):
    b = sold()
    assert ledger.verify_chain(db.get(Batch, b["id"])) is None
    _without_triggers(
        db, "UPDATE custody_events SET output_kg = output_kg + 50 "
            "WHERE batch_id = :id AND type = 'PROCESSED'", id=b["id"])
    assert "changed after" in ledger.verify_chain(db.get(Batch, b["id"]))
    p = ok(anyone.get(f"/api/passports/{b['id']}"))
    assert p["ledger_matches"] is False and "changed after" in p["ledger_problem"]
    assert ("tampered", b["id"]) in {(f["kind"], f["batch_id"]) for f in auditor.run(db).findings}


def test_a_removed_step_is_found(db, sold):
    b = sold()
    _without_triggers(db, "DELETE FROM custody_events WHERE batch_id = :id AND seq = 2",
                      id=b["id"])
    assert "Step 2 is missing" in ledger.verify_chain(db.get(Batch, b["id"]))


def test_passport_verifies_without_our_code(sold, anyone):
    """What the browser does: hash the exact text, check the signature, compare."""
    b = sold()
    p = ok(anyone.get(f"/api/passports/{b['id']}"))
    raw = p["payload"].encode()
    assert hashlib.sha256(raw).hexdigest() == p["sha256"]
    Ed25519PublicKey.from_public_bytes(base64.b64decode(p["public_key"])).verify(
        base64.b64decode(p["signature"]), raw)
    body = json.loads(p["payload"])
    assert body["head_hash"] == b["events"][-1]["hash"] == body["steps"][-1]["hash"]
    mass = body["mass"]
    assert mass["entered_kg"] == pytest.approx(mass["dispatched_kg"] + mass["lost_kg"])


def test_forged_passport_with_an_unknown_key_fails(db, sold):
    p = db.get(Passport, sold()["id"])
    assert ledger.seal_problem(p) is None
    forger = Ed25519PrivateKey.generate()
    public = base64.b64encode(forger.public_key().public_bytes_raw()).decode()
    db.expunge(p)
    p.payload = p.payload.replace('"grade":"A"', '"grade":"B"')
    p.sha256 = hashlib.sha256(p.payload.encode()).hexdigest()
    assert "signature" in ledger.seal_problem(p)
    p.signature = base64.b64encode(forger.sign(p.payload.encode())).decode()
    p.key_id = hashlib.sha256(base64.b64decode(public)).hexdigest()[:16]
    assert "does not recognise" in ledger.seal_problem(p)


def test_listed_earlier_key_still_verifies(db, sold, monkeypatch):
    p = db.get(Passport, sold()["id"])
    earlier = ledger.public_key_b64()
    current = Ed25519PrivateKey.generate()
    monkeypatch.setattr(ledger, "_private_key", lambda: current)
    assert "does not recognise" in ledger.seal_problem(p)
    monkeypatch.setattr(get_settings(), "retired_public_keys", f" {earlier} ,")
    assert ledger.seal_problem(p) is None


def test_missing_passport_explains_itself(anyone, receive):
    b = receive()
    r = anyone.get(f"/api/passports/{b['id']}")
    assert r.status_code == 404 and "issued when" in r.json()["message"]
