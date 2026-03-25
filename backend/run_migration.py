"""
Run SQL migration to add sale columns to qr_registry table
"""
import asyncio
import os
from dotenv import load_dotenv
from services.database import PostgresClient

load_dotenv()

async def run_migration():
    database_url = os.getenv("DATABASE_URL")
    
    if not database_url:
        print("❌ DATABASE_URL not set in .env file")
        return
    
    print("🔄 Connecting to database...")
    client = PostgresClient(database_url)
    await client.connect()
    
    print("📝 Reading migration file...")
    with open("add_all_qr_columns.sql", "r") as f:
        sql = f.read()
    
    print("⚡ Running migration...")
    try:
        await client.execute(sql)
        print("✅ Migration completed successfully!")
        print("\nAdded columns to qr_registry:")
        print("  - received_at_segregation (timestamp)")
        print("  - received_by_employee_id_segregation (text)")
        print("  - received_at_recycling (timestamp)")
        print("  - received_by_employee_id_recycling (text)")
        print("  - sold_at (timestamp)")
        print("  - sold_to_buyer (text)")
        print("  - sold_weight_kg (double precision)")
        print("  - sold_price (double precision)")
        print("  - qr_type (character varying)")
        print("  - status (character varying)")
    except Exception as e:
        print(f"❌ Migration failed: {e}")
    
    await client.close()
    print("🔌 Database connection closed")

if __name__ == "__main__":
    asyncio.run(run_migration())
