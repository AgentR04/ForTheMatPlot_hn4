# CIRCULENS AI Integration Contract

## 🎯 Purpose

This document defines the **mandatory** integration contract between:
- **CIRCULENS Traceability Engine** (FastAPI + PostgreSQL)
- **Conversational AI System** (Gemini + Partner)

## 🔒 Core Principle (NON-NEGOTIABLE)

```
AI suggests. Backend decides. Database stores.
```

**All lifecycle state changes MUST go through FastAPI endpoints.**
**NEVER write directly to PostgreSQL from AI.**

## 📋 API Endpoints (AI Must Use These)

### 1. Collection (Source QR Scan)

**Endpoint**: `POST /api/v1/collection`

**When**: User scans physical dustbin QR via WhatsApp/App

**Request**:
```json
{
  "source_id": "DB-001",
  "worker_id": "W-001",
  "facility_id": "F-COL-001",
  "material_type": "MIXED",
  "estimated_weight_kg": 15.0,
  "gps_lat": 19.0422,
  "gps_lng": 72.8553,
  "channel": "WHATSAPP",
  "agent_id": "AI-001"
}
```

**Response**:
```json
{
  "batch_id": "B-20240325-0001",
  "qr_id": "QR-COLLECTION-20240325-0001",
  "qr_image_base64": "...",
  "status": "ACTIVE",
  "created_at": "2024-03-25T10:30:00Z"
}
```

**AI Responsibilities**:
- Extract source_id from user's QR scan
- Infer worker_id from user context
- Determine facility_id from GPS
- Parse material_type from conversation
- Estimate weight from user input
- Set channel = "WHATSAPP"
- Include agent_id for tracking

---

### 2. Scan Event

**Endpoint**: `POST /api/v1/scan`

**When**: Material scanned at any stage (intake, segregation entry, etc.)

**Request**:
```json
{
  "qr_id": "QR-COLLECTION-20240325-0001",
  "worker_id": "W-002",
  "facility_id": "F-SEG-001",
  "scanned_weight_kg": 14.5,
  "gps_lat": 19.0728,
  "gps_lng": 72.8826,
  "event_type": "SEGREGATION_ENTRY",
  "agent_id": "AI-001"
}
```

**Response**:
```json
{
  "batch_id": "B-20240325-0001",
  "event_type": "SEGREGATION_ENTRY",
  "loss_pct": 3.3,
  "anomaly_flag": false,
  "current_status": "INTAKE",
  "geo_fence_passed": true,
  "distance_from_facility_m": 45.2
}
```

**AI Responsibilities**:
- Extract qr_id from scan
- Validate event_type matches current stage
- Parse weight from user input
- Include GPS coordinates

---

### 3. Segregation Split

**Endpoint**: `POST /api/v1/segregate`

**When**: Mixed batch split by material type

**Request**:
```json
{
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
      "weight_kg": 6.0,
      "recycling_facility_id": "F-REC-002"
    }
  ],
  "gps_lat": 19.0728,
  "gps_lng": 72.8826,
  "agent_id": "AI-001"
}
```

**Response**:
```json
{
  "parent_batch_id": "B-20240325-0001",
  "children": [
    {
      "batch_id": "B-20240325-0002",
      "qr_id": "QR-SEGREGATED-20240325-0001",
      "material_type": "PET",
      "weight_kg": 7.2,
      "qr_image_base64": "...",
      "assigned_facility": "F-REC-001"
    },
    {
      "batch_id": "B-20240325-0003",
      "qr_id": "QR-SEGREGATED-20240325-0002",
      "material_type": "HDPE",
      "weight_kg": 6.0,
      "qr_image_base64": "...",
      "assigned_facility": "F-REC-002"
    }
  ]
}
```

**AI Responsibilities**:
- Parse material types from conversation
- Extract weights per material
- Assign appropriate recycling facilities
- Validate total weight ≤ parent weight

---

### 4. Recycling Complete

**Endpoint**: `POST /api/v1/recycling/complete`

**When**: Material batch completes recycling process

**Request**:
```json
{
  "qr_id": "QR-SEGREGATED-20240325-0001",
  "worker_id": "W-003",
  "facility_id": "F-REC-001",
  "output_weight_kg": 6.8,
  "gps_lat": 19.0728,
  "gps_lng": 73.0123,
  "agent_id": "AI-001"
}
```

**Response**:
```json
{
  "batch_id": "B-20240325-0002",
  "qr_id": "QR-SEGREGATED-20240325-0001",
  "status": "QC",
  "loss_pct": 5.6,
  "anomaly_flag": false,
  "parent_qr_retired": false,
  "parent_qr_id": null
}
```

**AI Responsibilities**:
- Extract QR from scan
- Parse output weight
- Handle parent QR retirement notification

---

### 5. Product Ready

**Endpoint**: `POST /api/v1/product/ready`

**When**: Recycled product ready for dispatch

**Request**:
```json
{
  "source_batch_ids": ["B-20240325-0002", "B-20240325-0003"],
  "worker_id": "W-003",
  "facility_id": "F-REC-001",
  "product_weight_kg": 13.0,
  "product_type": "Recycled PET Pellets",
  "gps_lat": 19.0728,
  "gps_lng": 73.0123,
  "agent_id": "AI-001"
}
```

**Response**:
```json
{
  "batch_id": "B-20240325-0004",
  "qr_id": "QR-PRODUCT-20240325-0001",
  "qr_image_base64": "...",
  "product_type": "Recycled PET Pellets",
  "product_weight_kg": 13.0,
  "passport_url": "circulens.app/passport/B-20240325-0004"
}
```

---

### 6. Dispatch

**Endpoint**: `POST /api/v1/dispatch`

**When**: Product dispatched to partner

**Request**:
```json
{
  "qr_id": "QR-PRODUCT-20240325-0001",
  "worker_id": "W-003",
  "facility_id": "F-REC-001",
  "gps_lat": 19.0728,
  "gps_lng": 73.0123,
  "agent_id": "AI-001"
}
```

---

### 7. Sale

**Endpoint**: `POST /api/v1/sale`

**When**: Product sold to manufacturing partner

**Request**:
```json
{
  "qr_id": "QR-PRODUCT-20240325-0001",
  "worker_id": "W-003",
  "facility_id": "F-PAR-001",
  "partner_id": "F-PAR-001",
  "gps_lat": 19.0232,
  "gps_lng": 73.0120,
  "agent_id": "AI-001"
}
```

**Response**:
```json
{
  "batch_id": "B-20240325-0004",
  "qr_id": "QR-PRODUCT-20240325-0001",
  "status": "SOLD",
  "passport_locked": true,
  "carbon_saved_kg": 27.3,
  "passport_url": "circulens.app/passport/B-20240325-0004",
  "timestamp": "2024-03-25T18:45:00Z"
}
```

---

### 8. Trace (Read-Only)

**Endpoint**: `GET /api/v1/trace/{qr_id}`

**When**: User wants to see material journey

**Response**:
```json
{
  "qr_id": "QR-PRODUCT-20240325-0001",
  "current_zone": "RECYCLED_PRODUCT",
  "qr_status": "ACTIVE",
  "root_batch": {
    "batch_id": "B-20240325-0001",
    "source": {
      "source_id": "DB-001",
      "name": "Dharavi Bin 12"
    },
    "vendor": {
      "vendor_id": "V-001",
      "name": "Dharavi Scrap Collective"
    },
    "collected_at": "2024-03-25T10:30:00Z"
  },
  "current_batch": {
    "batch_id": "B-20240325-0004",
    "material_type": "Recycled PET Pellets",
    "current_weight_kg": 13.0,
    "status": "DISPATCHED"
  },
  "journey": [...],
  "qr_chain": [...],
  "carbon_saved_kg": 27.3,
  "passport_url": "circulens.app/passport/B-20240325-0004"
}
```

---

## 🔍 Agent Traces (Mandatory Logging)

Every API call from AI is automatically logged to `agent_traces` table:

```sql
SELECT * FROM agent_traces WHERE agent_id = 'AI-001';
```

**Logged Data**:
- `agent_id`: AI system identifier
- `action`: Endpoint called (e.g., "COLLECTION_CREATE")
- `input_payload`: Original request from AI
- `resolved_payload`: Backend response
- `status`: SUCCESS | FAILED | PENDING
- `error_message`: If failed
- `batch_id`: Associated batch
- `created_at`: Timestamp

**Purpose**:
- Audit trail for all AI actions
- Debug AI integration issues
- Track AI performance
- Compliance and accountability

---

## 🔒 Business Rules (Backend Enforces)

### Rule 1: Passport Lock
```
IF batch.passport_locked = TRUE
THEN reject all updates
RETURN 423 Locked
```

### Rule 2: Source QR Protection
```
IF qr_id IN (SELECT source_id FROM sources)
AND endpoint != /collection
THEN reject
RETURN 400 "Source QRs only valid at collection"
```

### Rule 3: Weight Validation
```
IF sum(split_weights) > parent.current_weight_kg * 1.05
THEN reject
RETURN 400 "Split weights exceed parent"
```

### Rule 4: Lineage Integrity
```
FOR EVERY batch
MUST HAVE root_batch_id IN batch_lineage
```

### Rule 5: Idempotency
```
IF duplicate request detected
THEN return existing result
DO NOT create duplicate batch
```

### Rule 6: QR Status
```
IF qr.status = RETIRED
THEN reject scan
RETURN 410 "QR retired"
```

---

## ⚠️ Integration Risks (Avoid These)

### ❌ Risk 1: Direct DB Writes
```python
# WRONG - Never do this from AI
await db.execute("INSERT INTO batches ...")
```

```python
# CORRECT - Always use API
response = await httpx.post("/api/v1/collection", json=data)
```

### ❌ Risk 2: Batch ID Generation
```python
# WRONG - AI generates IDs
batch_id = f"B-{datetime.now():%Y%m%d}-{random.randint(1000, 9999)}"
```

```python
# CORRECT - Backend generates IDs
response = await api.post("/collection", ...)
batch_id = response.json()["batch_id"]
```

### ❌ Risk 3: Missing Lineage
```python
# WRONG - Create batch without lineage
INSERT INTO batches (...) VALUES (...)
# Missing: INSERT INTO batch_lineage
```

```python
# CORRECT - API handles lineage automatically
await api.post("/segregate", ...)  # Lineage created automatically
```

### ❌ Risk 4: Partial Failures
```python
# WRONG - No transaction
create_batch()
create_qr()  # Fails - orphan batch!
```

```python
# CORRECT - API uses transactions
await api.post("/collection", ...)  # All-or-nothing
```

---

## 🧩 Integration Architecture

```
User (WhatsApp / App)
         ↓
Conversational AI (Gemini)
    ↓ (extracts structured data)
    ↓ (validates inputs)
    ↓ (calls API)
         ↓
FastAPI Backend (CIRCULENS)
    ↓ (enforces business rules)
    ↓ (validates data)
    ↓ (manages transactions)
         ↓
PostgreSQL (Neon DB)
    ↓ (stores state)
    ↓ (maintains lineage)
```

---

## 📝 AI Responsibilities

### Input Extraction
- Parse user messages for structured data
- Extract QR IDs from scans
- Infer worker/facility from context
- Validate material types
- Parse weights and measurements

### Context Management
- Track conversation state
- Remember previous scans
- Handle multi-step workflows
- Provide user feedback

### Error Handling
- Catch API errors
- Translate technical errors to user-friendly messages
- Suggest corrections
- Retry failed requests

### Validation
- Pre-validate inputs before API calls
- Check required fields
- Validate data types
- Confirm with user before submission

---

## 📝 Backend Responsibilities

### Business Logic
- Enforce all business rules
- Validate all inputs
- Manage transactions
- Generate IDs

### Data Integrity
- Maintain lineage
- Update weights
- Retire QRs
- Lock passports

### Audit Trail
- Log all agent actions
- Track state changes
- Record anomalies
- Generate reports

### Response
- Return structured data
- Include error details
- Provide next steps
- Generate QR images

---

## 🧪 Testing Contract

### AI Team Tests
```python
# Test 1: Collection flow
response = await api.post("/collection", json={
    "source_id": "DB-001",
    "worker_id": "W-001",
    "facility_id": "F-COL-001",
    "material_type": "MIXED",
    "estimated_weight_kg": 15.0,
    "gps_lat": 19.0422,
    "gps_lng": 72.8553,
    "channel": "WHATSAPP",
    "agent_id": "AI-TEST-001"
})
assert response.status_code == 200
assert "batch_id" in response.json()

# Test 2: Check agent trace
traces = await db.fetch("SELECT * FROM agent_traces WHERE agent_id = 'AI-TEST-001'")
assert len(traces) == 1
assert traces[0]["status"] == "SUCCESS"
```

### Backend Team Tests
```python
# Test 1: Reject direct DB write simulation
# (AI should never reach DB directly)

# Test 2: Validate agent_id logging
response = await client.post("/collection", json={...})
trace = await db.fetchrow("SELECT * FROM agent_traces ORDER BY created_at DESC LIMIT 1")
assert trace["agent_id"] == request.agent_id

# Test 3: Idempotency
response1 = await client.post("/collection", json={...})
response2 = await client.post("/collection", json={...})  # Same data
assert response1.json()["batch_id"] == response2.json()["batch_id"]
```

---

## 🚀 Deployment Checklist

### AI Team
- [ ] Implement API client with retry logic
- [ ] Add agent_id to all requests
- [ ] Handle all error codes (400, 404, 410, 423)
- [ ] Test full flow end-to-end
- [ ] Implement offline queue
- [ ] Add logging for debugging

### Backend Team
- [ ] Deploy PostgreSQL schema
- [ ] Enable agent_traces logging
- [ ] Add agent_id to request models
- [ ] Test recursive queries
- [ ] Monitor performance
- [ ] Set up alerts

### Joint Testing
- [ ] Test collection → segregation → recycling flow
- [ ] Verify agent_traces logging
- [ ] Test error scenarios
- [ ] Load test with concurrent requests
- [ ] Verify data consistency
- [ ] Test rollback scenarios

---

## 📞 Support & Escalation

### AI Team Issues
- API errors → Check agent_traces table
- Validation failures → Review request payload
- Timeout → Check database performance

### Backend Team Issues
- Data inconsistency → Check batch_lineage
- Performance → Review query plans
- Deadlocks → Check transaction isolation

### Joint Issues
- Integration bugs → Review agent_traces + API logs
- Data flow → Trace batch_id through system
- Performance → Profile end-to-end latency

---

## 🎯 Success Criteria

✅ All AI calls go through API endpoints
✅ No direct database writes from AI
✅ All actions logged to agent_traces
✅ Lineage maintained correctly
✅ QR lifecycle works end-to-end
✅ Error handling robust
✅ Performance acceptable (<500ms per request)
✅ Data consistency maintained

---

## 📄 Contract Version

**Version**: 1.0
**Date**: 2024-03-25
**Status**: Active

This contract is binding for both teams. Any changes require mutual agreement and version update.
