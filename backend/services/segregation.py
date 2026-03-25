from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List
from services.database import PostgresClient
from datetime import datetime
from utils.qr_generator import generate_qr
import json
import uuid

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

class SegregationReceiptRequest(BaseModel):
    bin_id: str  # The bin ID from the collection QR
    employee_id: str
    gps_lat: float
    gps_lng: float

class SegregationReceiptResponse(BaseModel):
    success: bool
    message: str
    bin_id: str
    received_at: str
    collection_count: int

class ChildBatchInput(BaseModel):
    material_type: str
    weight_kg: float

class SegregationProcessRequest(BaseModel):
    parent_batch_id: str  # Parent batch ID
    employee_id: str
    gps_lat: float
    gps_lng: float
    child_batches: List[ChildBatchInput]

class ChildBatchResponse(BaseModel):
    batch_id: str
    qr_id: str
    material_type: str
    weight_kg: float
    qr_data: str  # The actual QR code data to encode
    qr_image_base64: str  # Base64 encoded QR image

class SegregationProcessResponse(BaseModel):
    success: bool
    message: str
    parent_batch_id: str
    child_batches: List[ChildBatchResponse]
    total_weight: float

@router.post("/segregation/receive", response_model=SegregationReceiptResponse)
async def acknowledge_receipt_at_segregation(request: SegregationReceiptRequest, db: PostgresClient = Depends(get_db)):
    """
    Acknowledge that garbage has been received at segregation site
    Employee scans the bin QR to mark receipt
    """
    try:
        now = datetime.now()
        
        # Check if this bin was collected (exists in collection_events)
        query = "SELECT COUNT(*) as count FROM collection_events WHERE bin_id = $1"
        result = await db.fetchrow(query, request.bin_id)
        
        if not result or result['count'] == 0:
            raise HTTPException(status_code=404, detail=f"Bin {request.bin_id} not found in collection records")
        
        # Log the segregation receipt event in batch_events
        event_query = """
        INSERT INTO batch_events (event_id, batch_id, event_type, metadata, created_at)
        VALUES (gen_random_uuid(), NULL, 'SEGREGATION_RECEIPT', $1::jsonb, $2)
        """
        metadata = {
            "action": "received_at_segregation",
            "bin_id": request.bin_id,
            "gps_lat": request.gps_lat,
            "gps_lng": request.gps_lng,
            "employee_id": request.employee_id
        }
        
        await db.execute(event_query, json.dumps(metadata), now)
        
        return SegregationReceiptResponse(
            success=True,
            message=f"Receipt acknowledged for bin {request.bin_id} at segregation site",
            bin_id=request.bin_id,
            received_at=now.isoformat(),
            collection_count=result['count']
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/segregation/process", response_model=SegregationProcessResponse)
async def process_segregation(request: SegregationProcessRequest, db: PostgresClient = Depends(get_db)):
    """
    Process segregation - split parent batch into child batches by material type
    Generate new QR codes for each child batch
    """
    try:
        now = datetime.now()
        
        # Check if this is a bin_id or batch_id
        # First check if it's a batch
        query = "SELECT * FROM batches WHERE batch_id = $1"
        parent_batch = await db.fetchrow(query, request.parent_batch_id)
        
        if not parent_batch:
            # Check if it's a bin that was collected
            bin_query = "SELECT * FROM collection_events WHERE bin_id = $1 ORDER BY timestamp DESC LIMIT 1"
            collection_event = await db.fetchrow(bin_query, request.parent_batch_id)
            
            if collection_event:
                # Create batch from bin - use simple format
                # Extract date from bin_id or use current date
                date_str = now.strftime('%Y%m%d')
                # Generate simple batch ID: B-YYYYMMDD-XXXX
                batch_id = f"B-{date_str}-{request.parent_batch_id.replace('BIN-', '').replace('-', '')[:4].upper()}"
                await db.execute("""
                    INSERT INTO batches (batch_id, parent_batch_id, material_type, vendor_id, status, created_at)
                    VALUES ($1, NULL, 'MIXED', $2, 'COLLECTED', $3)
                """, batch_id, collection_event.get('vendor_id'), now)
                
                # Use this new batch as parent
                parent_batch = await db.fetchrow(query, batch_id)
                actual_parent_batch_id = batch_id
            else:
                # Neither batch nor collected bin - create new batch
                await db.execute("""
                    INSERT INTO batches (batch_id, parent_batch_id, material_type, status, created_at)
                    VALUES ($1, NULL, 'MIXED', 'COLLECTED', $2)
                """, request.parent_batch_id, now)
                
                parent_batch = await db.fetchrow(query, request.parent_batch_id)
                actual_parent_batch_id = request.parent_batch_id
        else:
            actual_parent_batch_id = request.parent_batch_id
        
        child_batches = []
        total_weight = sum(child.weight_kg for child in request.child_batches)
        
        # Create child batches
        for idx, child in enumerate(request.child_batches):
            # Generate child batch ID with timestamp for uniqueness
            child_batch_id = f"{actual_parent_batch_id}-{child.material_type}-{now.strftime('%H%M%S')}-{idx+1}"
            
            # Generate QR ID (UUID)
            qr_id = str(uuid.uuid4())
            
            # Create child batch
            await db.execute("""
                INSERT INTO batches (batch_id, parent_batch_id, material_type, vendor_id, status, intake_weight, created_at)
                VALUES ($1, $2, $3, $4, 'SEGREGATED', $5, $6)
            """, child_batch_id, actual_parent_batch_id, child.material_type, parent_batch.get('vendor_id'), child.weight_kg, now)
            
            # Create QR registry entry
            await db.execute("""
                INSERT INTO qr_registry (qr_id, qr_type, status, batch_id, created_at)
                VALUES ($1::uuid, 'S', 'ACTIVE', $2, $3)
            """, qr_id, child_batch_id, now)
            
            # Create batch lineage
            await db.execute("""
                INSERT INTO batch_lineage (parent_batch_id, child_batch_id, split_reason, split_weight_kg, created_at)
                VALUES ($1, $2, $3, $4, $5)
            """, actual_parent_batch_id, child_batch_id, f"Segregated as {child.material_type}", child.weight_kg, now)
            
            # Create QR data (JSON format)
            qr_payload = {
                "qr_id": qr_id,
                "batch_id": child_batch_id,
                "material_type": child.material_type,
                "weight_kg": child.weight_kg,
                "parent_batch_id": actual_parent_batch_id,
                "created_at": now.isoformat()
            }
            
            # Generate QR code image
            qr_base64, _ = generate_qr(qr_payload, qr_id)
            
            child_batches.append(ChildBatchResponse(
                batch_id=child_batch_id,
                qr_id=qr_id,
                material_type=child.material_type,
                weight_kg=child.weight_kg,
                qr_data=json.dumps(qr_payload),
                qr_image_base64=qr_base64
            ))
        
        # Log segregation event
        event_query = """
        INSERT INTO batch_events (event_id, batch_id, event_type, metadata, created_at)
        VALUES (gen_random_uuid(), $1, 'SEGREGATION', $2::jsonb, $3)
        """
        metadata = {
            "action": "segregation_completed",
            "parent_batch_id": actual_parent_batch_id,
            "child_count": len(child_batches),
            "total_weight": total_weight,
            "gps_lat": request.gps_lat,
            "gps_lng": request.gps_lng,
            "employee_id": request.employee_id
        }
        await db.execute(event_query, actual_parent_batch_id, json.dumps(metadata), now)
        
        return SegregationProcessResponse(
            success=True,
            message=f"Segregation completed: {len(child_batches)} child batches created",
            parent_batch_id=actual_parent_batch_id,
            child_batches=child_batches,
            total_weight=total_weight
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
