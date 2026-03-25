from datetime import datetime

async def next_batch_id(db) -> str:
    """Generate next batch ID: B-YYYYMMDD-XXXX"""
    date = datetime.now().strftime("%Y%m%d")
    query = """
    MERGE (c:Counter {name: 'batch'})
    ON CREATE SET c.value = 1, c.date = $date
    ON MATCH SET 
        c.value = CASE WHEN c.date = $date THEN c.value + 1 ELSE 1 END,
        c.date = $date
    RETURN c.value as next_val
    """
    result = await db.execute_write(query, {"date": date})
    seq = result[0]["next_val"]
    return f"B-{date}-{seq:04d}"

async def next_qr_id(db, zone: str) -> str:
    """Generate next QR ID: QR-{ZONE}-YYYYMMDD-XXXX"""
    date = datetime.now().strftime("%Y%m%d")
    counter_name = f"qr_{zone.lower()}"
    query = """
    MERGE (c:Counter {name: $name})
    ON CREATE SET c.value = 1, c.date = $date
    ON MATCH SET 
        c.value = CASE WHEN c.date = $date THEN c.value + 1 ELSE 1 END,
        c.date = $date
    RETURN c.value as next_val
    """
    result = await db.execute_write(query, {"name": counter_name, "date": date})
    seq = result[0]["next_val"]
    return f"QR-{zone.upper()}-{date}-{seq:04d}"
