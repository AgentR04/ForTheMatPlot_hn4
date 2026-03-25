async def init_database(db):
    """Initialize Neo4j constraints, indexes, and seed data"""
    
    # Constraints
    constraints = [
        "CREATE CONSTRAINT qr_unique IF NOT EXISTS FOR (q:QR) REQUIRE q.qr_id IS UNIQUE",
        "CREATE CONSTRAINT batch_unique IF NOT EXISTS FOR (b:Batch) REQUIRE b.batch_id IS UNIQUE",
        "CREATE CONSTRAINT vendor_unique IF NOT EXISTS FOR (v:Vendor) REQUIRE v.vendor_id IS UNIQUE",
        "CREATE CONSTRAINT worker_unique IF NOT EXISTS FOR (w:Worker) REQUIRE w.worker_id IS UNIQUE",
        "CREATE CONSTRAINT facility_unique IF NOT EXISTS FOR (f:Facility) REQUIRE f.facility_id IS UNIQUE",
        "CREATE CONSTRAINT event_unique IF NOT EXISTS FOR (e:ProcessEvent) REQUIRE e.event_id IS UNIQUE",
        "CREATE CONSTRAINT counter_unique IF NOT EXISTS FOR (c:Counter) REQUIRE c.name IS UNIQUE",
        "CREATE CONSTRAINT source_unique IF NOT EXISTS FOR (s:Source) REQUIRE s.source_id IS UNIQUE"
    ]
    
    for constraint in constraints:
        await db.execute_write(constraint)
    
    # Indexes
    indexes = [
        "CREATE INDEX qr_status IF NOT EXISTS FOR (q:QR) ON (q.status)",
        "CREATE INDEX qr_zone IF NOT EXISTS FOR (q:QR) ON (q.zone)",
        "CREATE INDEX batch_status IF NOT EXISTS FOR (b:Batch) ON (b.status)",
        "CREATE INDEX batch_material IF NOT EXISTS FOR (b:Batch) ON (b.material_type)",
        "CREATE INDEX event_type IF NOT EXISTS FOR (e:ProcessEvent) ON (e.event_type)",
        "CREATE INDEX event_timestamp IF NOT EXISTS FOR (e:ProcessEvent) ON (e.timestamp)"
    ]
    
    for index in indexes:
        await db.execute_write(index)
    
    # Seed data
    seed_query = """
    MERGE (v1:Vendor {vendor_id: 'V-001', name: 'Dharavi Scrap Collective', type: 'INDUSTRIAL', gps_lat: 19.0413, gps_lng: 72.8543})
    MERGE (v2:Vendor {vendor_id: 'V-002', name: 'Andheri Residential Zone', type: 'RESIDENTIAL', gps_lat: 19.1197, gps_lng: 72.8469})
    MERGE (w1:Worker {worker_id: 'W-001', name: 'Ravi Kumar', role: 'COLLECTOR'})
    MERGE (w2:Worker {worker_id: 'W-002', name: 'Sunita Patil', role: 'SEGREGATION_OPERATOR'})
    MERGE (w3:Worker {worker_id: 'W-003', name: 'Arjun Mehta', role: 'RECYCLING_OPERATOR'})
    MERGE (f1:Facility {facility_id: 'F-COL-001', type: 'COLLECTION_POINT', name: 'Dharavi Collection Hub', gps_lat: 19.0413, gps_lng: 72.8543, geo_fence_radius_m: 500})
    MERGE (f2:Facility {facility_id: 'F-SEG-001', type: 'SEGREGATION_SITE', name: 'Kurla Segregation Centre', gps_lat: 19.0728, gps_lng: 72.8826, geo_fence_radius_m: 300})
    MERGE (f3:Facility {facility_id: 'F-REC-001', type: 'RECYCLING_PLANT', name: 'Turbhe PET Recycling Plant', gps_lat: 19.0728, gps_lng: 73.0123, geo_fence_radius_m: 400})
    MERGE (f4:Facility {facility_id: 'F-REC-002', type: 'RECYCLING_PLANT', name: 'Taloja HDPE Plant', gps_lat: 19.0234, gps_lng: 73.0891, geo_fence_radius_m: 400})
    MERGE (f5:Facility {facility_id: 'F-PAR-001', type: 'PARTNER', name: 'Reliance Industries - Recycled Plastics', gps_lat: 19.0232, gps_lng: 73.0120, geo_fence_radius_m: 500})
    
    MERGE (s1:Source {source_id: 'DB-001', type: 'DUSTBIN', name: 'Dharavi Bin 12', gps_lat: 19.0422, gps_lng: 72.8553, geo_fence_radius_m: 100, created_at: datetime()})
    MERGE (s2:Source {source_id: 'DB-002', type: 'DUSTBIN', name: 'Kurla Market Bin', gps_lat: 19.0726, gps_lng: 72.8874, geo_fence_radius_m: 100, created_at: datetime()})
    MERGE (s3:Source {source_id: 'DB-003', type: 'DUSTBIN', name: 'Andheri Residential Bin 5', gps_lat: 19.1197, gps_lng: 72.8469, geo_fence_radius_m: 100, created_at: datetime()})
    
    MERGE (s1)-[:OWNED_BY]->(v1)
    MERGE (s2)-[:OWNED_BY]->(v1)
    MERGE (s3)-[:OWNED_BY]->(v2)
    """
    
    await db.execute_write(seed_query)
