from fastapi import APIRouter, HTTPException, Depends
from models.schemas import ProductReadyRequest, ProductReadyResponse, QRPayload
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

@router.post("/product/ready", response_model=ProductReadyResponse)
async def product_ready(request: ProductReadyRequest, db: PostgresClient = Depends(get_db)):
    """
    Creates QR-D for recycled product ready for dispatch
    """
    # Validate source batches exist
    for source_batch_id in request.source_batch_ids:
        batch = await queries.get_batch_by_id(db, source_batch_id)
        if not batch:
            raise HTTPException(status_code=404, detail={
                "error": "BATCH_NOT_FOUND",
                "message": f"Source batch {source_batch_id} not found"
            })
    
    # Create product batch
    product_batch_id = await next_batch_id(db)
    product_qr_id = await next_qr_id(db, "PRODUCT")
    now = datetime.now()
    
    # Get root batch from first source
    root_batch = await queries.get_root_batch(db, request.source_batch_ids[0])
    
    async with db.transaction() as conn:
        # Create product batch
        await conn.execute("""
            INSERT INTO batches (
                batch_id, material_type, status, estimated_weight_kg,
                current_weight_kg, source_id, created_at, updated_at
            ) VALUES ($1, $2, 'QC', $3, $3, $4, $5, $5)
        """, product_batch_id, request.product_type, request.product_weight_kg,
            root_batch.get('source_id') if root_batch else None, now)
        
        # Create product QR
        await conn.execute("""
            INSERT INTO qr_codes (qr_id, batch_id, zone, status, created_at)
            VALUES ($1, $2, 'RECYCLED_PRODUCT', 'ACTIVE', $3)
        """, product_qr_id, product_batch_id, now)
        
        # Create lineage for each source batch
        for source_batch_id in request.source_batch_ids:
            await conn.execute("""
                INSERT INTO batch_lineage (parent_batch_id, child_batch_id, root_batch_id)
                VALUES ($1, $2, $3)
            """, source_batch_id, product_batch_id, root_batch['batch_id'] if root_batch else product_batch_id)
    
    # Generate QR
    payload = QRPayload(
        qr_id=product_qr_id,
        batch_id=product_batch_id,
        zone="RECYCLED_PRODUCT",
        material_type=request.product_type,
        source_id=root_batch.get('source_id') if root_batch else None,
        facility_id=request.facility_id,
        generated_at=now.isoformat()
    )
    qr_base64, _ = generate_qr(payload.dict(), product_qr_id)
    
    passport_url = f"/passport/{product_batch_id}"
    
    return ProductReadyResponse(
        batch_id=product_batch_id,
        qr_id=product_qr_id,
        qr_image_base64=qr_base64,
        product_type=request.product_type,
        product_weight_kg=request.product_weight_kg,
        passport_url=passport_url
    )
