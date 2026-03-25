from fastapi import APIRouter, HTTPException, Depends
from models.schemas import CollectionRequest, CollectionResponse, QRPayload, ErrorResponse
from db.postgres_client import PostgresClient
from db import postgres_queries as queries
from utils.qr_generator import generate_qr
from datetime import datetime
import json

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

async def next_batch_id(db):
    """Generate next batch ID"""
    date = datetime.now().strftime("%Y%m%d")
    seq = await queries.next_sequence(db, "batch", date)
    return f"B-{date}-{seq:04d}"

async def next_qr_id(db, zone: str):
    """Generate next QR ID"""
    date = datetime.now().strftime("%Y%m%d")
    seq = await queries.next_sequence(db, f"qr_{zone.lower()}", date)
    return f"QR-{zone}-{date}-{seq:04d}"

@router.post("/collection", response_model=CollectionResponse)
async def create_collection(request: CollectionRequest, db: PostgresClient = Depends(get_db)):
    """
    Opens the traceability chain - creates root batch and QR-A from Source (dustbin) QR scan
    """
    # Verify source (dustbin), worker, facility exist
    source = await queries.get_source_by_id(db, request.source_id)
    if not source:
        raise HTTPException(status_code=404, detail={"error": "SOURCE_NOT_FOUND", "message": f"Source {request.source_id} not found"})
    
    worker = await queries.get_worker_by_id(db, request.worker_id)
    if not worker:
        raise HTTPException(status_code=404, detail={"error": "WORKER_NOT_FOUND", "message": f"Worker {request.worker_id} not found"})
    
    facility = await queries.get_facility_by_id(db, request.facility_id)
    if not facility:
        raise HTTPException(status_code=404, detail={"error": "FACILITY_NOT_FOUND", "message": f"Facility {request.facility_id} not found"})
    
    # Check for duplicate collection today from this source
    today = datetime.now().date()
    duplicate = await queries.check_duplicate_collection(db, request.source_id, today)
    if duplicate:
        # Return existing QR instead of creating new one
        # Regenerate QR image
        payload = QRPayload(
            qr_id=duplicate["qr_id"],
            batch_id=duplicate["batch_id"],
            zone="COLLECTION",
            material_type=duplicate.get("material_type"),
            source_id=request.source_id,
            facility_id=request.facility_id,
            generated_at=duplicate["created_at"].isoformat() if hasattr(duplicate["created_at"], 'isoformat') else str(duplicate["created_at"])
        )
        qr_base64, _ = generate_qr(payload.dict(), duplicate["qr_id"])
        
        return CollectionResponse(
            batch_id=duplicate["batch_id"],
            qr_id=duplicate["qr_id"],
            qr_image_base64=qr_base64,
            qr_payload=payload,
            status=duplicate["qr_status"],
            created_at=duplicate["created_at"].isoformat() if hasattr(duplicate["created_at"], 'isoformat') else str(duplicate["created_at"])
        )
    
    # Generate IDs
    batch_id = await next_batch_id(db)
    qr_id = await next_qr_id(db, "COLLECTION")
    
    # Create batch, QR, and events in transaction
    now = datetime.now()
    event_id = f"E-{now.strftime('%Y%m%d%H%M%S')}-{batch_id}"
    
    async with db.transaction() as conn:
        # Create batch
        await conn.execute("""
            INSERT INTO batches (
                batch_id, material_type, status, estimated_weight_kg,
                current_weight_kg, source_id, created_at, updated_at
            ) VALUES ($1, $2, 'INTAKE', $3, $3, $4, $5, $5)
        """, batch_id, request.material_type.value, request.estimated_weight_kg, request.source_id, now)
        
        # Create QR
        await conn.execute("""
            INSERT INTO qr_codes (qr_id, batch_id, zone, status, created_at)
            VALUES ($1, $2, 'COLLECTION', 'ACTIVE', $3)
        """, qr_id, batch_id, now)
        
        # Create lineage (self-reference for root)
        await conn.execute("""
            INSERT INTO batch_lineage (parent_batch_id, child_batch_id, root_batch_id)
            VALUES (NULL, $1, $1)
        """, batch_id)
        
        # Create collection event
        await conn.execute("""
            INSERT INTO collection_events (
                batch_id, source_id, worker_id, facility_id,
                gps_lat, gps_lng, estimated_weight_kg, channel, agent_id
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        """, batch_id, request.source_id, request.worker_id, request.facility_id,
            request.gps_lat, request.gps_lng, request.estimated_weight_kg,
            request.channel.value, getattr(request, 'agent_id', None))
        
        # Create process event
        await conn.execute("""
            INSERT INTO process_events (
                event_id, batch_id, event_type, input_weight_kg, output_weight_kg,
                loss_pct, gps_lat, gps_lng, geo_fence_passed, distance_from_facility_m,
                anomaly_flag, worker_id, facility_id, qr_id, channel, timestamp
            ) VALUES ($1, $2, 'INTAKE', $3, $3, 0.0, $4, $5, TRUE, 0.0, FALSE, $6, $7, $8, $9, $10)
        """, event_id, batch_id, request.estimated_weight_kg, request.gps_lat, request.gps_lng,
            request.worker_id, request.facility_id, qr_id, request.channel.value, now)
    
    # Generate QR code
    payload = QRPayload(
        qr_id=qr_id,
        batch_id=batch_id,
        zone="COLLECTION",
        material_type=request.material_type.value,
        source_id=request.source_id,
        facility_id=request.facility_id,
        generated_at=now.isoformat()
    )
    
    qr_base64, _ = generate_qr(payload.dict(), qr_id)
    
    return CollectionResponse(
        batch_id=batch_id,
        qr_id=qr_id,
        qr_image_base64=qr_base64,
        qr_payload=payload,
        status="ACTIVE",
        created_at=now.isoformat()
    )

@router.get("/collection/{batch_id}/qr")
async def get_collection_qr(batch_id: str, db: PostgresClient = Depends(get_db)):
    """Get QR code for a collection batch"""
    batch = await queries.get_batch_by_id(db, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail={"error": "BATCH_NOT_FOUND", "message": f"Batch {batch_id} not found"})
    
    # Get QR
    qr = await db.fetchrow("SELECT * FROM qr_codes WHERE batch_id = $1 AND zone = 'COLLECTION'", batch_id)
    if not qr:
        raise HTTPException(status_code=404, detail={"error": "QR_NOT_FOUND", "message": "QR not found for this batch"})
    
    # Get source info
    source = None
    if batch.get('source_id'):
        source = await queries.get_source_by_id(db, batch['source_id'])
    
    payload = QRPayload(
        qr_id=qr["qr_id"],
        batch_id=batch_id,
        zone=qr["zone"],
        material_type=batch.get("material_type"),
        source_id=source["source_id"] if source else None,
        facility_id=None,
        generated_at=batch["created_at"].isoformat() if hasattr(batch["created_at"], 'isoformat') else str(batch["created_at"])
    )
    
    qr_base64, _ = generate_qr(payload.dict(), qr["qr_id"])
    
    return {
        "qr_id": qr["qr_id"],
        "qr_image_base64": qr_base64,
        "qr_payload": payload.dict()
    }
