import asyncio
import asyncpg
import os
from dotenv import load_dotenv

load_dotenv()

async def reset():
    conn = await asyncpg.connect(os.getenv("DATABASE_URL"))
    
    try:
        # Drop all
        await conn.execute("DROP SCHEMA public CASCADE; CREATE SCHEMA public;")
        print("Dropped all tables")
        
        # Read schema
        with open('db/postgres_schema.sql', 'r', encoding='utf-8') as f:
            schema = f.read()
        
        # Execute
        await conn.execute(schema)
        print("Schema created")
        
    except Exception as e:
        print(f"Error: {e}")
    finally:
        await conn.close()

asyncio.run(reset())
