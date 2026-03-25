from fastapi import APIRouter, HTTPException, Depends
from models.schemas import TraceResponse, PassportResponse, JourneyEvent, QRChainItem
from db.postgres_client import PostgresClient
from db import postgres_queries as queries

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

@router.get("/trace/{qr_id}", response_model=TraceResponse)
async def trace_qr(qr_id: str, db: PostgresClient = Depends(get_db)):
    """
    Trace complete journey for any QR code
    """
    # Get full trace
    trace_data = await queries.get_full_trace(db, qr_id)
    
    if not trace_data or not trace_data.get('qr'):
        raise HTTPException(status_code=404, detail={
            "error": "QR_NOT_FOUND",
            "message": f"QR {qr_id} not found"
        })
    
    qr = trace_data['qr']
    batch = trace_data['batch']
    root = trace_data['root']
    source = trace_data.get('source')
    vendor = trace_data.get('vendor')
    events = trace_data.get('events', [])
    qr_chain = trace_data.get('qr_chain', [])
    
    # Build journey events
    journey = []
    for event in events:
        journey.append(JourneyEvent(
            event_type=event['event_type'],
            timestamp=event['timestamp'].isoformat() if hasattr(event['timestamp'], 'isoformat') else str(event['timestamp']),
            facility=event.get('facility_name'),
            worker=event.get('worker_name'),
            input_weight_kg=event.get('input_weight_kg'),
            output_weight_kg=event.get('output_weight_kg'),
            loss_pct=event.get('loss_pct'),
            anomaly_flag=event.get('anomaly_flag', False),
            gps={"lat": event.get('gps_lat'), "lng": event.get('gps_lng')} if event.get('gps_lat') else None
        ))
    
    # Build QR chain
    chain = []
    for qr_item in qr_chain:
        chain.append(QRChainItem(
            qr_id=qr_item['qr_id'],
            zone=qr_item['zone'],
            status=qr_item['status']
        ))
    
    # Build root batch info
    root_batch_info = {
        "batch_id": root['batch_id'],
        "material_type": root.get('material_type'),
        "created_at": root['created_at'].isoformat() if hasattr(root['created_at'], 'isoformat') else str(root['created_at'])
    }
    
    if source:
        root_batch_info["source"] = {
            "source_id": source['source_id'],
            "name": source.get('name'),
            "type": source.get('type')
        }
    
    if vendor:
        root_batch_info["vendor"] = {
            "vendor_id": vendor['vendor_id'],
            "name": vendor.get('name')
        }
    
    # Current batch info
    current_batch_info = {
        "batch_id": batch['batch_id'],
        "material_type": batch.get('material_type'),
        "current_weight_kg": batch.get('current_weight_kg'),
        "status": batch.get('status')
    }
    
    passport_url = f"/passport/{batch['batch_id']}" if batch.get('passport_locked') else None
    
    return TraceResponse(
        qr_id=qr_id,
        current_zone=qr['zone'],
        qr_status=qr['status'],
        root_batch=root_batch_info,
        current_batch=current_batch_info,
        journey=journey,
        qr_chain=chain,
        carbon_saved_kg=batch.get('carbon_saved_kg'),
        passport_url=passport_url
    )

@router.get("/passport/{batch_id}", response_model=PassportResponse)
async def get_passport(batch_id: str, db: PostgresClient = Depends(get_db)):
    """
    Public Material Passport view
    """
    batch = await queries.get_batch_by_id(db, batch_id)
    if not batch:
        raise HTTPException(status_code=404, detail={
            "error": "BATCH_NOT_FOUND",
            "message": f"Batch {batch_id} not found"
        })
    
    # Get root batch
    root = await queries.get_root_batch(db, batch_id)
    if not root:
        root = batch
    
    # Get source and vendor
    source = None
    vendor = None
    if root.get('source_id'):
        source = await queries.get_source_by_id(db, root['source_id'])
        if source and source.get('vendor_id'):
            vendor = await queries.get_vendor_by_id(db, source['vendor_id'])
    
    # Get events
    events = await queries.get_batch_events(db, batch_id)
    
    # Get QR chain
    qr = await db.fetchrow("SELECT qr_id FROM qr_codes WHERE batch_id = $1 LIMIT 1", batch_id)
    qr_chain_data = []
    if qr:
        qr_chain_data = await queries.get_qr_chain(db, qr['qr_id'])
    
    # Build journey
    journey = []
    for event in events:
        journey.append(JourneyEvent(
            event_type=event['event_type'],
            timestamp=event['timestamp'].isoformat() if hasattr(event['timestamp'], 'isoformat') else str(event['timestamp']),
            facility=event.get('facility_name'),
            worker=event.get('worker_name'),
            input_weight_kg=event.get('input_weight_kg'),
            output_weight_kg=event.get('output_weight_kg'),
            loss_pct=event.get('loss_pct'),
            anomaly_flag=event.get('anomaly_flag', False)
        ))
    
    # Build QR chain
    chain = []
    for qr_item in qr_chain_data:
        chain.append(QRChainItem(
            qr_id=qr_item['qr_id'],
            zone=qr_item['zone'],
            status=qr_item['status']
        ))
    
    # Origin vendor info
    origin_vendor = {}
    if vendor:
        origin_vendor = {
            "vendor_id": vendor['vendor_id'],
            "name": vendor.get('name'),
            "type": vendor.get('type')
        }
    if source:
        origin_vendor["source"] = {
            "source_id": source['source_id'],
            "name": source.get('name')
        }
    
    # Calculate trust score (simplified)
    trust_score = 0.95 if not any(e.get('anomaly_flag') for e in events) else 0.75
    
    return PassportResponse(
        batch_id=batch_id,
        material_type=batch.get('material_type', 'Unknown'),
        origin_vendor=origin_vendor,
        journey=journey,
        qr_chain=chain,
        carbon_saved_kg=batch.get('carbon_saved_kg'),
        trust_score=trust_score,
        passport_locked=batch.get('passport_locked', False)
    )
