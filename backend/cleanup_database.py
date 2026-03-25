"""
Clean up database inconsistencies
- Remove batches with malformed IDs (JSON embedded)
- Remove collection events with JSON bin_ids
- Keep only properly formatted data
"""
import asyncio
import os
from dotenv import load_dotenv
from services.database import PostgresClient

load_dotenv()

async def cleanup():
    database_url = os.getenv("DATABASE_URL")
    
    if not database_url:
        print("❌ DATABASE_URL not set in .env file")
        return
    
    print("🔄 Connecting to database...")
    client = PostgresClient(database_url)
    await client.connect()
    
    print("\n" + "="*80)
    print("DATABASE CLEANUP")
    print("="*80)
    
    # 1. Delete batches with malformed IDs (containing JSON)
    print("\n🗑️  Deleting batches with malformed IDs...")
    deleted_batches = await client.execute("""
        DELETE FROM batches 
        WHERE batch_id LIKE '%{%' OR batch_id LIKE 'BATCH-{%'
    """)
    print(f"✅ Deleted {deleted_batches} malformed batches")
    
    # 2. Delete lineage records referencing deleted batches
    print("\n🗑️  Cleaning up orphaned lineage records...")
    deleted_lineage = await client.execute("""
        DELETE FROM batch_lineage 
        WHERE parent_batch_id LIKE '%{%' OR child_batch_id LIKE '%{%'
    """)
    print(f"✅ Deleted {deleted_lineage} orphaned lineage records")
    
    # 3. Delete collection events with JSON bin_ids
    print("\n🗑️  Deleting collection events with malformed bin_ids...")
    deleted_collections = await client.execute("""
        DELETE FROM collection_events 
        WHERE bin_id LIKE '%{%'
    """)
    print(f"✅ Deleted {deleted_collections} malformed collection events")
    
    # 4. Verify cleanup
    print("\n✅ VERIFICATION:")
    
    remaining_bad_batches = await client.fetch("""
        SELECT COUNT(*) as count FROM batches WHERE batch_id LIKE '%{%'
    """)
    print(f"  - Remaining malformed batches: {remaining_bad_batches[0]['count']}")
    
    remaining_bad_collections = await client.fetch("""
        SELECT COUNT(*) as count FROM collection_events WHERE bin_id LIKE '%{%'
    """)
    print(f"  - Remaining malformed collections: {remaining_bad_collections[0]['count']}")
    
    # 5. Show current state
    print("\n📊 CURRENT DATABASE STATE:")
    
    total_batches = await client.fetch("SELECT COUNT(*) as count FROM batches")
    print(f"  - Total batches: {total_batches[0]['count']}")
    
    total_qrs = await client.fetch("SELECT COUNT(*) as count FROM qr_registry")
    print(f"  - Total QRs: {total_qrs[0]['count']}")
    
    total_lineage = await client.fetch("SELECT COUNT(*) as count FROM batch_lineage")
    print(f"  - Total lineage records: {total_lineage[0]['count']}")
    
    total_collections = await client.fetch("SELECT COUNT(*) as count FROM collection_events")
    print(f"  - Total collection events: {total_collections[0]['count']}")
    
    print("\n" + "="*80)
    print("CLEANUP COMPLETE")
    print("="*80)
    
    await client.close()

if __name__ == "__main__":
    asyncio.run(cleanup())
