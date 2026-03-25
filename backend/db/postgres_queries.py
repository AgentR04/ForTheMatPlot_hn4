"""
PostgreSQL queries for CIRCULENS traceability system
All queries return clean Python dicts
"""

# ============================================================================
# SOURCES
# ============================================================================

async def get_source_by_id(db, source_id: str) -> dict | None:
    query = "SELECT * FROM sources WHERE source_id = $1"
    return await db.fetchrow(query, source_id)

# ============================================================================
# VENDORS, WORKERS, FACILITIES
# ============================================================================

async def get_vendor_by_id(db, vendor_id: str) -> dict | None:
    query = "SELECT * FROM vendors WHERE vendor_id = $1"
    return await db.fetchrow(query, vendor_id)

async def get_worker_by_id(db, worker_id: str) -> dict | None:
    query = "SELECT * FROM workers WHERE worker_id = $1"
    return await db.fetchrow(query, worker_id)

async def get_facility_by_id(db, facility_id: str) -> dict | None:
    query = "SELECT * FROM facilities WHERE facility_id = $1"
    return await db.fetchrow(query, facility_id)

# ============================================================================
# BATCHES
# ============================================================================

async def get_batch_by_id(db, batch_id: str) -> dict | None:
    query = "SELECT * FROM batches WHERE batch_id = $1"
    return await db.fetchrow(query, batch_id)

async def create_batch(db, batch_data: dict) -> dict:
    query = """
    INSERT INTO batches (
        batch_id, material_type, status, estimated_weight_kg,
        current_weight_kg, source_id, created_at, updated_at
    ) VALUES ($1, $2, $3, $4, $5, $6, NOW(), NOW())
    RETURNING *
    """
    return await db.fetchrow(
        query,
        batch_data['batch_id'],
        batch_data['material_type'],
        batch_data['status'],
        batch_data['estimated_weight_kg'],
        batch_data['current_weight_kg'],
        batch_data['source_id']
    )

async def update_batch_weight(db, batch_id: str, weight_kg: float):
    query = """
    UPDATE batches 
    SET current_weight_kg = $2, updated_at = NOW()
    WHERE batch_id = $1
    """
    await db.execute(query, batch_id, weight_kg)

async def update_batch_status(db, batch_id: str, status: str):
    query = """
    UPDATE batches 
    SET status = $2, updated_at = NOW()
    WHERE batch_id = $1
    """
    await db.execute(query, batch_id, status)

async def lock_passport(db, batch_id: str, carbon_saved_kg: float):
    query = """
    UPDATE batches 
    SET passport_locked = TRUE, carbon_saved_kg = $2, updated_at = NOW()
    WHERE batch_id = $1
    """
    await db.execute(query, batch_id, carbon_saved_kg)

# ============================================================================
# BATCH LINEAGE
# ============================================================================

async def create_lineage(db, parent_batch_id: str | None, child_batch_id: str, root_batch_id: str):
    query = """
    INSERT INTO batch_lineage (parent_batch_id, child_batch_id, root_batch_id)
    VALUES ($1, $2, $3)
    ON CONFLICT (parent_batch_id, child_batch_id) DO NOTHING
    """
    await db.execute(query, parent_batch_id, child_batch_id, root_batch_id)

async def get_root_batch(db, batch_id: str) -> dict | None:
    query = """
    SELECT b.* FROM batches b
    INNER JOIN batch_lineage bl ON b.batch_id = bl.root_batch_id
    WHERE bl.child_batch_id = $1
    LIMIT 1
    """
    return await db.fetchrow(query, batch_id)

async def get_siblings(db, batch_id: str) -> list[dict]:
    query = """
    SELECT b.* FROM batches b
    INNER JOIN batch_lineage bl1 ON b.batch_id = bl1.child_batch_id
    INNER JOIN batch_lineage bl2 ON bl1.parent_batch_id = bl2.parent_batch_id
    WHERE bl2.child_batch_id = $1 AND b.batch_id != $1
    """
    return await db.fetch(query, batch_id)

async def check_all_siblings_recycled(db, parent_batch_id: str) -> bool:
    return await db.fetchval(
        "SELECT check_siblings_recycled($1)",
        parent_batch_id
    )

async def get_batch_lineage(db, batch_id: str) -> list[dict]:
    return await db.fetch(
        "SELECT * FROM get_batch_lineage($1)",
        batch_id
    )

# ============================================================================
# QR CODES
# ============================================================================

async def get_qr_by_id(db, qr_id: str) -> dict | None:
    query = "SELECT * FROM qr_codes WHERE qr_id = $1"
    return await db.fetchrow(query, qr_id)

async def create_qr(db, qr_data: dict) -> dict:
    query = """
    INSERT INTO qr_codes (qr_id, batch_id, zone, status, created_at)
    VALUES ($1, $2, $3, $4, NOW())
    RETURNING *
    """
    return await db.fetchrow(
        query,
        qr_data['qr_id'],
        qr_data['batch_id'],
        qr_data['zone'],
        qr_data['status']
    )

async def retire_qr(db, qr_id: str):
    query = """
    UPDATE qr_codes 
    SET status = 'RETIRED', retired_at = NOW()
    WHERE qr_id = $1
    """
    await db.execute(query, qr_id)

async def create_qr_transition(db, from_qr_id: str, to_qr_id: str):
    query = """
    INSERT INTO qr_transitions (from_qr_id, to_qr_id)
    VALUES ($1, $2)
    ON CONFLICT (from_qr_id, to_qr_id) DO NOTHING
    """
    await db.execute(query, from_qr_id, to_qr_id)

async def get_qr_chain(db, qr_id: str) -> list[dict]:
    return await db.fetch(
        "SELECT * FROM get_qr_chain($1)",
        qr_id
    )

# ============================================================================
# COLLECTION EVENTS
# ============================================================================

async def create_collection_event(db, event_data: dict):
    query = """
    INSERT INTO collection_events (
        batch_id, source_id, worker_id, facility_id,
        gps_lat, gps_lng, estimated_weight_kg, channel, agent_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
    """
    await db.execute(
        query,
        event_data['batch_id'],
        event_data['source_id'],
        event_data['worker_id'],
        event_data['facility_id'],
        event_data['gps_lat'],
        event_data['gps_lng'],
        event_data['estimated_weight_kg'],
        event_data['channel'],
        event_data.get('agent_id')
    )

async def check_duplicate_collection(db, source_id: str, date) -> dict | None:
    query = """
    SELECT b.*, q.qr_id, q.status as qr_status
    FROM batches b
    INNER JOIN collection_events ce ON b.batch_id = ce.batch_id
    INNER JOIN qr_codes q ON b.batch_id = q.batch_id
    WHERE ce.source_id = $1 
    AND DATE(b.created_at) = DATE($2)
    AND b.status = 'INTAKE'
    AND q.status = 'ACTIVE'
    AND q.zone = 'COLLECTION'
    LIMIT 1
    """
    return await db.fetchrow(query, source_id, date)

# ============================================================================
# PROCESS EVENTS
# ============================================================================

async def create_process_event(db, event_data: dict):
    query = """
    INSERT INTO process_events (
        event_id, batch_id, event_type, input_weight_kg, output_weight_kg,
        loss_pct, gps_lat, gps_lng, geo_fence_passed, distance_from_facility_m,
        anomaly_flag, anomaly_reason, worker_id, facility_id, qr_id, channel, agent_id, timestamp
    ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, NOW())
    """
    await db.execute(
        query,
        event_data['event_id'],
        event_data['batch_id'],
        event_data['event_type'],
        event_data.get('input_weight_kg'),
        event_data.get('output_weight_kg'),
        event_data.get('loss_pct'),
        event_data.get('gps_lat'),
        event_data.get('gps_lng'),
        event_data.get('geo_fence_passed'),
        event_data.get('distance_from_facility_m'),
        event_data.get('anomaly_flag', False),
        event_data.get('anomaly_reason'),
        event_data.get('worker_id'),
        event_data.get('facility_id'),
        event_data.get('qr_id'),
        event_data.get('channel'),
        event_data.get('agent_id')
    )

async def get_batch_events(db, batch_id: str) -> list[dict]:
    query = """
    SELECT pe.*, w.name as worker_name, f.name as facility_name
    FROM process_events pe
    LEFT JOIN workers w ON pe.worker_id = w.worker_id
    LEFT JOIN facilities f ON pe.facility_id = f.facility_id
    WHERE pe.batch_id = $1
    ORDER BY pe.timestamp
    """
    return await db.fetch(query, batch_id)

# ============================================================================
# AGENT TRACES (AI Integration)
# ============================================================================

async def log_agent_trace(db, trace_data: dict):
    """Log AI agent action for audit trail"""
    query = """
    INSERT INTO agent_traces (
        agent_id, action, input_payload, resolved_payload,
        status, error_message, batch_id
    ) VALUES ($1, $2, $3, $4, $5, $6, $7)
    RETURNING id
    """
    return await db.fetchval(
        query,
        trace_data['agent_id'],
        trace_data['action'],
        trace_data['input_payload'],
        trace_data.get('resolved_payload'),
        trace_data['status'],
        trace_data.get('error_message'),
        trace_data.get('batch_id')
    )

async def get_agent_traces(db, agent_id: str = None, batch_id: str = None) -> list[dict]:
    if agent_id and batch_id:
        query = "SELECT * FROM agent_traces WHERE agent_id = $1 AND batch_id = $2 ORDER BY created_at DESC"
        return await db.fetch(query, agent_id, batch_id)
    elif agent_id:
        query = "SELECT * FROM agent_traces WHERE agent_id = $1 ORDER BY created_at DESC LIMIT 100"
        return await db.fetch(query, agent_id)
    elif batch_id:
        query = "SELECT * FROM agent_traces WHERE batch_id = $1 ORDER BY created_at DESC"
        return await db.fetch(query, batch_id)
    else:
        query = "SELECT * FROM agent_traces ORDER BY created_at DESC LIMIT 100"
        return await db.fetch(query)

# ============================================================================
# FULL TRACE
# ============================================================================

async def get_full_trace(db, qr_id: str) -> dict:
    """Get complete trace for a QR code"""
    # Get QR and batch
    qr = await get_qr_by_id(db, qr_id)
    if not qr:
        return {}
    
    batch = await get_batch_by_id(db, qr['batch_id'])
    if not batch:
        return {}
    
    # Get root batch
    root = await get_root_batch(db, batch['batch_id'])
    if not root:
        root = batch  # Self-reference for root batches
    
    # Get source and vendor
    source = None
    vendor = None
    if root.get('source_id'):
        source = await get_source_by_id(db, root['source_id'])
        if source and source.get('vendor_id'):
            vendor = await get_vendor_by_id(db, source['vendor_id'])
    
    # Get all events for the batch
    events = await get_batch_events(db, batch['batch_id'])
    
    # Get QR chain
    qr_chain = await get_qr_chain(db, qr_id)
    
    return {
        'qr': qr,
        'batch': batch,
        'root': root,
        'source': source,
        'vendor': vendor,
        'events': events,
        'qr_chain': qr_chain
    }

# ============================================================================
# COUNTERS (ID Generation)
# ============================================================================

async def next_sequence(db, name: str, date: str) -> int:
    """Get next sequence number for ID generation"""
    query = """
    INSERT INTO counters (name, value, date)
    VALUES ($1, 1, $2)
    ON CONFLICT (name) DO UPDATE
    SET value = CASE 
        WHEN counters.date = $2 THEN counters.value + 1
        ELSE 1
    END,
    date = $2
    RETURNING value
    """
    return await db.fetchval(query, name, date)
