from fastapi import APIRouter, HTTPException, Depends
from models.schemas import RecyclingCompleteRequest, RecyclingCompleteResponse
from db.postgres_client import PostgresClient
from db import postgres_queries as queries
from utils.weight_validator import compute_loss_pct, check_weight_anomaly
from datetime import datetime

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

@router.post("/recycling/complete", response_model=RecyclingCompleteResponse)
async def complete_recycling(request: RecyclingCompleteRequest, db: PostgresClient = Depends(get_db)):
    """
    Marks batch as recycling complete (QC passed)
    Auto-retires parent QR-A if all siblings are done
    """
    # Get QR and batch
    qr = await queries.get_qr_by_id(db, request.qr_id)
    if not qr:
        raise HTTPException(status_code=404, detail={"error": "QR_NOT_FOUND", "message": f"QR {request.qr_id} not found"})
    
    batch = await queries.get_batch_by_id(db, qr['batch_id'])
    if not batch:
        raise HTTPException(status_code=404, detail={"error": "BATCH_NOT_FOUND", "message": "Batch not found"})
    
    # Calculate loss
    input_weight = batch["current_weight_kg"]
    output_weight = request.output_weight_kg
    loss_pct = compute_loss_pct(input_weight, output_weight)
    anomaly_flag, anomaly_reason = check_weight_anomaly(loss_pct, "QC", input_weight, output_weight)
    
    now = datetime.now()
    event_id = f"E-{now.strftime('%Y%m%d%H%M%S')}-{batch['batch_id']}"
    
    async with db.transaction() as conn:
        # Create process event
        await conn.execute("""
            INSERT INTO process_events (
                event_id, batch_id, event_type, input_weight_kg, output_weight_kg,
                loss_pct, gps_lat, gps_lng, anomaly_flag, anomaly_reason,
                worker_id, facility_id, qr_id, timestamp
            ) VALUES ($1, $2, 'QC', $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
        """, event_id, batch['batch_id'], input_weight, output_weight, loss_pct,
            request.gps_lat, request.gps_lng, anomaly_flag, anomaly_reason,
            request.worker_id, request.facility_id, request.qr_id, now)
        
        # Update batch
        await conn.execute("""
            UPDATE batches 
            SET status = 'QC', current_weight_kg = $2, updated_at = $3
            WHERE batch_id = $1
        """, batch['batch_id'], output_weight, now)
        
        # Retire current QR
        await conn.execute("""
            UPDATE qr_codes 
            SET status = 'RETIRED', retired_at = $2
            WHERE qr_id = $1
        """, request.qr_id, now)
    
    # Check if parent QR should be retired
    parent_qr_retired = False
    parent_qr_id = None
    
    # Get parent batch
    lineage = await db.fetchrow("""
        SELECT parent_batch_id FROM batch_lineage 
        WHERE child_batch_id = $1 AND parent_batch_id IS NOT NULL
    """, batch['batch_id'])
    
    if lineage and lineage['parent_batch_id']:
        parent_batch_id = lineage['parent_batch_id']
        
        # Check if all siblings are recycled
        all_done = await queries.check_all_siblings_recycled(db, parent_batch_id)
        
        if all_done:
            # Retire parent QR
            parent_qr = await db.fetchrow("""
                SELECT qr_id FROM qr_codes 
                WHERE batch_id = $1 AND zone = 'COLLECTION'
            """, parent_batch_id)
            
            if parent_qr:
                await queries.retire_qr(db, parent_qr['qr_id'])
                parent_qr_retired = True
                parent_qr_id = parent_qr['qr_id']
    
    return RecyclingCompleteResponse(
        batch_id=batch['batch_id'],
        qr_id=request.qr_id,
        status="QC",
        loss_pct=loss_pct,
        anomaly_flag=anomaly_flag,
        anomaly_reason=anomaly_reason,
        parent_qr_retired=parent_qr_retired,
        parent_qr_id=parent_qr_id
    )
