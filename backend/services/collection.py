from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from services.database import PostgresClient
from datetime import datetime

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

class CollectionEventRequest(BaseModel):
    bin_id: str
    worker_id: str
    gps_lat: float
    gps_lng: float
    vendor_id: str
    channel: str = "MANUAL"
    raw_input: str = None
    confidence_score: float = None

class CollectionEventResponse(BaseModel):
    success: bool
    message: str
    bin_id: str
    timestamp: str

@router.post("/collection", response_model=CollectionEventResponse)
async def log_collection_event(request: CollectionEventRequest, db: PostgresClient = Depends(get_db)):
    """
    Log collection event - NO batch creation, NO QR generation
    Just records that a bin was scanned/collected
    """
    try:
        now = datetime.now()
        
        # Insert collection event (no material_type or estimated_weight at this stage)
        query = """
        INSERT INTO collection_events (
            batch_id, bin_id, worker_id, gps_lat, gps_lng, timestamp,
            vendor_id, channel, raw_input, confidence_score
        ) VALUES (NULL, $1, $2, $3, $4, $5, $6, $7, $8, $9)
        """
        
        await db.execute(
            query,
            request.bin_id,
            request.worker_id,
            request.gps_lat,
            request.gps_lng,
            now,
            request.vendor_id,
            request.channel,
            request.raw_input,
            request.confidence_score
        )
        
        return CollectionEventResponse(
            success=True,
            message=f"Collection event logged for bin {request.bin_id}",
            bin_id=request.bin_id,
            timestamp=now.isoformat()
        )
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
