from datetime import date, datetime
from typing import Annotated, Literal

from pydantic import AfterValidator, BaseModel, ConfigDict, Field, StringConstraints

from .models import (
    AnomalyStatus,
    BatchStatus,
    Channel,
    EventType,
    Grade,
    Material,
    PickupStatus,
    RequestStatus,
    Role,
    Severity,
)

Kg = Annotated[float, Field(gt=0, le=50_000)]
KgOrZero = Annotated[float, Field(ge=0, le=50_000)]
Pct = Annotated[float, Field(ge=0, le=100)]
Lat = Annotated[float, Field(ge=-90, le=90)]
Lng = Annotated[float, Field(ge=-180, le=180)]
Short = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=120)]
Note = Annotated[str, StringConstraints(strip_whitespace=True, max_length=500)]
Code = Annotated[
    str, StringConstraints(strip_whitespace=True, to_upper=True, pattern=r"^[A-Za-z0-9-]{2,20}$")
]
Email = Annotated[
    str, StringConstraints(strip_whitespace=True, to_lower=True, max_length=200,
                           pattern=r"^[^@\s]+@[^@\s]+\.[^@\s]+$")
]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, pattern=r"^\+?[0-9]{8,15}$")]


def _real_day(value: str) -> str:
    try:
        date.fromisoformat(value)
    except ValueError:
        raise ValueError("there is no such day") from None
    return value


Day = Annotated[str, StringConstraints(pattern=r"^\d{4}-\d\d-\d\d$"), AfterValidator(_real_day)]
Month = Annotated[str, StringConstraints(pattern=r"^\d{4}-(0[1-9]|1[0-2])$")]


class Out(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class In(BaseModel):
    model_config = ConfigDict(extra="forbid")


class ErrorOut(BaseModel):
    message: str
    field: str | None = None


# Accounts


class LoginIn(In):
    email: str = Field(max_length=200)
    password: str = Field(max_length=200)


class UserOut(Out):
    id: int
    email: str
    name: str
    role: Role
    phone: str | None
    partner_id: str | None
    active: bool


class UserIn(In):
    email: Email
    name: Short
    role: Role
    password: str = Field(min_length=10, max_length=200)
    phone: Phone | None = None
    partner_id: str | None = None


class UserPatch(In):
    name: Short | None = None
    phone: Phone | None = None
    password: str | None = Field(None, min_length=10, max_length=200)
    active: bool | None = None


class DemoAccount(BaseModel):
    email: str
    name: str
    role: Role


class ConfigOut(BaseModel):
    demo: bool
    locked: bool = Field(description="A shared demo: people and places cannot be changed.")
    demo_accounts: list[DemoAccount]
    demo_password: str | None
    plant: dict
    public_url: str


# Network


class VendorIn(In):
    id: Code
    name: Short
    area: Short
    phone: Phone | None = None
    lat: Lat
    lng: Lng
    active: bool = True


class VendorOut(Out):
    id: str
    name: str
    area: str
    phone: str | None
    lat: float
    lng: float
    active: bool


class VendorScore(VendorOut):
    loads: int
    intake_kg: float
    contamination_pct: float | None
    yield_pct: float | None
    flags: int
    trust_score: float | None


class BinIn(In):
    id: Code
    name: Short
    address: str = Field("", max_length=200)
    lat: Lat
    lng: Lng
    material: Material
    vendor_id: str
    active: bool = True


class BinOut(Out):
    id: str
    name: str
    address: str
    lat: float
    lng: float
    material: Material
    vendor_id: str
    active: bool


class PartnerIn(In):
    id: Code
    name: Short
    city: str = Field(min_length=1, max_length=80)
    lat: Lat
    lng: Lng
    materials: list[Material] = Field(min_length=1)
    min_grade: Literal["A", "B", "C"] = "B"
    min_kg: KgOrZero = 0
    max_kg: Kg = 5000
    reliability: float = Field(0.7, ge=0, le=1)
    active: bool = True


class PartnerOut(Out):
    id: str
    name: str
    city: str
    lat: float
    lng: float
    materials: list[Material]
    min_grade: str
    min_kg: float
    max_kg: float
    reliability: float
    active: bool


# Pickups


class AssignIn(In):
    bin_id: str
    worker_id: int
    due_on: Day


class CollectIn(In):
    client_ref: str = Field(min_length=8, max_length=64)
    bin_id: str = Field(max_length=20)
    material: Material
    estimated_kg: Kg
    lat: Lat | None = None
    lng: Lng | None = None
    accuracy_m: float | None = Field(None, ge=0)
    note: Note | None = None
    collected_at: datetime | None = Field(
        None, description="When the scan happened, if it was sent later from an offline queue."
    )
    worker_id: int | None = Field(
        None, description="Who made the scan. Refused if someone else is signed in now."
    )


class PickupOut(Out):
    id: str
    status: PickupStatus
    due_on: str
    material: Material | None
    estimated_kg: float | None
    lat: float | None
    lng: float | None
    distance_m: float | None
    channel: Channel | None
    note: str | None
    collected_at: datetime | None
    batch_id: str | None
    bin: BinOut
    worker_name: str


# Batches


class ReceiveIn(In):
    pickup_id: str | None = None
    vendor_id: str | None = None
    material: Material | None = None
    intake_kg: Kg
    contamination_pct: Pct | None = None


class SortedOutput(In):
    material: Material
    kg: Kg


class SegregateIn(In):
    outputs: list[SortedOutput] = Field(min_length=1, max_length=7)
    reject_kg: KgOrZero = 0
    duration_min: float | None = Field(None, gt=0, le=10_000)


class ProcessIn(In):
    output_kg: Kg
    duration_min: float | None = Field(None, gt=0, le=10_000)
    method: Literal["WASH_SHRED", "SHRED", "BALE", "MELT", "REFINE", "DISMANTLE"] = "WASH_SHRED"


class GradeIn(In):
    grade: Grade
    purity_pct: Pct | None = None
    ask_price_per_kg: float | None = Field(None, gt=0, le=100_000)


class DispatchIn(In):
    partner_id: str
    vehicle: str | None = Field(None, max_length=20)


class TrustFactor(BaseModel):
    key: str
    label: str
    points: int
    out_of: int
    reason: str


class BatchRow(Out):
    id: str
    parent_id: str | None
    root_id: str
    material: Material
    status: BatchStatus
    grade: Grade | None
    intake_kg: float
    current_kg: float
    trust_score: int
    vendor_id: str
    vendor_name: str
    open_flags: int
    created_at: datetime
    updated_at: datetime
    dispatched_at: datetime | None


class BatchPage(BaseModel):
    items: list[BatchRow]
    total: int
    counts: dict[str, int] = Field(description="Batches in each status, ignoring the filter.")


class EventOut(BaseModel):
    seq: int
    type: EventType
    at: datetime
    actor_name: str
    channel: Channel
    input_kg: float | None
    output_kg: float | None
    duration_min: float | None
    data: dict
    hash: str


class AnomalyOut(BaseModel):
    id: int
    batch_id: str
    material: Material
    rule: str
    label: str
    severity: Severity
    explanation: str
    evidence: dict
    status: AnomalyStatus
    note: str | None
    reviewed_by: str | None
    reviewed_at: datetime | None
    created_at: datetime


class PredictionOut(Out):
    model_version: str
    yield_pct: float
    low_pct: float
    high_pct: float
    actual_pct: float | None


class FamilyMember(BaseModel):
    id: str
    parent_id: str | None
    material: Material
    status: BatchStatus
    kg: float


class BatchDetail(BatchRow):
    contamination_pct: float | None
    ask_price_per_kg: float | None
    co2e_kg: float | None
    partner_name: str | None
    trust_factors: list[TrustFactor]
    events: list[EventOut]
    anomalies: list[AnomalyOut]
    prediction: PredictionOut | None
    family: list[FamilyMember]
    chain_problem: str | None
    next_step: Literal["segregate", "process", "grade", "dispatch"] | None


class Match(BaseModel):
    partner_id: str
    name: str
    city: str
    distance_km: float
    score: int
    factors: list[dict]
    blocked_reason: str | None


class ReviewIn(In):
    status: Literal["CONFIRMED", "DISMISSED"]
    note: Note = Field(min_length=3)


class PassportOut(BaseModel):
    batch_id: str
    payload: str = Field(description="The exact signed text. Hash and verify it as is, then parse.")
    sha256: str
    signature: str
    key_id: str
    public_key: str = Field(description="Ed25519 public key, base64.")
    sealed_at: datetime
    ledger_matches: bool = Field(description="The plant's current records still match the seal.")
    ledger_problem: str | None


class PassportRow(BaseModel):
    batch_id: str
    material: Material
    grade: Grade
    kg: float
    co2e_kg: float
    trust_score: int
    buyer: str
    sealed_at: datetime


# Buying


class LotOut(BaseModel):
    batch_id: str
    material: Material
    grade: Grade
    kg: float
    ask_price_per_kg: float | None
    trust_score: int
    ready_since: datetime
    fit: Match | None = None
    my_request: RequestStatus | None = None


class RequestIn(In):
    batch_id: str
    offer_per_kg: float | None = Field(None, gt=0, le=100_000)
    note: Note | None = None


class RequestOut(BaseModel):
    id: int
    batch_id: str
    material: Material
    kg: float
    grade: Grade | None
    partner_id: str
    partner_name: str
    offer_per_kg: float | None
    note: str | None
    status: RequestStatus
    created_at: datetime
    passport_ready: bool


# Reports


class Kpi(BaseModel):
    value: float
    previous: float | None


class FlowNode(BaseModel):
    id: str
    label: str
    column: int
    kind: Literal["vendor", "material", "stock", "sold", "lost"]
    kg: float


class FlowLink(BaseModel):
    source: str
    target: str
    kg: float


class AttentionItem(BaseModel):
    kind: Literal["flag", "arrival", "request", "ready"]
    title: str
    detail: str
    link: str
    at: datetime


class YieldPoint(BaseModel):
    batch_id: str
    material: Material
    at: datetime
    predicted: float
    low: float
    high: float
    actual: float


class Overview(BaseModel):
    days: int
    received_kg: Kpi
    recovery_pct: Kpi
    dispatched_kg: Kpi
    co2e_kg: Kpi
    flow_nodes: list[FlowNode]
    flow_links: list[FlowLink]
    attention: list[AttentionItem]
    generated_at: datetime


class CarbonMonth(BaseModel):
    month: str
    co2e_kg: float
    kg: float


class CarbonOut(BaseModel):
    total_co2e_kg: float
    months: list[CarbonMonth]
    by_material: list[dict]
    equivalents: dict[str, float]
    factors: dict[str, float]


class EprMaterial(BaseModel):
    material: Material
    dispatched_kg: float
    target_kg: float | None
    co2e_kg: float


class EprOut(BaseModel):
    from_month: Month
    to_month: Month
    total_kg: float
    total_co2e_kg: float
    batches: int
    average_trust: float | None
    materials: list[EprMaterial]
    entries: list[PassportRow]


class TargetIn(In):
    year: int = Field(ge=2020, le=2100)
    material: Material
    target_kg: float = Field(gt=0, le=1e9)


class ModelStatus(BaseModel):
    info: dict | None
    recent: list[YieldPoint]
    recent_mae: float | None
    drifting: bool
    drift_note: str
    last_audit: dict | None


class SystemStatus(BaseModel):
    assistant: Literal["model", "rules_only"]
    assistant_model: str | None
    whatsapp: bool
    yield_model: bool
    demo: bool


# Assistant


class MessageIn(In):
    text: str = Field(min_length=1, max_length=1000)
    channel: Literal["WEBCHAT", "VOICE"] = "WEBCHAT"


class DraftField(BaseModel):
    key: str
    label: str
    value: str


class Reply(BaseModel):
    kind: Literal["answer", "draft", "clarify", "done", "refused"]
    text: str
    fields: list[DraftField] = []
    columns: list[str] = []
    rows: list[list[str]] = []
    link: str | None = None


class TurnOut(BaseModel):
    id: int
    text: str
    reply: Reply
    intent: str
    reader: str
    latency_ms: int
    draft_status: Literal["PENDING", "DONE", "CANCELLED"] | None
    created_at: datetime


# Set for documentation; every route may return these.
ERRORS = {code: {"model": ErrorOut} for code in (401, 403, 404, 409, 422)}
