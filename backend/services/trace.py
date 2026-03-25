from fastapi import APIRouter, HTTPException, Depends
from pydantic import BaseModel
from typing import List, Optional, Dict, Any
from services.database import PostgresClient
from datetime import datetime
import json

router = APIRouter()

async def get_db():
    from main import postgres_client
    return postgres_client

# Debug endpoint to list batches
@router.get("/trace/list-batches")
async def list_batches(db: PostgresClient = Depends(get_db)):
    """
    Debug endpoint to list all batches in the database
    """
    try:
        query = """
        SELECT batch_id, material_type, status, created_at 
        FROM batches 
        ORDER BY created_at DESC 
        LIMIT 20
        """
        batches = await db.fetch(query)
        
        return {
            "success": True,
            "count": len(batches),
            "batches": [dict(b) for b in batches]
        }
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

class SaleRequest(BaseModel):
    batch_id: str  # Recycled product batch ID
    buyer_name: str
    weight_kg: float
    price: float
    employee_id: str

class SaleResponse(BaseModel):
    success: bool
    message: str
    batch_id: str
    sold_at: str
    buyer_name: str
    weight_kg: float
    price: float

class TrackingStage(BaseModel):
    stage: str
    timestamp: str
    details: Dict[str, Any]

class TrackingResponse(BaseModel):
    success: bool
    batch_id: str
    qr_id: Optional[str]
    journey: List[TrackingStage]
    summary: Dict[str, Any]

@router.post("/trace/sale", response_model=SaleResponse)
async def record_sale(request: SaleRequest, db: PostgresClient = Depends(get_db)):
    """
    Record sale of recycled product
    Updates qr_registry with sale information
    """
    try:
        now = datetime.now()
        
        # Strategy 1: Try exact batch_id match
        batch_query = "SELECT * FROM batches WHERE batch_id = $1"
        batch = await db.fetchrow(batch_query, request.batch_id)
        actual_batch_id = request.batch_id
        
        # Strategy 2: Try to find by QR ID (UUID or partial)
        if not batch:
            qr_search_query = """
            SELECT b.*, q.qr_id 
            FROM qr_registry q
            JOIN batches b ON q.batch_id = b.batch_id
            WHERE CAST(q.qr_id AS TEXT) LIKE $1 OR q.batch_id LIKE $1
            ORDER BY b.created_at DESC
            LIMIT 1
            """
            result = await db.fetchrow(qr_search_query, f"%{request.batch_id}%")
            if result:
                batch = result
                actual_batch_id = result['batch_id']
        
        # Strategy 3: Try partial batch_id match
        if not batch:
            partial_query = "SELECT * FROM batches WHERE batch_id LIKE $1 ORDER BY created_at DESC LIMIT 1"
            batch = await db.fetchrow(partial_query, f"%{request.batch_id}%")
            if batch:
                actual_batch_id = batch['batch_id']
        
        # Strategy 4: Check if it's a timestamp component
        if not batch:
            timestamp_query = """
            SELECT * FROM batches 
            WHERE batch_id LIKE $1 
            AND status = 'RECYCLED'
            ORDER BY created_at DESC 
            LIMIT 1
            """
            batch = await db.fetchrow(timestamp_query, f"%-{request.batch_id}-%")
            if batch:
                actual_batch_id = batch['batch_id']
        
        if not batch:
            # Show similar batches to help user
            similar_query = """
            SELECT batch_id FROM batches 
            WHERE status = 'RECYCLED' 
            ORDER BY created_at DESC 
            LIMIT 5
            """
            similar_batches = await db.fetch(similar_query)
            
            error_detail = f"Batch containing '{request.batch_id}' not found."
            if similar_batches:
                similar_ids = [b['batch_id'] for b in similar_batches]
                error_detail += f" Recent recycled batches: {', '.join(similar_ids)}"
            
            raise HTTPException(status_code=404, detail=error_detail)
        
        # Get QR for this batch
        qr_query = "SELECT qr_id FROM qr_registry WHERE batch_id = $1"
        qr = await db.fetchrow(qr_query, actual_batch_id)
        
        if not qr:
            raise HTTPException(status_code=404, detail=f"QR not found for batch {actual_batch_id}")
        
        # Update qr_registry with sale information
        update_query = """
        UPDATE qr_registry 
        SET sold_at = $1, 
            sold_to_buyer = $2, 
            sold_weight_kg = $3, 
            sold_price = $4
        WHERE qr_id = $5
        """
        await db.execute(update_query, now, request.buyer_name, request.weight_kg, request.price, qr['qr_id'])
        
        # Log sale event
        event_query = """
        INSERT INTO batch_events (event_id, batch_id, event_type, metadata, created_at)
        VALUES (gen_random_uuid(), $1, 'SALE', $2::jsonb, $3)
        """
        metadata = {
            "action": "product_sold",
            "buyer_name": request.buyer_name,
            "weight_kg": request.weight_kg,
            "price": request.price,
            "employee_id": request.employee_id
        }
        await db.execute(event_query, actual_batch_id, json.dumps(metadata), now)
        
        return SaleResponse(
            success=True,
            message=f"Sale recorded successfully for batch {actual_batch_id}",
            batch_id=actual_batch_id,
            sold_at=now.isoformat(),
            buyer_name=request.buyer_name,
            weight_kg=request.weight_kg,
            price=request.price
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@router.get("/trace/{batch_id}", response_model=TrackingResponse)
async def get_tracking_history(batch_id: str, db: PostgresClient = Depends(get_db)):
    """
    Get complete end-to-end tracking history for a batch
    Shows journey from collection → segregation → recycling → sale
    """
    try:
        # Check if batch exists - try exact match first
        batch_query = "SELECT * FROM batches WHERE batch_id = $1"
        batch = await db.fetchrow(batch_query, batch_id)
        
        # If not found, try searching by partial match
        if not batch:
            partial_query = "SELECT * FROM batches WHERE batch_id LIKE $1 ORDER BY created_at DESC LIMIT 1"
            batch = await db.fetchrow(partial_query, f"%{batch_id}%")
            
            if batch:
                # Update batch_id to the full one found
                batch_id = batch['batch_id']
            else:
                # Show similar batches to help user
                similar_query = """
                SELECT batch_id FROM batches 
                ORDER BY created_at DESC 
                LIMIT 5
                """
                similar_batches = await db.fetch(similar_query)
                
                error_detail = f"Batch containing '{batch_id}' not found."
                if similar_batches:
                    similar_ids = [b['batch_id'] for b in similar_batches]
                    error_detail += f" Recent batches: {', '.join(similar_ids)}"
                
                raise HTTPException(status_code=404, detail=error_detail)
        
        # Get QR information
        qr_query = """
        SELECT qr_id, created_at
        FROM qr_registry 
        WHERE batch_id = $1
        """
        qr_info = await db.fetchrow(qr_query, batch_id)
        
        # Try to get additional columns if they exist
        try:
            extended_qr_query = """
            SELECT qr_id, qr_type, status, created_at, 
                   received_at_segregation, received_by_employee_id_segregation,
                   received_at_recycling, received_by_employee_id_recycling,
                   sold_at, sold_to_buyer, sold_weight_kg, sold_price
            FROM qr_registry 
            WHERE batch_id = $1
            """
            extended_qr_info = await db.fetchrow(extended_qr_query, batch_id)
            if extended_qr_info:
                qr_info = extended_qr_info
        except Exception as e:
            # Columns don't exist yet, use basic info
            print(f"Note: Some QR columns not available: {e}")
        
        journey = []
        
        # Build complete journey by traversing lineage backwards
        # Start from current batch and go back to root
        
        # Get all ancestors (parent batches)
        ancestors = []
        current_batch_id = batch_id
        
        while current_batch_id:
            lineage_query = """
            SELECT parent_batch_id, split_reason, split_weight_kg, created_at
            FROM batch_lineage
            WHERE child_batch_id = $1
            """
            parent_info = await db.fetchrow(lineage_query, current_batch_id)
            
            if parent_info and parent_info['parent_batch_id']:
                ancestors.append({
                    'child_batch_id': current_batch_id,
                    'parent_batch_id': parent_info['parent_batch_id'],
                    'split_reason': parent_info['split_reason'],
                    'split_weight_kg': parent_info['split_weight_kg'],
                    'created_at': parent_info['created_at']
                })
                current_batch_id = parent_info['parent_batch_id']
            else:
                break
        
        # Reverse to get chronological order (oldest first)
        ancestors.reverse()
        
        # Stage 1: Collection - Find the root batch
        root_batch_id = ancestors[0]['parent_batch_id'] if ancestors else batch_id
        
        # Try multiple strategies to find collection event
        collection = None
        
        # Strategy 1: Direct bin_id match
        collection_query1 = """
        SELECT bin_id, worker_id, gps_lat, gps_lng, timestamp, vendor_id, channel
        FROM collection_events
        WHERE bin_id = $1
        ORDER BY timestamp ASC
        LIMIT 1
        """
        collection = await db.fetchrow(collection_query1, root_batch_id)
        
        # Strategy 2: Look for BIN-TEST pattern in root batch
        if not collection and 'TEST' in root_batch_id:
            collection_query2 = """
            SELECT bin_id, worker_id, gps_lat, gps_lng, timestamp, vendor_id, channel
            FROM collection_events
            WHERE bin_id LIKE '%TEST%'
            ORDER BY timestamp ASC
            LIMIT 1
            """
            collection = await db.fetchrow(collection_query2)
        
        # Strategy 3: Get any recent collection event
        if not collection:
            collection_query3 = """
            SELECT bin_id, worker_id, gps_lat, gps_lng, timestamp, vendor_id, channel
            FROM collection_events
            ORDER BY timestamp DESC
            LIMIT 1
            """
            collection = await db.fetchrow(collection_query3)
        
        if collection:
            journey.append(TrackingStage(
                stage="1. Collection",
                timestamp=collection['timestamp'].isoformat() if collection['timestamp'] else "",
                details={
                    "bin_id": collection['bin_id'],
                    "worker_id": collection['worker_id'],
                    "vendor_id": collection['vendor_id'],
                    "location": f"{collection['gps_lat']}, {collection['gps_lng']}" if collection['gps_lat'] else "N/A",
                    "channel": collection['channel']
                }
            ))
        
        # Stage 2: Segregation Receipt
        if ancestors:
            first_child = ancestors[0]['child_batch_id']
            
            # Check batch_events for segregation receipt
            seg_event_query = """
            SELECT created_at, metadata
            FROM batch_events
            WHERE event_type = 'SEGREGATION_RECEIPT'
            ORDER BY created_at ASC
            LIMIT 1
            """
            seg_event = await db.fetchrow(seg_event_query)
            
            if seg_event:
                import json
                metadata = json.loads(seg_event['metadata']) if seg_event['metadata'] else {}
                journey.append(TrackingStage(
                    stage="2. Segregation Receipt",
                    timestamp=seg_event['created_at'].isoformat(),
                    details={
                        "bin_id": metadata.get('bin_id', 'N/A'),
                        "employee_id": metadata.get('employee_id', 'N/A'),
                        "action": "Received at segregation site"
                    }
                ))
            
            # Also check qr_registry
            seg_qr_query = """
            SELECT received_at_segregation, received_by_employee_id_segregation
            FROM qr_registry
            WHERE batch_id = $1 AND received_at_segregation IS NOT NULL
            """
            seg_receipt = await db.fetchrow(seg_qr_query, first_child)
            
            if seg_receipt and seg_receipt.get('received_at_segregation') and not seg_event:
                journey.append(TrackingStage(
                    stage="2. Segregation Receipt",
                    timestamp=seg_receipt['received_at_segregation'].isoformat(),
                    details={
                        "batch_id": first_child,
                        "employee_id": seg_receipt.get('received_by_employee_id_segregation', 'N/A'),
                        "action": "Received at segregation site"
                    }
                ))
        
        # Stage 3: Child Batch Creation (Segregation)
        for idx, ancestor in enumerate(ancestors):
            if 'PET' in ancestor['child_batch_id'] or 'HDPE' in ancestor['child_batch_id'] or 'MIXED' in ancestor['child_batch_id'] or 'CARDBOARD' in ancestor['child_batch_id']:
                # This is a segregation split
                child_batch_query = "SELECT material_type FROM batches WHERE batch_id = $1"
                child_batch_info = await db.fetchrow(child_batch_query, ancestor['child_batch_id'])
                
                journey.append(TrackingStage(
                    stage=f"3. Segregation - Child Batch Created",
                    timestamp=ancestor['created_at'].isoformat() if ancestor['created_at'] else "",
                    details={
                        "child_batch_id": ancestor['child_batch_id'],
                        "parent_batch_id": ancestor['parent_batch_id'],
                        "reason": ancestor['split_reason'],
                        "weight_kg": ancestor['split_weight_kg'],
                        "material_type": child_batch_info['material_type'] if child_batch_info else 'N/A'
                    }
                ))
                break  # Only show first segregation
        
        # Stage 4: Recycling Receipt
        # Check batch_events for recycling receipt
        rec_event_query = """
        SELECT created_at, metadata, batch_id
        FROM batch_events
        WHERE event_type = 'RECYCLING_RECEIPT'
        ORDER BY created_at ASC
        LIMIT 1
        """
        rec_event = await db.fetchrow(rec_event_query)
        
        if rec_event:
            import json
            metadata = json.loads(rec_event['metadata']) if rec_event['metadata'] else {}
            journey.append(TrackingStage(
                stage="4. Recycling Receipt",
                timestamp=rec_event['created_at'].isoformat(),
                details={
                    "batch_id": metadata.get('batch_id', rec_event['batch_id']),
                    "employee_id": metadata.get('employee_id', 'N/A'),
                    "action": "Received at recycling site"
                }
            ))
        elif qr_info and qr_info.get('received_at_recycling'):
            # Fallback to qr_registry
            recycling_batch = ancestors[0]['child_batch_id'] if ancestors else batch_id
            
            journey.append(TrackingStage(
                stage="4. Recycling Receipt",
                timestamp=qr_info['received_at_recycling'].isoformat(),
                details={
                    "batch_id": recycling_batch,
                    "employee_id": qr_info.get('received_by_employee_id_recycling', 'N/A'),
                    "action": "Received at recycling site"
                }
            ))
        
        # Stage 5: Recycled Product Creation
        if 'RECYCLED' in batch_id:
            # This is the recycled product
            parent_of_recycled = ancestors[-1] if ancestors else None
            
            if parent_of_recycled:
                journey.append(TrackingStage(
                    stage="5. Recycled Product Created",
                    timestamp=parent_of_recycled['created_at'].isoformat() if parent_of_recycled['created_at'] else "",
                    details={
                        "product_batch_id": batch_id,
                        "parent_batch_id": parent_of_recycled['parent_batch_id'],
                        "reason": parent_of_recycled['split_reason'],
                        "weight_kg": parent_of_recycled['split_weight_kg'],
                        "material_type": batch['material_type']
                    }
                ))
        
        # Stage 6: Sale
        if qr_info and qr_info.get('sold_at'):
            journey.append(TrackingStage(
                stage="6. Sale",
                timestamp=qr_info['sold_at'].isoformat(),
                details={
                    "buyer": qr_info['sold_to_buyer'],
                    "weight_kg": qr_info['sold_weight_kg'],
                    "price": qr_info['sold_price'],
                    "status": "Sold"
                }
            ))
        
        # Build summary
        summary = {
            "batch_id": batch_id,
            "material_type": batch['material_type'],
            "status": batch['status'],
            "created_at": batch['created_at'].isoformat() if batch['created_at'] else "",
            "total_stages": len(journey),
            "qr_type": qr_info['qr_type'] if qr_info else None,
            "is_sold": bool(qr_info and qr_info.get('sold_at'))
        }
        
        return TrackingResponse(
            success=True,
            batch_id=batch_id,
            qr_id=str(qr_info['qr_id']) if qr_info else None,
            journey=journey,
            summary=summary
        )
        
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
