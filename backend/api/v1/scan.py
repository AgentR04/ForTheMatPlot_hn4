from fastapi import APIRouter, HTTPException, Depends
from models.schemas import ScanRequest, ScanResponse
from db.postgres_client import PostgresClient
from db import postgres_queries as queries
from utils.geo_validator import check_geo_fence
from utils.weight_validator import compute_loss_pct, check_weight_anomaly
from datetime import datetime

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

@router.post("/scan", response_model=ScanResponse)
async def universal_scan(request: ScanRequest, db: PostgresClient = Depends(get_db)):
    """
    Universal scan handler - detects zone and routes logic
    CRITICAL: Source QRs (dustbin QRs) are ONLY valid at collection endpoint
    """
    # Check if this is a Source QR (dustbin) - reject if so
    source_check = await queries.get_source_by_id(db, request.qr_id)
    if source_check:
        raise HTTPException(status_code=400, detail={
            "error": "INVALID_QR_TYPE",
            "message": "Source QRs (dustbin QRs) can only be used at the collection endpoint. This QR has already been used to create a batch.",
            "detail": {"source_id": request.qr_id}
        })
    
    # Get QR and batch
    qr = await queries.get_qr_by_id(db, request.qr_id)
    if not qr:
        raise HTTPException(status_code=404, detail={"error": "QR_NOT_FOUND", "message": f"QR {request.qr_id} not found"})
    
    if qr["status"] == "RETIRED":
        raise HTTPException(status_code=410, detail={
            "error": "QR_RETIRED",
            "message": "This QR has been retired - the batch has completed its lifecycle",
            "detail": {"qr_id": request.qr_id, "retired_at": qr.get("retired_at")}
        })
    
    # Get batch
    batch = await queries.get_batch_by_id(db, qr['batch_id'])
    if not batch:
        raise HTTPException(status_code=404, detail={"error": "BATCH_NOT_FOUND", "message": "Batch not found for this QR"})
    
    # Check if batch is locked
    if batch.get("passport_locked", False):
        raise HTTPException(status_code=423, detail={
            "error": "BATCH_LOCKED",
            "message": "This batch is locked - passport has been finalized",
            "detail": {"batch_id": batch["batch_id"]}
        })
    
    # Verify worker and facility
    worker = await queries.get_worker_by_id(db, request.worker_id)
    if not worker:
        raise HTTPException(status_code=404, detail={"error": "WORKER_NOT_FOUND", "message": f"Worker {request.worker_id} not found"})
    
    facility = await queries.get_facility_by_id(db, request.facility_id)
    if not facility:
        raise HTTPException(status_code=404, detail={"error": "FACILITY_NOT_FOUND", "message": f"Facility {request.facility_id} not found"})
    
    # Geo-fence check
    geo_fence_passed, distance = check_geo_fence(
        request.gps_lat,
        request.gps_lng,
        facility["gps_lat"],
        facility["gps_lng"],
        facility["geo_fence_radius_m"]
    )
    
    # Weight validation
    input_weight = batch["current_weight_kg"]
    output_weight = request.scanned_weight_kg
    loss_pct = compute_loss_pct(input_weight, output_weight)
    anomaly_flag, anomaly_reason = check_weight_anomaly(loss_pct, request.event_type.value, input_weight, output_weight)
    
    # Geo-fence violation is also an anomaly (except at collection)
    if not geo_fence_passed and request.event_type.value != "INTAKE":
        anomaly_flag = True
        if anomaly_reason:
            anomaly_reason += f" | Outside geo-fence by {distance:.1f}m"
        else:
            anomaly_reason = f"Outside geo-fence by {distance:.1f}m"
    
    # Create ProcessEvent and update batch
    now = datetime.now()
    event_id = f"E-{now.strftime('%Y%m%d%H%M%S')}-{batch['batch_id']}"
    
    async with db.transaction() as conn:
        # Create process event
        await conn.execute("""
            INSERT INTO process_events (
                event_id, batch_id, event_type, input_weight_kg, output_weight_kg,
                loss_pct, gps_lat, gps_lng, geo_fence_passed, distance_from_facility_m,
                anomaly_flag, anomaly_reason, worker_id, facility_id, qr_id, timestamp
            ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
        """, event_id, batch['batch_id'], request.event_type.value, input_weight, output_weight,
            loss_pct, request.gps_lat, request.gps_lng, geo_fence_passed, distance,
            anomaly_flag, anomaly_reason, request.worker_id, request.facility_id, request.qr_id, now)
        
        # Update batch weight
        await conn.execute("""
            UPDATE batches 
            SET current_weight_kg = $2, updated_at = $3
            WHERE batch_id = $1
        """, batch['batch_id'], output_weight, now)
    
    return ScanResponse(
        batch_id=batch["batch_id"],
        event_type=request.event_type,
        loss_pct=loss_pct,
        anomaly_flag=anomaly_flag,
        anomaly_reason=anomaly_reason,
        current_status=batch["status"],
        geo_fence_passed=geo_fence_passed,
        distance_from_facility_m=distance
    )
