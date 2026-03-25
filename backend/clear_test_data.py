"""
Clear all test data to start fresh
"""
import asyncio
import os
from dotenv import load_dotenv
from services.database import PostgresClient

load_dotenv()

async def clear_test_data():
    database_url = os.getenv("DATABASE_URL")
    
    if not database_url:
        print("❌ DATABASE_URL not set")
        return
    
    print("🔄 Connecting to database...")
    client = PostgresClient(database_url)
    await client.connect()
    
    print("\n🗑️  Clearing test data...")
    
    # Delete in correct order (respecting foreign keys)
    await client.execute("DELETE FROM batch_events WHERE batch_id LIKE '%TEST%' OR batch_id LIKE 'B-20260326%'")
    await client.execute("DELETE FROM batch_lineage WHERE parent_batch_id LIKE '%TEST%' OR child_batch_id LIKE '%TEST%' OR parent_batch_id LIKE 'B-20260326%' OR child_batch_id LIKE 'B-20260326%'")
    await client.execute("DELETE FROM qr_registry WHERE batch_id LIKE '%TEST%' OR batch_id LIKE 'B-20260326%'")
    await client.execute("DELETE FROM batches WHERE batch_id LIKE '%TEST%' OR batch_id LIKE 'B-20260326%'")
    await client.execute("DELETE FROM collection_events WHERE bin_id LIKE '%TEST%'")
    
    print("✅ Test data cleared!")
    
    await client.close()

if __name__ == "__main__":
    asyncio.run(clear_test_data())
