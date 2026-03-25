-- CIRCULENS PostgreSQL Schema
-- Single source of truth for traceability + AI integration

-- ============================================================================
-- CORE ENTITIES
-- ============================================================================

-- 1. Sources (Physical Dustbins)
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

-- 2. Vendors
CREATE TABLE IF NOT EXISTS vendors (
    vendor_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    type TEXT NOT NULL,
    gps_lat FLOAT,
    gps_lng FLOAT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 3. Workers
CREATE TABLE IF NOT EXISTS workers (
    worker_id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    role TEXT NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- 4. Facilities
CREATE TABLE IF NOT EXISTS facilities (
    facility_id TEXT PRIMARY KEY,
    type TEXT NOT NULL,
    name TEXT NOT NULL,
    gps_lat FLOAT NOT NULL,
    gps_lng FLOAT NOT NULL,
    geo_fence_radius_m INTEGER NOT NULL,
    created_at TIMESTAMP DEFAULT NOW()
);

-- ============================================================================
-- BATCH LIFECYCLE (Master Entity)
-- ============================================================================

CREATE TABLE IF NOT EXISTS batches (
    batch_id TEXT PRIMARY KEY,
    material_type TEXT NOT NULL,
    status TEXT NOT NULL, -- INTAKE, SEGREGATED, PROCESSING, QC, DISPATCHED, SOLD
    estimated_weight_kg FLOAT,
    current_weight_kg FLOAT NOT NULL,
    carbon_saved_kg FLOAT,
    passport_url TEXT,
    passport_locked BOOLEAN DEFAULT FALSE,
    source_id TEXT REFERENCES sources(source_id),
    created_at TIMESTAMP DEFAULT NOW(),
    updated_at TIMESTAMP DEFAULT NOW()
);

-- Index for performance
CREATE INDEX IF NOT EXISTS idx_batches_status ON batches(status);
CREATE INDEX IF NOT EXISTS idx_batches_source ON batches(source_id);
CREATE INDEX IF NOT EXISTS idx_batches_created ON batches(created_at);

-- ============================================================================
-- BATCH LINEAGE (Graph Replacement)
-- ============================================================================

CREATE TABLE IF NOT EXISTS batch_lineage (
    id SERIAL PRIMARY KEY,
    parent_batch_id TEXT,
    child_batch_id TEXT NOT NULL REFERENCES batches(batch_id),
    root_batch_id TEXT NOT NULL REFERENCES batches(batch_id),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(parent_batch_id, child_batch_id)
);

-- Indexes for recursive queries
CREATE INDEX IF NOT EXISTS idx_lineage_child ON batch_lineage(child_batch_id);
CREATE INDEX IF NOT EXISTS idx_lineage_parent ON batch_lineage(parent_batch_id);
CREATE INDEX IF NOT EXISTS idx_lineage_root ON batch_lineage(root_batch_id);

-- ============================================================================
-- QR CODES (System-Generated)
-- ============================================================================

CREATE TABLE IF NOT EXISTS qr_codes (
    qr_id TEXT PRIMARY KEY,
    batch_id TEXT NOT NULL REFERENCES batches(batch_id),
    zone TEXT NOT NULL, -- COLLECTION, SEGREGATED, RECYCLED_PRODUCT
    status TEXT NOT NULL, -- ACTIVE, RETIRED
    created_at TIMESTAMP DEFAULT NOW(),
    retired_at TIMESTAMP
);

-- QR transitions (replaces [:TRANSITIONS_TO])
CREATE TABLE IF NOT EXISTS qr_transitions (
    id SERIAL PRIMARY KEY,
    from_qr_id TEXT NOT NULL REFERENCES qr_codes(qr_id),
    to_qr_id TEXT NOT NULL REFERENCES qr_codes(qr_id),
    created_at TIMESTAMP DEFAULT NOW(),
    UNIQUE(from_qr_id, to_qr_id)
);

CREATE INDEX IF NOT EXISTS idx_qr_batch ON qr_codes(batch_id);
CREATE INDEX IF NOT EXISTS idx_qr_status ON qr_codes(status);
CREATE INDEX IF NOT EXISTS idx_qr_zone ON qr_codes(zone);

-- ============================================================================
-- COLLECTION EVENTS (Source QR Scans)
-- ============================================================================

CREATE TABLE IF NOT EXISTS collection_events (
    id SERIAL PRIMARY KEY,
    batch_id TEXT NOT NULL REFERENCES batches(batch_id),
    source_id TEXT NOT NULL REFERENCES sources(source_id),
    worker_id TEXT NOT NULL REFERENCES workers(worker_id),
    facility_id TEXT NOT NULL REFERENCES facilities(facility_id),
    gps_lat FLOAT NOT NULL,
    gps_lng FLOAT NOT NULL,
    estimated_weight_kg FLOAT NOT NULL,
    channel TEXT NOT NULL, -- QR_SCAN, WHATSAPP, MANUAL, VOICE
    agent_id TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_collection_batch ON collection_events(batch_id);
CREATE INDEX IF NOT EXISTS idx_collection_source ON collection_events(source_id);

-- ============================================================================
-- PROCESS EVENTS (All Lifecycle Steps)
-- ============================================================================

CREATE TABLE IF NOT EXISTS process_events (
    event_id TEXT PRIMARY KEY,
    batch_id TEXT NOT NULL REFERENCES batches(batch_id),
    event_type TEXT NOT NULL, -- INTAKE, SEGREGATION_ENTRY, SEGREGATION_COMPLETE, PROCESSING, QC, DISPATCH, SALE
    input_weight_kg FLOAT,
    output_weight_kg FLOAT,
    loss_pct FLOAT,
    gps_lat FLOAT,
    gps_lng FLOAT,
    geo_fence_passed BOOLEAN,
    distance_from_facility_m FLOAT,
    anomaly_flag BOOLEAN DEFAULT FALSE,
    anomaly_reason TEXT,
    worker_id TEXT REFERENCES workers(worker_id),
    facility_id TEXT REFERENCES facilities(facility_id),
    qr_id TEXT REFERENCES qr_codes(qr_id),
    channel TEXT,
    agent_id TEXT,
    timestamp TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_events_batch ON process_events(batch_id);
CREATE INDEX IF NOT EXISTS idx_events_type ON process_events(event_type);
CREATE INDEX IF NOT EXISTS idx_events_timestamp ON process_events(timestamp);

-- ============================================================================
-- AI INTEGRATION
-- ============================================================================

-- ML Predictions
CREATE TABLE IF NOT EXISTS ml_predictions (
    id SERIAL PRIMARY KEY,
    batch_id TEXT NOT NULL REFERENCES batches(batch_id),
    predicted_yield FLOAT,
    anomaly_score FLOAT,
    model_version TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

-- Agent Traces (CRITICAL for AI integration)
CREATE TABLE IF NOT EXISTS agent_traces (
    id SERIAL PRIMARY KEY,
    agent_id TEXT NOT NULL,
    action TEXT NOT NULL,
    input_payload JSONB NOT NULL,
    resolved_payload JSONB,
    status TEXT NOT NULL, -- SUCCESS, FAILED, PENDING
    error_message TEXT,
    batch_id TEXT,
    created_at TIMESTAMP DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_agent_traces_agent ON agent_traces(agent_id);
CREATE INDEX IF NOT EXISTS idx_agent_traces_batch ON agent_traces(batch_id);
CREATE INDEX IF NOT EXISTS idx_agent_traces_created ON agent_traces(created_at);

-- ============================================================================
-- COUNTERS (ID Generation)
-- ============================================================================

CREATE TABLE IF NOT EXISTS counters (
    name TEXT PRIMARY KEY,
    value INTEGER NOT NULL DEFAULT 0,
    date TEXT NOT NULL
);

-- ============================================================================
-- SEED DATA
-- ============================================================================

-- Vendors
INSERT INTO vendors (vendor_id, name, type, gps_lat, gps_lng) VALUES
('V-001', 'Dharavi Scrap Collective', 'INDUSTRIAL', 19.0413, 72.8543),
('V-002', 'Andheri Residential Zone', 'RESIDENTIAL', 19.1197, 72.8469)
ON CONFLICT (vendor_id) DO NOTHING;

-- Workers
INSERT INTO workers (worker_id, name, role) VALUES
('W-001', 'Ravi Kumar', 'COLLECTOR'),
('W-002', 'Sunita Patil', 'SEGREGATION_OPERATOR'),
('W-003', 'Arjun Mehta', 'RECYCLING_OPERATOR')
ON CONFLICT (worker_id) DO NOTHING;

-- Facilities
INSERT INTO facilities (facility_id, type, name, gps_lat, gps_lng, geo_fence_radius_m) VALUES
('F-COL-001', 'COLLECTION_POINT', 'Dharavi Collection Hub', 19.0413, 72.8543, 500),
('F-SEG-001', 'SEGREGATION_SITE', 'Kurla Segregation Centre', 19.0728, 72.8826, 300),
('F-REC-001', 'RECYCLING_PLANT', 'Turbhe PET Recycling Plant', 19.0728, 73.0123, 400),
('F-REC-002', 'RECYCLING_PLANT', 'Taloja HDPE Plant', 19.0234, 73.0891, 400),
('F-PAR-001', 'PARTNER', 'Reliance Industries - Recycled Plastics', 19.0232, 73.0120, 500)
ON CONFLICT (facility_id) DO NOTHING;

-- Sources (Dustbins)
INSERT INTO sources (source_id, type, name, gps_lat, gps_lng, geo_fence_radius_m, vendor_id) VALUES
('DB-001', 'DUSTBIN', 'Dharavi Bin 12', 19.0422, 72.8553, 100, 'V-001'),
('DB-002', 'DUSTBIN', 'Kurla Market Bin', 19.0726, 72.8874, 100, 'V-001'),
('DB-003', 'DUSTBIN', 'Andheri Residential Bin 5', 19.1197, 72.8469, 100, 'V-002')
ON CONFLICT (source_id) DO NOTHING;

-- ============================================================================
-- HELPER FUNCTIONS
-- ============================================================================

-- Get full lineage for a batch (recursive)
CREATE OR REPLACE FUNCTION get_batch_lineage(target_batch_id TEXT)
RETURNS TABLE (
    parent_batch_id TEXT,
    child_batch_id TEXT,
    root_batch_id TEXT,
    depth INTEGER
) AS $$
BEGIN
    RETURN QUERY
    WITH RECURSIVE lineage AS (
        SELECT 
            bl.parent_batch_id,
            bl.child_batch_id,
            bl.root_batch_id,
            0 as depth
        FROM batch_lineage bl
        WHERE bl.child_batch_id = target_batch_id
        
        UNION ALL
        
        SELECT 
            bl.parent_batch_id,
            bl.child_batch_id,
            bl.root_batch_id,
            l.depth + 1
        FROM batch_lineage bl
        INNER JOIN lineage l ON bl.child_batch_id = l.parent_batch_id
    )
    SELECT * FROM lineage ORDER BY depth;
END;
$$ LANGUAGE plpgsql;

-- Get QR chain for a batch
CREATE OR REPLACE FUNCTION get_qr_chain(target_qr_id TEXT)
RETURNS TABLE (
    qr_id TEXT,
    zone TEXT,
    status TEXT,
    created_at TIMESTAMP
) AS $$
BEGIN
    RETURN QUERY
    WITH RECURSIVE qr_chain AS (
        SELECT 
            q.qr_id,
            q.zone,
            q.status,
            q.created_at,
            0 as depth
        FROM qr_codes q
        WHERE q.qr_id = target_qr_id
        
        UNION ALL
        
        SELECT 
            q.qr_id,
            q.zone,
            q.status,
            q.created_at,
            qc.depth - 1
        FROM qr_codes q
        INNER JOIN qr_transitions qt ON q.qr_id = qt.from_qr_id
        INNER JOIN qr_chain qc ON qt.to_qr_id = qc.qr_id
    )
    SELECT qr_chain.qr_id, qr_chain.zone, qr_chain.status, qr_chain.created_at 
    FROM qr_chain 
    ORDER BY depth DESC;
END;
$$ LANGUAGE plpgsql;

-- Check if all siblings are recycled
CREATE OR REPLACE FUNCTION check_siblings_recycled(target_parent_batch_id TEXT)
RETURNS BOOLEAN AS $$
DECLARE
    total_children INTEGER;
    recycled_children INTEGER;
BEGIN
    SELECT COUNT(*) INTO total_children
    FROM batch_lineage
    WHERE parent_batch_id = target_parent_batch_id;
    
    SELECT COUNT(*) INTO recycled_children
    FROM batch_lineage bl
    INNER JOIN batches b ON bl.child_batch_id = b.batch_id
    WHERE bl.parent_batch_id = target_parent_batch_id
    AND b.status IN ('PROCESSING', 'QC', 'DISPATCHED', 'SOLD');
    
    RETURN total_children = recycled_children;
END;
$$ LANGUAGE plpgsql;
