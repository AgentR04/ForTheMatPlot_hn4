from datetime import datetime
from enum import StrEnum

from sqlalchemy import (
    JSON,
    Boolean,
    CheckConstraint,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base, UTCDateTime, utcnow


class Role(StrEnum):
    WORKER = "worker"
    MANAGER = "manager"
    BRAND = "brand"
    PARTNER = "partner"


class Material(StrEnum):
    PET = "PET"
    HDPE = "HDPE"
    ALUMINIUM = "ALUMINIUM"
    CARDBOARD = "CARDBOARD"
    EWASTE = "EWASTE"
    OIL = "OIL"
    MIXED = "MIXED"


class Channel(StrEnum):
    QR_SCAN = "QR_SCAN"
    WEBCHAT = "WEBCHAT"
    WHATSAPP = "WHATSAPP"
    VOICE = "VOICE"
    MANUAL = "MANUAL"


class PickupStatus(StrEnum):
    ASSIGNED = "ASSIGNED"
    COLLECTED = "COLLECTED"
    RECEIVED = "RECEIVED"
    CANCELLED = "CANCELLED"


class BatchStatus(StrEnum):
    RECEIVED = "RECEIVED"
    SEGREGATED = "SEGREGATED"
    PROCESSED = "PROCESSED"
    READY = "READY"
    DISPATCHED = "DISPATCHED"
    SPLIT = "SPLIT"
    REJECTED = "REJECTED"


class EventType(StrEnum):
    COLLECTED = "COLLECTED"
    RECEIVED = "RECEIVED"
    SPLIT_FROM = "SPLIT_FROM"
    SEGREGATED = "SEGREGATED"
    PROCESSED = "PROCESSED"
    GRADED = "GRADED"
    DISPATCHED = "DISPATCHED"


class Grade(StrEnum):
    A = "A"
    B = "B"
    C = "C"
    REJECT = "REJECT"


class AnomalyStatus(StrEnum):
    OPEN = "OPEN"
    CONFIRMED = "CONFIRMED"
    DISMISSED = "DISMISSED"


class Severity(StrEnum):
    LOW = "LOW"
    MEDIUM = "MEDIUM"
    HIGH = "HIGH"


class RequestStatus(StrEnum):
    OPEN = "OPEN"
    ACCEPTED = "ACCEPTED"
    DECLINED = "DECLINED"
    WITHDRAWN = "WITHDRAWN"


def _in(column: str, enum: type[StrEnum]) -> CheckConstraint:
    values = ", ".join(f"'{m.value}'" for m in enum)
    return CheckConstraint(f"{column} IN ({values})", name=f"{column}_valid")


class Partner(Base):
    __tablename__ = "partners"
    __table_args__ = (
        CheckConstraint("min_kg >= 0 AND max_kg > min_kg", name="partner_range_valid"),
        CheckConstraint("reliability BETWEEN 0 AND 1", name="partner_reliability_valid"),
    )
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    city: Mapped[str] = mapped_column(String(80))
    lat: Mapped[float]
    lng: Mapped[float]
    materials: Mapped[list] = mapped_column(JSON)
    min_grade: Mapped[str] = mapped_column(String(10), default=Grade.B)
    min_kg: Mapped[float] = mapped_column(Float, default=0)
    max_kg: Mapped[float] = mapped_column(Float, default=5000)
    reliability: Mapped[float] = mapped_column(Float, default=0.7)
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class User(Base):
    __tablename__ = "users"
    __table_args__ = (_in("role", Role),)
    id: Mapped[int] = mapped_column(primary_key=True)
    email: Mapped[str] = mapped_column(String(200), unique=True)
    name: Mapped[str] = mapped_column(String(120))
    role: Mapped[str] = mapped_column(String(20))
    password_hash: Mapped[str] = mapped_column(String(300))
    phone: Mapped[str | None] = mapped_column(String(20), unique=True)
    partner_id: Mapped[str | None] = mapped_column(ForeignKey("partners.id"))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class AuthSession(Base):
    __tablename__ = "sessions"
    token_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    expires_at: Mapped[datetime] = mapped_column(UTCDateTime)
    user: Mapped[User] = relationship()


class Vendor(Base):
    __tablename__ = "vendors"
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(120), unique=True)
    area: Mapped[str] = mapped_column(String(120))
    phone: Mapped[str | None] = mapped_column(String(20))
    lat: Mapped[float]
    lng: Mapped[float]
    active: Mapped[bool] = mapped_column(Boolean, default=True)


class Bin(Base):
    __tablename__ = "bins"
    id: Mapped[str] = mapped_column(String(20), primary_key=True)
    name: Mapped[str] = mapped_column(String(120))
    address: Mapped[str] = mapped_column(String(200), default="")
    lat: Mapped[float]
    lng: Mapped[float]
    material: Mapped[str] = mapped_column(String(20))
    vendor_id: Mapped[str] = mapped_column(ForeignKey("vendors.id"))
    active: Mapped[bool] = mapped_column(Boolean, default=True)
    vendor: Mapped[Vendor] = relationship()


class Pickup(Base):
    __tablename__ = "pickups"
    __table_args__ = (
        _in("status", PickupStatus),
        CheckConstraint("estimated_kg IS NULL OR estimated_kg > 0", name="pickup_kg_positive"),
        Index("ix_pickups_worker_status", "worker_id", "status"),
    )
    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    bin_id: Mapped[str] = mapped_column(ForeignKey("bins.id"), index=True)
    worker_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    status: Mapped[str] = mapped_column(String(20))
    due_on: Mapped[str] = mapped_column(String(10))
    material: Mapped[str | None] = mapped_column(String(20))
    estimated_kg: Mapped[float | None]
    lat: Mapped[float | None]
    lng: Mapped[float | None]
    accuracy_m: Mapped[float | None]
    distance_m: Mapped[float | None]
    channel: Mapped[str | None] = mapped_column(String(20))
    note: Mapped[str | None] = mapped_column(String(500))
    # Set by the phone, so a scan resent after a lost connection is recorded once.
    client_ref: Mapped[str | None] = mapped_column(String(64), unique=True)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    collected_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    batch_id: Mapped[str | None] = mapped_column(ForeignKey("batches.id"))
    bin: Mapped[Bin] = relationship()
    worker: Mapped[User] = relationship()


class Batch(Base):
    __tablename__ = "batches"
    __table_args__ = (
        _in("status", BatchStatus),
        _in("material", Material),
        CheckConstraint("intake_kg > 0", name="batch_intake_positive"),
        CheckConstraint("current_kg >= 0", name="batch_current_not_negative"),
        CheckConstraint("trust_score BETWEEN 0 AND 100", name="batch_trust_range"),
        Index("ix_batches_status_created", "status", "created_at"),
    )
    id: Mapped[str] = mapped_column(String(24), primary_key=True)
    parent_id: Mapped[str | None] = mapped_column(ForeignKey("batches.id"), index=True)
    root_id: Mapped[str] = mapped_column(String(24), index=True)
    vendor_id: Mapped[str] = mapped_column(ForeignKey("vendors.id"), index=True)
    material: Mapped[str] = mapped_column(String(20))
    status: Mapped[str] = mapped_column(String(20))
    intake_kg: Mapped[float]
    current_kg: Mapped[float]
    contamination_pct: Mapped[float | None]
    grade: Mapped[str | None] = mapped_column(String(10))
    ask_price_per_kg: Mapped[float | None]
    trust_score: Mapped[int] = mapped_column(Integer, default=100)
    trust_factors: Mapped[list] = mapped_column(JSON, default=list)
    co2e_kg: Mapped[float | None]
    partner_id: Mapped[str | None] = mapped_column(ForeignKey("partners.id"))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow, index=True)
    updated_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    dispatched_at: Mapped[datetime | None] = mapped_column(UTCDateTime, index=True)
    # Optimistic lock: two people acting on one batch cannot both succeed.
    version: Mapped[int] = mapped_column(Integer, default=1)

    vendor: Mapped[Vendor] = relationship()
    partner: Mapped[Partner | None] = relationship()
    events: Mapped[list["CustodyEvent"]] = relationship(
        order_by="CustodyEvent.seq", back_populates="batch"
    )
    anomalies: Mapped[list["Anomaly"]] = relationship(order_by="Anomaly.id", back_populates="batch")
    predictions: Mapped[list["Prediction"]] = relationship(order_by="Prediction.id")

    __mapper_args__ = {"version_id_col": version}


class CustodyEvent(Base):
    """Append-only. Triggers in the migration reject UPDATE and DELETE."""

    __tablename__ = "custody_events"
    __table_args__ = (
        _in("type", EventType),
        UniqueConstraint("batch_id", "seq", name="event_seq_unique"),
        Index("ix_events_type_at", "type", "at"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    batch_id: Mapped[str] = mapped_column(ForeignKey("batches.id"))
    seq: Mapped[int]
    type: Mapped[str] = mapped_column(String(20))
    at: Mapped[datetime] = mapped_column(UTCDateTime)
    actor_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    channel: Mapped[str] = mapped_column(String(20))
    input_kg: Mapped[float | None]
    output_kg: Mapped[float | None]
    duration_min: Mapped[float | None]
    data: Mapped[dict] = mapped_column(JSON, default=dict)
    prev_hash: Mapped[str] = mapped_column(String(64))
    hash: Mapped[str] = mapped_column(String(64), unique=True)
    batch: Mapped[Batch] = relationship(back_populates="events")
    actor: Mapped[User] = relationship()


class Anomaly(Base):
    __tablename__ = "anomalies"
    __table_args__ = (
        _in("status", AnomalyStatus),
        _in("severity", Severity),
        Index("ix_anomalies_status", "status", "created_at"),
    )
    id: Mapped[int] = mapped_column(primary_key=True)
    batch_id: Mapped[str] = mapped_column(ForeignKey("batches.id"), index=True)
    event_id: Mapped[int | None] = mapped_column(ForeignKey("custody_events.id"))
    rule: Mapped[str] = mapped_column(String(40))
    severity: Mapped[str] = mapped_column(String(10))
    explanation: Mapped[str] = mapped_column(Text)
    evidence: Mapped[dict] = mapped_column(JSON, default=dict)
    status: Mapped[str] = mapped_column(String(12), default=AnomalyStatus.OPEN)
    note: Mapped[str | None] = mapped_column(String(500))
    reviewed_by: Mapped[int | None] = mapped_column(ForeignKey("users.id"))
    reviewed_at: Mapped[datetime | None] = mapped_column(UTCDateTime)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    batch: Mapped[Batch] = relationship(back_populates="anomalies")


class Prediction(Base):
    __tablename__ = "predictions"
    id: Mapped[int] = mapped_column(primary_key=True)
    batch_id: Mapped[str] = mapped_column(ForeignKey("batches.id"), index=True)
    model_version: Mapped[str] = mapped_column(String(40))
    yield_pct: Mapped[float]
    low_pct: Mapped[float]
    high_pct: Mapped[float]
    actual_pct: Mapped[float | None]
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    settled_at: Mapped[datetime | None] = mapped_column(UTCDateTime, index=True)


class Passport(Base):
    """The exact signed text is stored, so it is verified byte for byte."""

    __tablename__ = "passports"
    batch_id: Mapped[str] = mapped_column(ForeignKey("batches.id"), primary_key=True)
    payload: Mapped[str] = mapped_column(Text)
    sha256: Mapped[str] = mapped_column(String(64))
    signature: Mapped[str] = mapped_column(String(120))
    key_id: Mapped[str] = mapped_column(String(16))
    sealed_at: Mapped[datetime] = mapped_column(UTCDateTime)


class LotRequest(Base):
    __tablename__ = "lot_requests"
    __table_args__ = (_in("status", RequestStatus),)
    id: Mapped[int] = mapped_column(primary_key=True)
    batch_id: Mapped[str] = mapped_column(ForeignKey("batches.id"), index=True)
    partner_id: Mapped[str] = mapped_column(ForeignKey("partners.id"), index=True)
    offer_per_kg: Mapped[float | None]
    note: Mapped[str | None] = mapped_column(String(500))
    status: Mapped[str] = mapped_column(String(12), default=RequestStatus.OPEN)
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    batch: Mapped[Batch] = relationship()
    partner: Mapped[Partner] = relationship()


class EprTarget(Base):
    __tablename__ = "epr_targets"
    __table_args__ = (UniqueConstraint("year", "material", name="epr_target_unique"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    year: Mapped[int]
    material: Mapped[str] = mapped_column(String(20))
    target_kg: Mapped[float]


class AssistantTurn(Base):
    """One message and what was understood from it. Doubles as the evaluation log."""

    __tablename__ = "assistant_turns"
    __table_args__ = (Index("ix_turns_user", "user_id", "id"),)
    id: Mapped[int] = mapped_column(primary_key=True)
    user_id: Mapped[int] = mapped_column(ForeignKey("users.id"))
    # The sign-in it belongs to, on demo accounts only, because many people share those.
    visit: Mapped[str | None] = mapped_column(String(16))
    channel: Mapped[str] = mapped_column(String(20))
    external_id: Mapped[str | None] = mapped_column(String(200), unique=True)
    text: Mapped[str] = mapped_column(Text)
    reply: Mapped[dict] = mapped_column(JSON)
    intent: Mapped[str] = mapped_column(String(20))
    reader: Mapped[str] = mapped_column(String(60))
    retries: Mapped[int] = mapped_column(Integer, default=0)
    latency_ms: Mapped[int] = mapped_column(Integer, default=0)
    draft: Mapped[dict | None] = mapped_column(JSON)
    draft_status: Mapped[str | None] = mapped_column(String(12))
    created_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)


class AuditRun(Base):
    __tablename__ = "audit_runs"
    id: Mapped[int] = mapped_column(primary_key=True)
    started_at: Mapped[datetime] = mapped_column(UTCDateTime, default=utcnow)
    batches_checked: Mapped[int] = mapped_column(Integer, default=0)
    findings: Mapped[list] = mapped_column(JSON, default=list)
    trigger: Mapped[str] = mapped_column(String(12), default="schedule")
