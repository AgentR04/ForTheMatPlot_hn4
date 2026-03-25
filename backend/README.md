# CIRCULENS Backend

End-to-end traceability system for recycled materials - FastAPI + Neo4j

## Setup

1. Install dependencies:
```bash
pip install -r requirements.txt
```

2. Configure Neo4j connection in `.env`:
```
NEO4J_URI=bolt://localhost:7687
NEO4J_USER=neo4j
NEO4J_PASSWORD=your_password
```

3. Run the server:
```bash
uvicorn main:app --reload
```

4. Access API docs at: http://localhost:8000/docs

## Testing the Flow

### 1. Create Collection (Scan Dustbin QR)
```bash
curl -X POST http://localhost:8000/api/v1/collection \
  -H "Content-Type: application/json" \
  -d '{
    "source_id": "DB-001",
    "worker_id": "W-001",
    "facility_id": "F-COL-001",
    "material_type": "PET",
    "estimated_weight_kg": 12.5,
    "gps_lat": 19.0760,
    "gps_lng": 72.8777,
    "channel": "QR_SCAN"
  }'
```

### 2. Segregate Batch (QR-B/C)
```bash
curl -X POST http://localhost:8000/api/v1/segregate \
  -H "Content-Type: application/json" \
  -d '{
    "parent_qr_id": "QR-COLLECTION-20240325-0001",
    "worker_id": "W-002",
    "facility_id": "F-SEG-001",
    "splits": [
      {
        "material_type": "PET",
        "weight_kg": 7.2,
        "recycling_facility_id": "F-REC-001"
      },
      {
        "material_type": "HDPE",
        "weight_kg": 4.1,
        "recycling_facility_id": "F-REC-002"
      }
    ],
    "gps_lat": 19.0728,
    "gps_lng": 72.8826
  }'
```

### 3. Complete Recycling
```bash
curl -X POST http://localhost:8000/api/v1/recycling/complete \
  -H "Content-Type: application/json" \
  -d '{
    "qr_id": "QR-SEGREGATED-20240325-0001",
    "worker_id": "W-003",
    "facility_id": "F-REC-001",
    "output_weight_kg": 6.8,
    "gps_lat": 19.0728,
    "gps_lng": 73.0123
  }'
```

### 4. Trace Any QR
```bash
curl http://localhost:8000/api/v1/trace/QR-COLLECTION-20240325-0001
```

## Verify in Neo4j Browser

After each step, run this query to visualize the graph:
```cypher
MATCH (b:Batch)-[*1..3]-(n) RETURN b,n
```

## Key Endpoints

- POST `/api/v1/collection` - Create collection batch
- POST `/api/v1/scan` - Universal scan handler
- POST `/api/v1/segregate` - Split batch by material
- POST `/api/v1/recycling/complete` - Complete recycling
- POST `/api/v1/product/ready` - Create product batch
- POST `/api/v1/dispatch` - Dispatch product
- POST `/api/v1/sale` - Record sale and lock passport
- GET `/api/v1/trace/{qr_id}` - Trace complete journey
- GET `/api/v1/passport/{batch_id}` - Public passport view
