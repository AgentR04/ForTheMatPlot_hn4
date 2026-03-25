from pydantic import BaseModel, Field
from enum import Enum
from datetime import datetime
from typing import Optional

# Enums
class MaterialType(str, Enum):
    PET = "PET"
    HDPE = "HDPE"
    MIXED = "MIXED"
    EWASTE = "EWASTE"
    CARDBOARD = "CARDBOARD"
    OIL = "OIL"

class QRZone(str, Enum):
    COLLECTION = "COLLECTION"
    SEGREGATED = "SEGREGATED"
    RECYCLED_PRODUCT = "RECYCLED_PRODUCT"

class QRStatus(str, Enum):
    ACTIVE = "ACTIVE"
    RETIRED = "RETIRED"

class BatchStatus(str, Enum):
    INTAKE = "INTAKE"
    SEGREGATED = "SEGREGATED"
    PROCESSING = "PROCESSING"
    QC = "QC"
    DISPATCHED = "DISPATCHED"
    SOLD = "SOLD"

class EventType(str, Enum):
    INTAKE = "INTAKE"
    SEGREGATION_ENTRY = "SEGREGATION_ENTRY"
    SEGREGATION_COMPLETE = "SEGREGATION_COMPLETE"
    PROCESSING = "PROCESSING"
    QC = "QC"
    DISPATCH = "DISPATCH"
    SALE = "SALE"

class Channel(str, Enum):
    QR_SCAN = "QR_SCAN"
    WHATSAPP = "WHATSAPP"
    MANUAL = "MANUAL"
    VOICE = "VOICE"

# Requests
class CollectionRequest(BaseModel):
    source_id: str  # Dustbin QR ID (e.g., DB-001)
    worker_id: str
    facility_id: str
    material_type: MaterialType
    estimated_weight_kg: float
    gps_lat: float
    gps_lng: float
    channel: Channel = Channel.QR_SCAN

class ScanRequest(BaseModel):
    qr_id: str
    worker_id: str
    facility_id: str
    scanned_weight_kg: float
    gps_lat: float
    gps_lng: float
    event_type: EventType

class SegregationSplit(BaseModel):
    material_type: MaterialType
    weight_kg: float
    recycling_facility_id: str

class SegregationRequest(BaseModel):
    parent_qr_id: str
    worker_id: str
    facility_id: str
    splits: list[SegregationSplit]
    gps_lat: float
    gps_lng: float

class RecyclingCompleteRequest(BaseModel):
    qr_id: str
    worker_id: str
    facility_id: str
    output_weight_kg: float
    gps_lat: float
    gps_lng: float

class ProductReadyRequest(BaseModel):
    source_batch_ids: list[str]
    worker_id: str
    facility_id: str
    product_weight_kg: float
    product_type: str
    gps_lat: float
    gps_lng: float

class DispatchRequest(BaseModel):
    qr_id: str
    worker_id: str
    facility_id: str
    gps_lat: float
    gps_lng: float

class SaleRequest(BaseModel):
    qr_id: str
    worker_id: str
    facility_id: str
    partner_id: str
    gps_lat: float
    gps_lng: float

# Responses
class QRPayload(BaseModel):
    qr_id: str
    batch_id: str
    zone: QRZone
    material_type: Optional[str] = None
    source_id: Optional[str] = None  # Dustbin QR that started this journey
    facility_id: Optional[str] = None
    generated_at: str

class CollectionResponse(BaseModel):
    batch_id: str
    qr_id: str
    qr_image_base64: str
    qr_payload: QRPayload
    status: QRStatus
    created_at: str

class ScanResponse(BaseModel):
    batch_id: str
    event_type: EventType
    loss_pct: float
    anomaly_flag: bool
    anomaly_reason: Optional[str] = None
    current_status: BatchStatus
    geo_fence_passed: bool
    distance_from_facility_m: float

class SegregationChildResponse(BaseModel):
    batch_id: str
    qr_id: str
    material_type: MaterialType
    weight_kg: float
    qr_image_base64: str
    assigned_facility: str

class SegregationResponse(BaseModel):
    parent_batch_id: str
    children: list[SegregationChildResponse]

class RecyclingCompleteResponse(BaseModel):
    batch_id: str
    qr_id: str
    status: BatchStatus
    loss_pct: float
    anomaly_flag: bool
    anomaly_reason: Optional[str] = None
    parent_qr_retired: bool
    parent_qr_id: Optional[str] = None

class ProductReadyResponse(BaseModel):
    batch_id: str
    qr_id: str
    qr_image_base64: str
    product_type: str
    product_weight_kg: float
    passport_url: str

class JourneyEvent(BaseModel):
    event_type: EventType
    timestamp: str
    facility: Optional[str] = None
    worker: Optional[str] = None
    input_weight_kg: Optional[float] = None
    output_weight_kg: Optional[float] = None
    loss_pct: Optional[float] = None
    anomaly_flag: bool = False
    gps: Optional[dict] = None

class QRChainItem(BaseModel):
    qr_id: str
    zone: QRZone
    status: QRStatus

class TraceResponse(BaseModel):
    qr_id: str
    current_zone: QRZone
    qr_status: QRStatus
    root_batch: dict
    current_batch: dict
    journey: list[JourneyEvent]
    qr_chain: list[QRChainItem]
    carbon_saved_kg: Optional[float] = None
    passport_url: Optional[str] = None

class PassportResponse(BaseModel):
    batch_id: str
    material_type: str
    origin_vendor: dict
    journey: list[JourneyEvent]
    qr_chain: list[QRChainItem]
    carbon_saved_kg: Optional[float] = None
    trust_score: float
    passport_locked: bool

class ErrorResponse(BaseModel):
    error: str
    message: str
    detail: Optional[dict] = None
