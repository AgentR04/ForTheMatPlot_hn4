"""
Initialize PostgreSQL schema
Run with: py init_schema.py
"""

import asyncio
import asyncpg
import os
from dotenv import load_dotenv

load_dotenv()

async def init_schema():
    database_url = os.getenv("DATABASE_URL")
    
    if not database_url:
        print("❌ DATABASE_URL not set in .env")
        return
    
    print("Connecting to PostgreSQL...")
    conn = await asyncpg.connect(database_url)
    
    try:
        # Read schema file
        with open('db/postgres_schema.sql', 'r') as f:
            schema_sql = f.read()
        
        print("Executing schema SQL...")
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
    finally:
        await conn.close()
        print("\n✓ Connection closed")

if __name__ == "__main__":
    asyncio.run(init_schema())
