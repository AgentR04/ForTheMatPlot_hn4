# CIRCULENS - Feature 1: End-to-End Traceability

Intelligent end-to-end traceability system for recycled materials. Every kilogram of waste is tracked from vendor handover through segregation and recycling to final sale, with a publicly accessible Material Passport.

## Stack

- **Frontend**: React (Vite) + Tailwind CSS
- **Backend**: FastAPI (Python)
- **Database**: Neo4j (Graph Database)
- **QR Generation**: qrcode[pil]

## Project Structure

```
circulens/
├── backend/
│   ├── main.py                 # FastAPI app with lifespan, CORS, routers
│   ├── .env                    # Neo4j connection config
│   ├── requirements.txt
│   ├── db/
│   │   ├── neo4j_client.py    # Async Neo4j driver
│   │   ├── init_db.py         # Constraints, indexes, seed data
│   │   └── queries.py         # Named Cypher queries
│   ├── api/v1/
│   │   ├── collection.py      # POST /collection
│   │   ├── scan.py            # POST /scan (universal)
│   │   ├── segregation.py     # POST /segregate
│   │   ├── recycling.py       # POST /recycling/complete
│   │   ├── product.py         # POST /product/ready
│   │   ├── dispatch.py        # POST /dispatch, POST /sale
│   │   └── trace.py           # GET /trace/{qr_id}, GET /passport/{batch_id}
│   ├── models/
│   │   └── schemas.py         # Pydantic v2 models
│   ├── utils/
│   │   ├── qr_generator.py    # QR PNG generation
│   │   ├── sequence.py        # Neo4j counter-based IDs
│   │   ├── geo_validator.py   # Haversine geo-fence check
│   │   ├── qr_validator.py    # QR status/zone validation
│   │   └── weight_validator.py # Loss % + anomaly detection
│   └── static/qr/             # Generated QR images
│
└── frontend/
    ├── src/
    │   ├── components/
    │   │   ├── Scanner.jsx           # Camera QR scanner
    │   │   ├── BatchTimeline.jsx     # Journey visualization
    │   │   ├── QRCard.jsx            # QR display with download
    │   │   └── AnomalyBadge.jsx      # Anomaly indicator
    │   ├── pages/
    │   │   ├── CollectionPage.jsx    # Create collection batch
    │   │   ├── SegregationPage.jsx   # Split batch by material
    │   │   ├── RecyclingPage.jsx     # Complete recycling
    │   │   ├── TracePage.jsx         # Scan & trace journey
    │   │   └── PassportPage.jsx      # Public passport view
    │   ├── api/
    │   │   ├── client.js             # Axios instance
    │   │   ├── collection.js
    │   │   ├── scan.js
    │   │   └── trace.js
    │   └── utils/
    │       ├── offlineQueue.js       # Offline scan queue
    │       └── qrDecoder.js          # QR payload decoder
    └── .env                          # API base URL

```

## QR Lifecycle

### Source QR (Physical Dustbin)
- Pre-printed on physical dustbins
- Permanent identifier (never retired)
- NOT a (:QR) node - it's a (:Source) entity
- Only valid at collection endpoint
- Format: `DB-XXX` (e.g., DB-001, DB-002)

### QR-A (Collection Zone)
- Born when Source QR is scanned at collection
- System-generated to track material lifecycle
- Travels with mixed batch through intake and segregation
- Stays ACTIVE through entire recycling process
- Retires when all child batches complete recycling
- Format: `QR-COLLECTION-YYYYMMDD-XXXX`

### QR-B/C (Segregated Zone)
- Born at segregation (one per material type)
- Links back to QR-A via `[:TRANSITIONS_TO]`
- Travels with specific material to recycling facility
- Retires when material batch completes recycling
- Format: `QR-SEGREGATED-YYYYMMDD-XXXX`

### QR-D (Recycled Product Zone)
- Born when recycled product is ready for dispatch
- Links back to segregated batch chain
- Travels through dispatch to manufacturing partner
- Retires when product is sold and passport is locked
- Format: `QR-PRODUCT-YYYYMMDD-XXXX`

## Graph Model

```cypher
(:Source) ← Physical dustbin QR (permanent)
(:Batch)-[:COLLECTED_FROM]->(:Source)
(:Source)-[:OWNED_BY]->(:Vendor)  # Optional
(:Batch)-[:HAS_QR]->(:QR)
(:Batch)-[:SPLIT_FROM]->(:Batch)
(:Batch)-[:ORIGINATES_FROM]->(:Batch)  # Always points to root
(:Batch)-[:HAS_EVENT]->(:ProcessEvent)
(:Batch)-[:PROCESSED_AT]->(:Facility)
(:QR)-[:TRANSITIONS_TO]->(:QR)
(:ProcessEvent)-[:SCANNED_WITH]->(:QR)
(:ProcessEvent)-[:PERFORMED_BY]->(:Worker)
(:ProcessEvent)-[:OCCURRED_AT]->(:Facility)
```

## Setup Instructions

### Backend

1. Install Neo4j and start the database
2. Navigate to `backend/` directory
3. Install dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Configure `.env` with Neo4j credentials
5. Run the server:
   ```bash
   uvicorn main:app --reload
   ```
6. Access API docs: http://localhost:8000/docs

### Frontend

1. Navigate to `frontend/` directory
2. Install dependencies:
   ```bash
   npm install
   ```
3. Configure `.env` with API base URL
4. Run development server:
   ```bash
   npm run dev
   ```
5. Access app: http://localhost:5173

## Testing the Flow

### 1. Create Collection Batch (Scan Dustbin QR)
- Go to Collection page
- Select source (dustbin) from dropdown or scan physical QR
- Fill in material type, weight
- System generates QR-A for tracking

### 2. Segregate Batch
- Go to Segregation page
- Scan QR-A
- Split by material types (PET, HDPE, etc.)
- Assign recycling facilities
- Generate QR-B/C for each material

### 3. Complete Recycling
- Go to Recycling page
- Scan QR-B or QR-C
- Enter output weight after processing
- System marks as QC complete
- QR-A auto-retires when all siblings done

### 4. Trace Journey
- Go to Trace page
- Scan any QR from any zone
- View complete journey with timeline
- See carbon savings, anomalies, QR chain

### 5. View Material Passport
- Public URL: `/passport/{batch_id}`
- No authentication required
- Print-friendly format
- Shows complete verified journey

## Key Features

- **Source QR System**: Physical dustbin QRs as permanent origin identifiers
- **Dual QR Model**: Source QRs for origin, System QRs for lifecycle tracking
- **Universal QR Scanning**: Any system QR from any zone works
- **Source QR Protection**: Dustbin QRs only valid at collection, rejected elsewhere
- **Automatic QR Retirement**: QR-A retires when all children complete
- **Geo-Fence Validation**: Anomaly flagging for out-of-bounds scans
- **Weight Loss Tracking**: Automatic loss % calculation with thresholds
- **Offline Queue**: Scans saved locally when offline, auto-sync on reconnect
- **Carbon Impact**: Automatic CO₂ savings calculation
- **Material Passport**: Public, verifiable journey documentation
- **Duplicate Prevention**: Same source can't create multiple batches per day

## Business Rules

- Source QRs (dustbin QRs) ONLY valid at `/collection` endpoint
- Source QRs are NOT (:QR) nodes - they're (:Source) entities
- Every batch MUST have `[:COLLECTED_FROM]->(:Source)`
- `passport_locked = true` → Reject any writes (423 Locked)
- QR `status = RETIRED` → Reject scans (410 Gone)
- `[:ORIGINATES_FROM]` must exist on every batch
- Loss % computed server-side only
- Total split weight ≤ parent weight at segregation
- Geo-fence violations flag anomalies but don't reject
- QR-A auto-retires when all children recycled

## API Endpoints

- `POST /api/v1/collection` - Create collection batch
- `POST /api/v1/scan` - Universal scan handler
- `POST /api/v1/segregate` - Split batch by material
- `POST /api/v1/recycling/complete` - Complete recycling
- `POST /api/v1/product/ready` - Create product batch
- `POST /api/v1/dispatch` - Dispatch product
- `POST /api/v1/sale` - Record sale and lock passport
- `GET /api/v1/trace/{qr_id}` - Trace complete journey
- `GET /api/v1/passport/{batch_id}` - Public passport

## Verification

After each operation, verify the graph in Neo4j Browser:

```cypher
# View complete traceability chain
MATCH (b:Batch)-[*1..3]-(n) RETURN b,n

# View source to batch relationships
MATCH (s:Source)<-[:COLLECTED_FROM]-(b:Batch)-[:HAS_QR]->(q:QR)
RETURN s, b, q

# View vendor ownership of sources
MATCH (v:Vendor)<-[:OWNED_BY]-(s:Source)
RETURN v, s
```

This visualizes the complete traceability chain from dustbin to product.

## License

Proprietary - CIRCULENS Project
