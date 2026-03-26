from typing import Any, Literal, Optional

from pydantic import BaseModel, ConfigDict, Field, model_validator


class EntitySchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    batch_id: Optional[str] = None
    parent_batch_id: Optional[str] = None
    event_type: Optional[Literal["SEGREGATION", "RECYCLING", "PROCESSING", "DISPATCH"]] = None
    material_type: Optional[Literal["PET", "HDPE", "MIXED", "EWASTE", "OIL", "CARDBOARD"]] = None
    quantity_kg: Optional[float] = Field(default=None, gt=0, lt=100000)
    vendor_id: Optional[str] = None
    buyer_id: Optional[str] = None
    source_type: Optional[Literal["PLANT", "DAILY_TRUCK", "BEACH_CLEANUP"]] = None
    qr_stage: Optional[Literal["COLLECTION", "SEGREGATION", "PROCESSING", "DISPATCH"]] = None
    worker_id: Optional[str] = None
    bin_id: Optional[str] = None
    gps_lat: Optional[float] = None
    gps_lng: Optional[float] = None
    date: Optional[str] = None
    quality_grade: Optional[str] = None
    contamination_pct: Optional[float] = Field(default=None, ge=0, le=100)
    notes: Optional[str] = None

    @model_validator(mode="after")
    def at_least_material_or_event(self) -> "EntitySchema":
        if not self.material_type and not self.event_type:
            raise ValueError("At least material_type or event_type must be present")
        return self


class FilterSchema(BaseModel):
    model_config = ConfigDict(extra="forbid")

    metric: Optional[Literal["yield", "carbon", "weight", "loss", "anomalies", "vendor_score", "batch_count", "lifecycle"]] = None
    material_type: Optional[Literal["PET", "HDPE", "MIXED", "EWASTE", "OIL", "CARDBOARD"]] = None
    vendor_id: Optional[str] = None
    date_from: Optional[str] = None
    date_to: Optional[str] = None
    group_by: Optional[Literal["material_type", "vendor_id", "date", "event_type"]] = None
    limit: Optional[int] = Field(default=10, ge=1, le=100)


class NLPProcessRequest(BaseModel):
    raw_input: str
    user_id: str
    role: Literal["field_worker", "plant_manager", "admin"]
    channel: str
    session_id: Optional[str] = None
    confirmed: bool = False
    state_token: Optional[str] = None


class NLPProcessResponse(BaseModel):
    response: str
    confirmation_pending: bool
    state_token: Optional[str] = None
    session_id: Optional[str] = None
    intent: str
    trace_id: str


class TraceRecord(BaseModel):
    trace_id: str
    user_id: str
    role: str
    raw_input: str
    intent: str
    extracted_json: str
    generated_sql: Optional[str] = None
    retry_count: int = 0
    confirmed: bool = False


class BigQueryStatement(BaseModel):
    sql: str
    params: list[dict[str, Any]] = Field(default_factory=list)
