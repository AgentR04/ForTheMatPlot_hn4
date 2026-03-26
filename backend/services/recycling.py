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

class RecyclingReceiptRequest(BaseModel):
    batch_id: str  # Child batch ID from segregation
    employee_id: str
    gps_lat: float
    gps_lng: float

class RecyclingReceiptResponse(BaseModel):
    success: bool
    message: str
    batch_id: str
    received_at: str

class RecycledProductInput(BaseModel):
    product_name: str
    product_type: str
    weight_kg: float

class RecyclingProcessRequest(BaseModel):
    parent_batch_id: str  # Child batch from segregation
    employee_id: str
    gps_lat: float
    gps_lng: float
    recycled_products: List[RecycledProductInput]

class RecycledProductResponse(BaseModel):
    batch_id: str
    qr_id: str
    product_name: str
    product_type: str
    weight_kg: float
    qr_data: str
    qr_image_base64: str

class RecyclingProcessResponse(BaseModel):
    success: bool
    message: str
    parent_batch_id: str
    recycled_products: List[RecycledProductResponse]
    total_weight: float

@router.post("/recycling/receive", response_model=RecyclingReceiptResponse)
async def acknowledge_receipt_at_recycling(request: RecyclingReceiptRequest, db: PostgresClient = Depends(get_db)):
    """
    Acknowledge that child batch has been received at recycling site
    Employee scans the child batch QR to mark receipt
    """
    try:
        now = datetime.now()
        
        # Check if this batch exists
        query = "SELECT * FROM batches WHERE batch_id = $1"
        batch = await db.fetchrow(query, request.batch_id)
        
        if not batch:
            raise HTTPException(status_code=404, detail=f"Batch {request.batch_id} not found")
        
        # Get the QR for this batch
        qr_query = "SELECT qr_id FROM qr_registry WHERE batch_id = $1"
        qr = await db.fetchrow(qr_query, request.batch_id)
        
        if qr:
            # Try to update qr_registry with receipt info
            # Handle case where columns might not exist yet
            try:
                update_query = """
                UPDATE qr_registry 
                SET received_at_recycling = $1, received_by_employee_id_recycling = $2
                WHERE qr_id = $3
                """
                await db.execute(update_query, now, request.employee_id, qr['qr_id'])
            except Exception as e:
                # If columns don't exist, just log it and continue
                print(f"Warning: Could not update qr_registry: {e}")
                # We'll still log the event below
        
        # Log the receipt event in batch_events
        event_query = """
        INSERT INTO batch_events (event_id, batch_id, event_type, metadata, created_at)
        VALUES (gen_random_uuid(), $1, 'RECYCLING_RECEIPT', $2::jsonb, $3)
        """
        metadata = {
            "action": "received_at_recycling",
            "batch_id": request.batch_id,
            "gps_lat": request.gps_lat,
            "gps_lng": request.gps_lng,
            "employee_id": request.employee_id
        }
        
        await db.execute(event_query, request.batch_id, json.dumps(metadata), now)
        
        return RecyclingReceiptResponse(
            success=True,
            message=f"Receipt acknowledged for batch {request.batch_id} at recycling site",
            batch_id=request.batch_id,
            received_at=now.isoformat()
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.post("/recycling/process", response_model=RecyclingProcessResponse)
async def process_recycling(request: RecyclingProcessRequest, db: PostgresClient = Depends(get_db)):
    """
    Process recycling - create recycled product batches from child batch
    Generate new QR codes for each recycled product
    """
    try:
        now = datetime.now()
        
        # Check if parent batch exists
        query = "SELECT * FROM batches WHERE batch_id = $1"
        parent_batch = await db.fetchrow(query, request.parent_batch_id)
        
        if not parent_batch:
            # Batch not found - check if it exists with similar name
            similar_query = "SELECT batch_id FROM batches WHERE batch_id LIKE $1 LIMIT 5"
            similar_batches = await db.fetch(similar_query, f"%{request.parent_batch_id[:20]}%")
            
            error_detail = f"Batch {request.parent_batch_id} not found."
            if similar_batches:
                similar_ids = [b['batch_id'] for b in similar_batches]
                error_detail += f" Similar batches found: {', '.join(similar_ids)}"
            else:
                error_detail += " No similar batches found in database."
            
            raise HTTPException(status_code=404, detail=error_detail)
        
        recycled_products = []
        total_weight = sum(product.weight_kg for product in request.recycled_products)
        
        # Create recycled product batches
        for idx, product in enumerate(request.recycled_products):
            # Generate recycled product batch ID with timestamp
            product_batch_id = f"{request.parent_batch_id}-RECYCLED-{now.strftime('%H%M%S')}-{idx+1}"
            
            # Generate QR ID (UUID)
            qr_id = str(uuid.uuid4())
            
            # Create recycled product batch
            await db.execute("""
                INSERT INTO batches (batch_id, parent_batch_id, material_type, vendor_id, status, intake_weight, created_at)
                VALUES ($1, $2, $3, $4, 'RECYCLED', $5, $6)
            """, product_batch_id, request.parent_batch_id, product.product_type, parent_batch.get('vendor_id'), product.weight_kg, now)
            
            # Create QR registry entry
            await db.execute("""
                INSERT INTO qr_registry (qr_id, qr_type, status, batch_id, created_at)
                VALUES ($1::uuid, 'R', 'ACTIVE', $2, $3)
            """, qr_id, product_batch_id, now)
            
            # Create batch lineage
            await db.execute("""
                INSERT INTO batch_lineage (parent_batch_id, child_batch_id, split_reason, split_weight_kg, created_at)
                VALUES ($1, $2, $3, $4, $5)
            """, request.parent_batch_id, product_batch_id, f"Recycled into {product.product_name}", product.weight_kg, now)
            
            # Create QR data (JSON format)
            qr_payload = {
                "qr_id": qr_id,
                "batch_id": product_batch_id,
                "product_name": product.product_name,
                "product_type": product.product_type,
                "weight_kg": product.weight_kg,
                "parent_batch_id": request.parent_batch_id,
                "created_at": now.isoformat()
            }
            
            # Generate QR code image
            qr_base64, _ = generate_qr(qr_payload, qr_id)
            
            recycled_products.append(RecycledProductResponse(
                batch_id=product_batch_id,
                qr_id=qr_id,
                product_name=product.product_name,
                product_type=product.product_type,
                weight_kg=product.weight_kg,
                qr_data=json.dumps(qr_payload),
                qr_image_base64=qr_base64
            ))
        
        # Log recycling event
        event_query = """
        INSERT INTO batch_events (event_id, batch_id, event_type, metadata, created_at)
        VALUES (gen_random_uuid(), $1, 'RECYCLING', $2::jsonb, $3)
        """
        metadata = {
            "action": "recycling_completed",
            "parent_batch_id": request.parent_batch_id,
            "product_count": len(recycled_products),
            "total_weight": total_weight,
            "gps_lat": request.gps_lat,
            "gps_lng": request.gps_lng,
            "employee_id": request.employee_id
        }
        await db.execute(event_query, request.parent_batch_id, json.dumps(metadata), now)
        
        return RecyclingProcessResponse(
            success=True,
            message=f"Recycling completed: {len(recycled_products)} recycled products created",
            parent_batch_id=request.parent_batch_id,
            recycled_products=recycled_products,
            total_weight=total_weight
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
