from fastapi import APIRouter, HTTPException, Depends
from models.schemas import DispatchRequest, SaleRequest
from db.postgres_client import PostgresClient
from db import postgres_queries as queries
from datetime import datetime

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

@router.post("/dispatch")
async def dispatch_product(request: DispatchRequest, db: PostgresClient = Depends(get_db)):
    """
    Marks product as dispatched
    """
    qr = await queries.get_qr_by_id(db, request.qr_id)
    if not qr:
        raise HTTPException(status_code=404, detail={"error": "QR_NOT_FOUND", "message": f"QR {request.qr_id} not found"})
    
    batch = await queries.get_batch_by_id(db, qr['batch_id'])
    if not batch:
        raise HTTPException(status_code=404, detail={"error": "BATCH_NOT_FOUND", "message": "Batch not found"})
    
    now = datetime.now()
    event_id = f"E-{now.strftime('%Y%m%d%H%M%S')}-{batch['batch_id']}"
    
    async with db.transaction() as conn:
        await conn.execute("""
            INSERT INTO process_events (
                event_id, batch_id, event_type, gps_lat, gps_lng,
                worker_id, facility_id, qr_id, timestamp
            ) VALUES ($1, $2, 'DISPATCH', $3, $4, $5, $6, $7, $8)
        """, event_id, batch['batch_id'], request.gps_lat, request.gps_lng,
            request.worker_id, request.facility_id, request.qr_id, now)
        
        await conn.execute("""
            UPDATE batches SET status = 'DISPATCHED', updated_at = $2
            WHERE batch_id = $1
        """, batch['batch_id'], now)
    
    return {
        "batch_id": batch['batch_id'],
        "status": "DISPATCHED",
        "timestamp": now.isoformat()
    }

@router.post("/sale")
async def record_sale(request: SaleRequest, db: PostgresClient = Depends(get_db)):
    """
    Records sale and locks passport
    """
    qr = await queries.get_qr_by_id(db, request.qr_id)
    if not qr:
        raise HTTPException(status_code=404, detail={"error": "QR_NOT_FOUND", "message": f"QR {request.qr_id} not found"})
    
    batch = await queries.get_batch_by_id(db, qr['batch_id'])
    if not batch:
        raise HTTPException(status_code=404, detail={"error": "BATCH_NOT_FOUND", "message": "Batch not found"})
    
    # Calculate carbon savings (simplified)
    carbon_saved_kg = batch['current_weight_kg'] * 2.1  # Rough estimate
    
    now = datetime.now()
    event_id = f"E-{now.strftime('%Y%m%d%H%M%S')}-{batch['batch_id']}"
    
    async with db.transaction() as conn:
        await conn.execute("""
            INSERT INTO process_events (
                event_id, batch_id, event_type, gps_lat, gps_lng,
                worker_id, facility_id, qr_id, timestamp
            ) VALUES ($1, $2, 'SALE', $3, $4, $5, $6, $7, $8)
        """, event_id, batch['batch_id'], request.gps_lat, request.gps_lng,
            request.worker_id, request.facility_id, request.qr_id, now)
        
        await conn.execute("""
            UPDATE batches 
            SET status = 'SOLD', passport_locked = TRUE, 
                carbon_saved_kg = $2, updated_at = $3
            WHERE batch_id = $1
        """, batch['batch_id'], carbon_saved_kg, now)
        
        await conn.execute("""
            UPDATE qr_codes SET status = 'RETIRED', retired_at = $2
            WHERE qr_id = $1
        """, request.qr_id, now)
    
    return {
        "batch_id": batch['batch_id'],
        "qr_id": request.qr_id,
        "status": "SOLD",
        "passport_locked": True,
        "carbon_saved_kg": carbon_saved_kg,
        "passport_url": f"/passport/{batch['batch_id']}",
        "timestamp": now.isoformat()
    }
