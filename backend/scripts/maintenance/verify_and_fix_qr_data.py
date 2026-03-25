"""
Verify QR codes match batch IDs and fix any mismatches
Also regenerate QR codes for batches that don't have them
"""
import asyncio
import os as os_module
from dotenv import load_dotenv
from services.database import PostgresClient
from utils.qr_generator import generate_qr
import uuid
from datetime import datetime

load_dotenv()

async def verify_and_fix():
    database_url = os_module.getenv("DATABASE_URL")
    
    if not database_url:
        print("❌ DATABASE_URL not set in .env file")
        return
    
    print("🔄 Connecting to database...")
    client = PostgresClient(database_url)
    await client.connect()
    
    print("\n" + "="*80)
    print("QR CODE VERIFICATION AND FIX")
    print("="*80)
    
    # 1. Check all QR codes match their batches
    print("\n🔍 Verifying QR-Batch matches...")
    qrs = await client.fetch("""
        SELECT q.qr_id, q.batch_id, q.qr_type, b.material_type, b.status
        FROM qr_registry q
        JOIN batches b ON q.batch_id = b.batch_id
        ORDER BY q.created_at DESC
    """)
    
    print(f"Found {len(qrs)} QR codes with matching batches")
    for qr in qrs:
        print(f"  ✅ QR {str(qr['qr_id'])[:8]}... → Batch {qr['batch_id']}")
    
    # 2. Find batches without QR codes
    print("\n🔍 Finding batches without QR codes...")
    no_qr_batches = await client.fetch("""
        SELECT b.batch_id, b.material_type, b.status, b.intake_weight, b.created_at
        FROM batches b
        LEFT JOIN qr_registry q ON b.batch_id = q.batch_id
        WHERE q.qr_id IS NULL
        AND b.status IN ('SEGREGATED', 'RECYCLED')
    """)
    
    if no_qr_batches:
        print(f"Found {len(no_qr_batches)} batches without QR codes")
        
        for batch in no_qr_batches:
            print(f"\n  📝 Creating QR for batch: {batch['batch_id']}")
            
            # Generate new QR ID
            qr_id = str(uuid.uuid4())
            
            # Determine QR type based on batch status
            qr_type = 'R' if batch['status'] == 'RECYCLED' else 'S'
            
            # Create QR payload
            qr_payload = {
                "qr_id": qr_id,
                "batch_id": batch['batch_id'],
                "material_type": batch['material_type'],
                "weight_kg": float(batch['intake_weight']) if batch['intake_weight'] else 0,
                "created_at": batch['created_at'].isoformat() if batch['created_at'] else datetime.now().isoformat()
            }
            
            # Generate QR code image
            try:
                qr_base64, _ = generate_qr(qr_payload, qr_id)
                
                # Insert into qr_registry
                await client.execute("""
                    INSERT INTO qr_registry (qr_id, qr_type, status, batch_id, created_at)
                    VALUES ($1::uuid, $2, 'ACTIVE', $3, $4)
                """, qr_id, qr_type, batch['batch_id'], batch['created_at'] or datetime.now())
                
                print(f"    ✅ Created QR {str(qr_id)[:8]}... (Type: {qr_type})")
            except Exception as e:
                print(f"    ❌ Failed to create QR: {e}")
    else:
        print("✅ All SEGREGATED and RECYCLED batches have QR codes")
    
    # 3. Verify QR code files exist
    print("\n🔍 Verifying QR code image files...")
    qr_dir = "static/qr"
    if os_module.path.exists(qr_dir):
        qr_files = os_module.listdir(qr_dir)
        print(f"Found {len(qr_files)} QR code image files")
        
        # Check if all QRs have image files
        all_qrs = await client.fetch("SELECT qr_id FROM qr_registry")
        missing_files = []
        for qr in all_qrs:
            qr_file = f"{qr['qr_id']}.png"
            if qr_file not in qr_files:
                missing_files.append(qr['qr_id'])
        
        if missing_files:
            print(f"⚠️  {len(missing_files)} QR codes missing image files")
            print("   Regenerating missing QR images...")
            
            for qr_id in missing_files:
                # Get batch info
                qr_info = await client.fetchrow("""
                    SELECT q.qr_id, q.batch_id, b.material_type, b.intake_weight
                    FROM qr_registry q
                    JOIN batches b ON q.batch_id = b.batch_id
                    WHERE q.qr_id = $1
                """, qr_id)
                
                if qr_info:
                    qr_payload = {
                        "qr_id": str(qr_info['qr_id']),
                        "batch_id": qr_info['batch_id'],
                        "material_type": qr_info['material_type'],
                        "weight_kg": float(qr_info['intake_weight']) if qr_info['intake_weight'] else 0
                    }
                    
                    try:
                        generate_qr(qr_payload, str(qr_info['qr_id']))
                        print(f"    ✅ Regenerated QR image for {str(qr_id)[:8]}...")
                    except Exception as e:
                        print(f"    ❌ Failed to regenerate: {e}")
        else:
            print("✅ All QR codes have image files")
    else:
        print("⚠️  QR directory doesn't exist, creating it...")
        os_module.makedirs(qr_dir, exist_ok=True)
    
    # 4. Final summary
    print("\n📊 FINAL DATABASE STATE:")
    
    total_batches = await client.fetch("SELECT COUNT(*) as count FROM batches")
    total_qrs = await client.fetch("SELECT COUNT(*) as count FROM qr_registry")
    matched = await client.fetch("""
        SELECT COUNT(*) as count 
        FROM qr_registry q
        JOIN batches b ON q.batch_id = b.batch_id
    """)
    
    print(f"  - Total batches: {total_batches[0]['count']}")
    print(f"  - Total QR codes: {total_qrs[0]['count']}")
    print(f"  - Matched QR-Batch pairs: {matched[0]['count']}")
    
    print("\n" + "="*80)
    print("VERIFICATION AND FIX COMPLETE")
    print("="*80)
    
    await client.close()

if __name__ == "__main__":
    asyncio.run(verify_and_fix())
