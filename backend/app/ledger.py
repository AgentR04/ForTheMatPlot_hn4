"""Hash-chained custody events and Ed25519-signed passports.

Each event's hash covers its own facts and the previous event's hash, so changing, removing or
reordering a stored event breaks every hash after it. A child batch's first event carries its
parent's head hash, so the chain follows material through a split.
"""

import base64
import hashlib
import json
from datetime import UTC, datetime
from functools import lru_cache

from cryptography.exceptions import InvalidSignature
from cryptography.hazmat.primitives import serialization
from cryptography.hazmat.primitives.asymmetric.ed25519 import Ed25519PrivateKey, Ed25519PublicKey
from sqlalchemy.orm import Session

from .config import get_settings
from .models import Batch, CustodyEvent, EventType, Passport

GENESIS = "0" * 64


def canonical(value) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def iso(at: datetime) -> str:
    return at.astimezone(UTC).isoformat(timespec="microseconds")


def event_hash(e: CustodyEvent) -> str:
    facts = {
        "batch_id": e.batch_id,
        "seq": e.seq,
        "type": str(e.type),
        "at": iso(e.at),
        "actor_id": e.actor_id,
        "channel": str(e.channel),
        # Coerced so 300 and 300.0 hash the same before and after a database round trip.
        "input_kg": None if e.input_kg is None else float(e.input_kg),
        "output_kg": None if e.output_kg is None else float(e.output_kg),
        "duration_min": None if e.duration_min is None else float(e.duration_min),
        "data": e.data,
        "prev_hash": e.prev_hash,
    }
    return hashlib.sha256(canonical(facts).encode()).hexdigest()


def append(db: Session, batch: Batch, type_: EventType, *, at, actor_id, channel,
           input_kg=None, output_kg=None, duration_min=None, data=None) -> CustodyEvent:
    last = batch.events[-1] if batch.events else None
    event = CustodyEvent(
        batch_id=batch.id,
        seq=last.seq + 1 if last else 1,
        type=type_,
        at=at,
        actor_id=actor_id,
        channel=channel,
        input_kg=input_kg,
        output_kg=output_kg,
        duration_min=duration_min,
        data=data or {},
        prev_hash=last.hash if last else GENESIS,
    )
    event.hash = event_hash(event)
    batch.events.append(event)
    db.flush()
    return event


def verify_chain(batch: Batch) -> str | None:
    """Return what is wrong with a batch's chain, or None when it is intact."""
    prev = GENESIS
    if not batch.events:
        return "The batch has no custody events."
    for expected_seq, e in enumerate(batch.events, start=1):
        if e.seq != expected_seq:
            return f"Step {expected_seq} is missing."
        if e.prev_hash != prev:
            return f"Step {e.seq} ({e.type}) does not follow from the step before it."
        if event_hash(e) != e.hash:
            return f"Step {e.seq} ({e.type}) was changed after it was recorded."
        prev = e.hash
    return None


@lru_cache
def _private_key() -> Ed25519PrivateKey:
    settings = get_settings()
    if settings.signing_key_pem:
        pem = settings.signing_key_pem.replace("\\n", "\n").encode()
        return serialization.load_pem_private_key(pem, password=None)
    path = settings.data_dir / "signing_key.pem"
    if not path.exists():
        key = Ed25519PrivateKey.generate()
        path.write_bytes(
            key.private_bytes(
                serialization.Encoding.PEM,
                serialization.PrivateFormat.PKCS8,
                serialization.NoEncryption(),
            )
        )
        path.chmod(0o600)
    return serialization.load_pem_private_key(path.read_bytes(), password=None)


def public_key_b64() -> str:
    raw = _private_key().public_key().public_bytes(
        serialization.Encoding.Raw, serialization.PublicFormat.Raw
    )
    return base64.b64encode(raw).decode()


def _id_of(public_b64: str) -> str:
    return hashlib.sha256(base64.b64decode(public_b64)).hexdigest()[:16]


def key_id() -> str:
    return _id_of(public_key_b64())


def trusted_key(id_: str) -> str | None:
    """The public key with this id, if it is the current key or a listed earlier one."""
    retired = [k.strip() for k in get_settings().retired_public_keys.split(",") if k.strip()]
    return next((k for k in [public_key_b64(), *retired] if _id_of(k) == id_), None)


def sign(payload: str) -> str:
    return base64.b64encode(_private_key().sign(payload.encode())).decode()


def seal_problem(p: Passport) -> str | None:
    """Why a stored passport does not verify, or None. An unknown key counts as a failure."""
    if hashlib.sha256(p.payload.encode()).hexdigest() != p.sha256:
        return "The passport text was changed after it was sealed."
    key = trusted_key(p.key_id)
    if key is None:
        return "The passport was signed with a key this plant does not recognise."
    try:
        Ed25519PublicKey.from_public_bytes(base64.b64decode(key)).verify(
            base64.b64decode(p.signature), p.payload.encode())
    except (InvalidSignature, ValueError):
        return "The passport's signature is not valid."
    return None
