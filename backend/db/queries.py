async def get_qr_by_id(db, qr_id: str) -> dict | None:
    query = "MATCH (q:QR {qr_id: $qr_id}) RETURN q"
    result = await db.execute_read(query, {"qr_id": qr_id})
    return result[0]["q"] if result else None

async def get_batch_by_id(db, batch_id: str) -> dict | None:
    query = "MATCH (b:Batch {batch_id: $batch_id}) RETURN b"
    result = await db.execute_read(query, {"batch_id": batch_id})
    return result[0]["b"] if result else None

async def get_batch_full_history(db, batch_id: str) -> list[dict]:
    query = """
    MATCH (b:Batch {batch_id: $batch_id})-[:HAS_EVENT]->(e:ProcessEvent)
    OPTIONAL MATCH (e)-[:OCCURRED_AT]->(f:Facility)
    OPTIONAL MATCH (e)-[:PERFORMED_BY]->(w:Worker)
    RETURN e, f, w
    ORDER BY e.timestamp
    """
    return await db.execute_read(query, {"batch_id": batch_id})

async def get_siblings(db, batch_id: str) -> list[dict]:
    query = """
    MATCH (b:Batch {batch_id: $batch_id})-[:SPLIT_FROM]->(parent:Batch)
    MATCH (parent)<-[:SPLIT_FROM]-(sibling:Batch)
    RETURN sibling
    """
    return await db.execute_read(query, {"batch_id": batch_id})

async def check_all_siblings_recycled(db, parent_batch_id: str) -> bool:
    query = """
    MATCH (parent:Batch {batch_id: $parent_batch_id})<-[:SPLIT_FROM]-(child:Batch)
    WITH count(child) as total_children, 
         count(CASE WHEN child.status IN ['PROCESSING', 'QC', 'DISPATCHED', 'SOLD'] THEN 1 END) as recycled_children
    RETURN total_children = recycled_children as all_recycled
    """
    result = await db.execute_read(query, {"parent_batch_id": parent_batch_id})
    return result[0]["all_recycled"] if result else False

async def get_full_trace_from_qr(db, qr_id: str) -> dict:
    query = """
    MATCH (qr:QR {qr_id: $qr_id})<-[:HAS_QR]-(b:Batch)
    MATCH (b)-[:ORIGINATES_FROM*0..]->(root:Batch)
    OPTIONAL MATCH (root)-[:COLLECTED_FROM]->(s:Source)
    OPTIONAL MATCH (s)-[:OWNED_BY]->(v:Vendor)
    OPTIONAL MATCH (b)-[:HAS_EVENT]->(e:ProcessEvent)
    OPTIONAL MATCH (e)-[:OCCURRED_AT]->(f:Facility)
    OPTIONAL MATCH (e)-[:PERFORMED_BY]->(w:Worker)
    OPTIONAL MATCH (qr)-[:TRANSITIONS_TO*0..]->(next_qr:QR)
    OPTIONAL MATCH (prev_qr:QR)-[:TRANSITIONS_TO*0..]->(qr)
    RETURN root, b, s, v, qr, 
           collect(distinct {event: e, facility: f, worker: w, timestamp: e.timestamp}) as journey,
           collect(distinct next_qr) as next_qrs,
           collect(distinct prev_qr) as prev_qrs
    """
    result = await db.execute_read(query, {"qr_id": qr_id})
    return result[0] if result else {}

async def retire_qr(db, qr_id: str) -> None:
    query = """
    MATCH (q:QR {qr_id: $qr_id})
    SET q.status = 'RETIRED', q.retired_at = datetime()
    """
    await db.execute_write(query, {"qr_id": qr_id})

async def get_root_batch(db, batch_id: str) -> dict:
    query = """
    MATCH (b:Batch {batch_id: $batch_id})-[:ORIGINATES_FROM*0..]->(root:Batch)
    WHERE NOT (root)-[:ORIGINATES_FROM]->(:Batch) OR root.batch_id = $batch_id
    RETURN root
    """
    result = await db.execute_read(query, {"batch_id": batch_id})
    return result[0]["root"] if result else None

async def get_vendor_by_id(db, vendor_id: str) -> dict | None:
    query = "MATCH (v:Vendor {vendor_id: $vendor_id}) RETURN v"
    result = await db.execute_read(query, {"vendor_id": vendor_id})
    return result[0]["v"] if result else None

async def get_worker_by_id(db, worker_id: str) -> dict | None:
    query = "MATCH (w:Worker {worker_id: $worker_id}) RETURN w"
    result = await db.execute_read(query, {"worker_id": worker_id})
    return result[0]["w"] if result else None

async def get_facility_by_id(db, facility_id: str) -> dict | None:
    query = "MATCH (f:Facility {facility_id: $facility_id}) RETURN f"
    result = await db.execute_read(query, {"facility_id": facility_id})
    return result[0]["f"] if result else None

async def get_source_by_id(db, source_id: str) -> dict | None:
    query = "MATCH (s:Source {source_id: $source_id}) RETURN s"
    result = await db.execute_read(query, {"source_id": source_id})
    return result[0]["s"] if result else None

async def check_duplicate_collection(db, source_id: str, date: str) -> dict | None:
    query = """
    MATCH (s:Source {source_id: $source_id})<-[:COLLECTED_FROM]-(b:Batch)
    WHERE b.created_at STARTS WITH $date AND b.status = 'INTAKE'
    MATCH (b)-[:HAS_QR]->(q:QR)
    WHERE q.status = 'ACTIVE' AND q.zone = 'COLLECTION'
    RETURN b, q
    LIMIT 1
    """
    result = await db.execute_read(query, {"source_id": source_id, "date": date})
    return result[0] if result else None
