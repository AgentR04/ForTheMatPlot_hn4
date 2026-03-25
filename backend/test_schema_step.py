"""
Test schema creation step by step
"""

import asyncio
import asyncpg
import os
from dotenv import load_dotenv

load_dotenv()

async def test_schema():
    database_url = os.getenv("DATABASE_URL")
    conn = await asyncpg.connect(database_url)
    
    try:
        # Test 1: Create sources table
        print("Creating sources table...")
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS sources (
                source_id TEXT PRIMARY KEY,
                type TEXT NOT NULL,
                name TEXT NOT NULL,
                gps_lat FLOAT NOT NULL,
                gps_lng FLOAT NOT NULL,
                geo_fence_radius_m INTEGER NOT NULL,
                vendor_id TEXT,
                created_at TIMESTAMP DEFAULT NOW()
            );
        """)
        print("✓ Sources table created")
        
        # Test 2: Create batches table with source_id reference
        print("\nCreating batches table...")
        await conn.execute("""
            CREATE TABLE IF NOT EXISTS batches (
                batch_id TEXT PRIMARY KEY,
                material_type TEXT NOT NULL,
                status TEXT NOT NULL,
                estimated_weight_kg FLOAT,
                current_weight_kg FLOAT NOT NULL,
                carbon_saved_kg FLOAT,
                passport_url TEXT,
                passport_locked BOOLEAN DEFAULT FALSE,
                source_id TEXT REFERENCES sources(source_id),
                created_at TIMESTAMP DEFAULT NOW(),
                updated_at TIMESTAMP DEFAULT NOW()
            );
        """)
        print("✓ Batches table created")
        
        # Verify
        tables = await conn.fetch("""
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = 'public' AND table_name IN ('sources', 'batches')
        """)
        print(f"\n✓ Tables created: {[t['table_name'] for t in tables]}")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        await conn.close()

if __name__ == "__main__":
    asyncio.run(test_schema())
