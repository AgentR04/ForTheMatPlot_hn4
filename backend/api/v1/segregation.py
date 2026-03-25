from fastapi import APIRouter, HTTPException, Depends
from models.schemas import SegregationRequest, SegregationResponse, SegregationChildResponse, QRPayload
from db.postgres_client import PostgresClient
from db import postgres_queries as queries
from utils.qr_generator import generate_qr
from datetime import datetime

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

async def next_batch_id(db):
    date = datetime.now().strftime("%Y%m%d")
    seq = await queries.next_sequence(db, "batch", date)
    return f"B-{date}-{seq:04d}"

async def next_qr_id(db, zone: str):
    date = datetime.now().strftime("%Y%m%d")
    seq = await queries.next_sequence(db, f"qr_{zone.lower()}", date)
    return f"QR-{zone}-{date}-{seq:04d}"

@router.post("/segregate", response_model=SegregationResponse)
async def segregate_batch(request: SegregationRequest, db: PostgresClient = Depends(get_db)):
    """
    Splits QR-A batch into N child batches, generates one new QR per material type
    """
    # Validate parent QR
    qr = await queries.get_qr_by_id(db, request.parent_qr_id)
    if not qr:
        raise HTTPException(status_code=404, detail={"error": "QR_NOT_FOUND", "message": f"QR {request.parent_qr_id} not found"})
    
    if qr["status"] == "RETIRED":
        raise HTTPException(status_code=410, detail={"error": "QR_RETIRED", "message": "This QR has been retired"})
    
    # Get parent batch
    parent_batch = await queries.get_batch_by_id(db, qr['batch_id'])
    if not parent_batch:
        raise HTTPException(status_code=404, detail={"error": "BATCH_NOT_FOUND", "message": "Parent batch not found"})
    
    # Validate total weight
    total_split_weight = sum(split.weight_kg for split in request.splits)
    if total_split_weight > parent_batch["current_weight_kg"] * 1.05:
        raise HTTPException(status_code=400, detail={
            "error": "WEIGHT_EXCEEDED",
            "message": f"Total split weight ({total_split_weight}kg) exceeds parent weight ({parent_batch['current_weight_kg']}kg)"
        })
    
    # Get root batch for lineage
    root_batch = await queries.get_root_batch(db, parent_batch['batch_id'])
    if not root_batch:
        root_batch = parent_batch
    
    # Create child batches
    children = []
    now = datetime.now()
    
    async with db.transaction() as conn:
        for split in request.splits:
            child_batch_id = await next_batch_id(db)
            child_qr_id = await next_qr_id(db, "SEGREGATED")
            
            # Create child batch
            await conn.execute("""
                INSERT INTO batches (
                    batch_id, material_type, status, estimated_weight_kg,
                    current_weight_kg, source_id, created_at, updated_at
                ) VALUES ($1, $2, 'SEGREGATED', $3, $3, $4, $5, $5)
            """, child_batch_id, split.material_type.value, split.weight_kg, parent_batch['source_id'], now)
            
            # Create child QR
            await conn.execute("""
                INSERT INTO qr_codes (qr_id, batch_id, zone, status, created_at)
                VALUES ($1, $2, 'SEGREGATED', 'ACTIVE', $3)
            """, child_qr_id, child_batch_id, now)
            
            # Create lineage
            await conn.execute("""
                INSERT INTO batch_lineage (parent_batch_id, child_batch_id, root_batch_id)
                VALUES ($1, $2, $3)
            """, parent_batch['batch_id'], child_batch_id, root_batch['batch_id'])
            
            # Create QR transition
            await conn.execute("""
                INSERT INTO qr_transitions (from_qr_id, to_qr_id)
                VALUES ($1, $2)
            """, request.parent_qr_id, child_qr_id)
            
            # Generate QR image
            payload = QRPayload(
                qr_id=child_qr_id,
                batch_id=child_batch_id,
                zone="SEGREGATED",
                material_type=split.material_type.value,
                source_id=parent_batch.get('source_id'),
                facility_id=split.recycling_facility_id,
                generated_at=now.isoformat()
            )
            qr_base64, _ = generate_qr(payload.dict(), child_qr_id)
            
            children.append(SegregationChildResponse(
                batch_id=child_batch_id,
                qr_id=child_qr_id,
                material_type=split.material_type,
                weight_kg=split.weight_kg,
                qr_image_base64=qr_base64,
                assigned_facility=split.recycling_facility_id
            ))
        
        # Update parent batch status
        await conn.execute("""
            UPDATE batches SET status = 'SEGREGATED', updated_at = $2
            WHERE batch_id = $1
        """, parent_batch['batch_id'], now)
    
    return SegregationResponse(
        parent_batch_id=parent_batch['batch_id'],
        children=children
    )
