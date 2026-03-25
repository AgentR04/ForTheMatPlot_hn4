"""
Diagnose database inconsistencies in QR registry, batches, and lineage
"""
import asyncio
import os
from dotenv import load_dotenv
from services.database import PostgresClient
import json

load_dotenv()

async def diagnose():
    database_url = os.getenv("DATABASE_URL")
    
    if not database_url:
        print("❌ DATABASE_URL not set in .env file")
        return
    
    print("🔄 Connecting to database...")
    client = PostgresClient(database_url)
    await client.connect()
    
    print("\n" + "="*80)
    print("DATABASE DIAGNOSTIC REPORT")
    print("="*80)
    
    # 1. Check batches
    print("\n📦 BATCHES:")
    batches = await client.fetch("SELECT batch_id, material_type, status, created_at FROM batches ORDER BY created_at DESC LIMIT 10")
    print(f"Total recent batches: {len(batches)}")
    for b in batches:
        print(f"  - {b['batch_id']} | {b['material_type']} | {b['status']}")
    
    # 2. Check QR registry
    print("\n🔖 QR REGISTRY:")
    qrs = await client.fetch("SELECT qr_id, batch_id, qr_type, status FROM qr_registry ORDER BY created_at DESC LIMIT 10")
    print(f"Total recent QRs: {len(qrs)}")
    for q in qrs:
        print(f"  - QR: {q['qr_id']} | Batch: {q['batch_id']} | Type: {q['qr_type']} | Status: {q['status']}")
    
    # 3. Check for orphaned QRs (QR without matching batch)
    print("\n⚠️  ORPHANED QRs (QR exists but batch doesn't):")
    orphaned = await client.fetch("""
        SELECT q.qr_id, q.batch_id 
        FROM qr_registry q 
        LEFT JOIN batches b ON q.batch_id = b.batch_id 
        WHERE b.batch_id IS NULL
    """)
    if orphaned:
        print(f"Found {len(orphaned)} orphaned QRs:")
        for o in orphaned:
            print(f"  - QR: {o['qr_id']} | Missing Batch: {o['batch_id']}")
    else:
        print("✅ No orphaned QRs found")
    
    # 4. Check for batches without QRs
    print("\n⚠️  BATCHES WITHOUT QRs:")
    no_qr = await client.fetch("""
        SELECT b.batch_id, b.status 
        FROM batches b 
        LEFT JOIN qr_registry q ON b.batch_id = q.batch_id 
        WHERE q.qr_id IS NULL
    """)
    if no_qr:
        print(f"Found {len(no_qr)} batches without QRs:")
        for n in no_qr[:10]:
            print(f"  - Batch: {n['batch_id']} | Status: {n['status']}")
    else:
        print("✅ All batches have QRs")
    
    # 5. Check batch lineage
    print("\n🔗 BATCH LINEAGE:")
    lineage = await client.fetch("SELECT parent_batch_id, child_batch_id, split_reason FROM batch_lineage ORDER BY created_at DESC LIMIT 10")
    print(f"Total recent lineage records: {len(lineage)}")
    for l in lineage:
        print(f"  - Parent: {l['parent_batch_id']} → Child: {l['child_batch_id']}")
        print(f"    Reason: {l['split_reason']}")
    
    # 6. Check for broken lineage (parent or child doesn't exist)
    print("\n⚠️  BROKEN LINEAGE:")
    broken_parent = await client.fetch("""
        SELECT l.parent_batch_id, l.child_batch_id 
        FROM batch_lineage l 
        LEFT JOIN batches b ON l.parent_batch_id = b.batch_id 
        WHERE b.batch_id IS NULL
    """)
    if broken_parent:
        print(f"Found {len(broken_parent)} lineage records with missing parent:")
        for bp in broken_parent[:5]:
            print(f"  - Missing Parent: {bp['parent_batch_id']} → Child: {bp['child_batch_id']}")
    else:
        print("✅ No broken parent lineage")
    
    broken_child = await client.fetch("""
        SELECT l.parent_batch_id, l.child_batch_id 
        FROM batch_lineage l 
        LEFT JOIN batches b ON l.child_batch_id = b.batch_id 
        WHERE b.batch_id IS NULL
    """)
    if broken_child:
        print(f"Found {len(broken_child)} lineage records with missing child:")
        for bc in broken_child[:5]:
            print(f"  - Parent: {bc['parent_batch_id']} → Missing Child: {bc['child_batch_id']}")
    else:
        print("✅ No broken child lineage")
    
    # 7. Check collection events
    print("\n📍 COLLECTION EVENTS:")
    collections = await client.fetch("SELECT bin_id, worker_id, vendor_id, timestamp FROM collection_events ORDER BY timestamp DESC LIMIT 5")
    print(f"Total recent collections: {len(collections)}")
    for c in collections:
        print(f"  - Bin: {c['bin_id']} | Worker: {c['worker_id']} | Vendor: {c['vendor_id']}")
    
    # 8. Check QR types distribution
    print("\n📊 QR TYPE DISTRIBUTION:")
    qr_types = await client.fetch("""
        SELECT qr_type, COUNT(*) as count 
        FROM qr_registry 
        GROUP BY qr_type 
        ORDER BY count DESC
    """)
    for qt in qr_types:
        print(f"  - Type '{qt['qr_type']}': {qt['count']} QRs")
    
    # 9. Check for NULL qr_types
    null_types = await client.fetch("SELECT COUNT(*) as count FROM qr_registry WHERE qr_type IS NULL")
    if null_types[0]['count'] > 0:
        print(f"\n⚠️  Found {null_types[0]['count']} QRs with NULL qr_type")
    
    print("\n" + "="*80)
    print("END OF DIAGNOSTIC REPORT")
    print("="*80)
    
    await client.close()

if __name__ == "__main__":
    asyncio.run(diagnose())
