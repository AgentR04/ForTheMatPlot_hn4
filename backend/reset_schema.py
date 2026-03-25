"""
Drop all tables and reinitialize schema
"""

import asyncio
import asyncpg
import os
from dotenv import load_dotenv

load_dotenv()

async def reset_schema():
    database_url = os.getenv("DATABASE_URL")
    
    if not database_url:
        print("❌ DATABASE_URL not set in .env")
        return
    
    print("Connecting to PostgreSQL...")
    conn = await asyncpg.connect(database_url)
    
    try:
        # Drop all tables
        print("Dropping all tables...")
        await conn.execute("""
            DROP TABLE IF EXISTS agent_traces CASCADE;
            DROP TABLE IF EXISTS qr_transitions CASCADE;
            DROP TABLE IF EXISTS batch_lineage CASCADE;
            DROP TABLE IF EXISTS process_events CASCADE;
            DROP TABLE IF EXISTS qr_codes CASCADE;
            DROP TABLE IF EXISTS batches CASCADE;
            DROP TABLE IF EXISTS facilities CASCADE;
            DROP TABLE IF EXISTS workers CASCADE;
            DROP TABLE IF EXISTS vendors CASCADE;
            DROP TABLE IF EXISTS sources CASCADE;
            DROP TABLE IF EXISTS sequences CASCADE;
        """)
        print("✓ All tables dropped")
        
        # Read and execute schema
        with open('db/postgres_schema.sql', 'r') as f:
            schema_sql = f.read()
        
        print("Creating tables...")
        await conn.execute(schema_sql)
        
        print("✓ Schema initialized successfully!")
        
        # Verify tables
        tables = await conn.fetch("""
            SELECT table_name FROM information_schema.tables 
            WHERE table_schema = 'public'
            ORDER BY table_name
        """)
        
        print(f"\n✓ Found {len(tables)} tables:")
        for table in tables:
            count = await conn.fetchval(f"SELECT COUNT(*) FROM {table['table_name']}")
            print(f"  - {table['table_name']}: {count} rows")
        
    except Exception as e:
        print(f"❌ Error: {e}")
        import traceback
        traceback.print_exc()
    finally:
        await conn.close()
        print("\n✓ Connection closed")

if __name__ == "__main__":
    asyncio.run(reset_schema())
