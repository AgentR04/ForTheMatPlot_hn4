# CIRCULENS AI-Integrated Workflow

## 🎯 Complete End-to-End Flow

### Stage 1: Collection (Garbage Collector)

**User Action:**
1. Garbage collector takes **PHOTO** of physical dustbin QR code
2. Speaks/types in natural language: *"Collected 15kg mixed waste from Dharavi bin"*

**AI Agent Processing:**
1. Receives photo + unstructured text input
2. Extracts QR code from photo → Gets `source_id` (e.g., DB-001)
3. Parses natural language:
   - Material type: "mixed waste" → `MIXED`
   - Weight: "15kg" → `15.0`
   - Location: "Dharavi" → Matches to facility
4. Gets GPS coordinates from device
5. Structures data into API format

**AI Agent Calls:**
```http
POST /api/v1/collection
{
  "source_id": "DB-001",           // From photo QR
  "worker_id": "W-001",            // From user context
  "facility_id": "F-COL-001",      // From location/text
  "material_type": "MIXED",        // Parsed from text
  "estimated_weight_kg": 15.0,     // Parsed from text
  "gps_lat": 19.0422,              // From device
  "gps_lng": 72.8553,              // From device
  "channel": "WHATSAPP",           // Or VOICE/APP
  "agent_id": "AI-GEMINI-001"      // AI identifier
}
```

**Backend Response:**
```json
{
  "batch_id": "B-20240325-0001",
  "qr_id": "QR-COLLECTION-20240325-0001",  // QR-A for tracking
  "qr_image_base64": "...",                 // New QR image
  "status": "ACTIVE"
}
```

**Result:** QR-A generated and sent to collector. Material travels with this QR to segregation center.

---

### Stage 2: Arrival at Segregation Center

**User Action:**
1. Worker scans QR-A (from collection)
2. Says: *"Material arrived at segregation center"*

**AI Agent Processing:**
1. Extracts QR-A ID from scan
2. Determines event type: `SEGREGATION_ENTRY`
3. Gets current location

**AI Agent Calls:**
```http
POST /api/v1/scan
{
  "qr_id": "QR-COLLECTION-20240325-0001",  // QR-A
  "worker_id": "W-002",
  "facility_id": "F-SEG-001",
  "scanned_weight_kg": 14.5,               // Actual weight on arrival
  "gps_lat": 19.0728,
  "gps_lng": 72.8826,
  "event_type": "SEGREGATION_ENTRY",
  "agent_id": "AI-GEMINI-001"
}
```

**Backend Response:**
```json
{
  "batch_id": "B-20240325-0001",
  "event_type": "SEGREGATION_ENTRY",
  "loss_pct": 3.3,                         // Weight loss calculated
  "anomaly_flag": false,
  "current_status": "INTAKE"
}
```

**Result:** System records arrival, calculates weight loss, updates batch status.

---

### Stage 3: Segregation Complete

**User Action:**
1. After segregation, worker says: *"Separated into 7kg PET and 6kg HDPE"*

**AI Agent Processing:**
1. Parses segregation data:
   - Material 1: PET, 7kg → Turbhe facility
   - Material 2: HDPE, 6kg → Taloja facility
2. Structures split data

**AI Agent Calls:**
```http
POST /api/v1/segregate
{
  "parent_qr_id": "QR-COLLECTION-20240325-0001",  // QR-A
  "worker_id": "W-002",
  "facility_id": "F-SEG-001",
  "splits": [
    {
      "material_type": "PET",
      "weight_kg": 7.0,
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
  "agent_id": "AI-GEMINI-001"
}
```

**Backend Response:**
```json
{
  "parent_batch_id": "B-20240325-0001",
  "children": [
    {
      "batch_id": "B-20240325-0002",
      "qr_id": "QR-SEGREGATED-20240325-0001",  // QR-B for PET
      "material_type": "PET",
      "weight_kg": 7.0,
      "qr_image_base64": "...",                 // New QR for PET batch
      "assigned_facility": "F-REC-001"
    },
    {
      "batch_id": "B-20240325-0003",
      "qr_id": "QR-SEGREGATED-20240325-0002",  // QR-C for HDPE
      "material_type": "HDPE",
      "weight_kg": 6.0,
      "qr_image_base64": "...",                 // New QR for HDPE batch
      "assigned_facility": "F-REC-002"
    }
  ]
}
```

**Result:** 
- QR-A retires (or stays active until all children complete)
- QR-B generated for PET batch → Travels to Turbhe
- QR-C generated for HDPE batch → Travels to Taloja

---

### Stage 4: Arrival at Recycling Center

**User Action:**
1. Worker at recycling center scans QR-B
2. Says: *"PET batch arrived for recycling"*

**AI Agent Processing:**
1. Extracts QR-B ID
2. Event type: `PROCESSING`

**AI Agent Calls:**
```http
POST /api/v1/scan
{
  "qr_id": "QR-SEGREGATED-20240325-0001",  // QR-B
  "worker_id": "W-003",
  "facility_id": "F-REC-001",
  "scanned_weight_kg": 6.8,
  "gps_lat": 19.0728,
  "gps_lng": 73.0123,
  "event_type": "PROCESSING",
  "agent_id": "AI-GEMINI-001"
}
```

**Result:** System records arrival at recycling center.

---

### Stage 5: Recycling Complete

**User Action:**
1. After recycling, worker says: *"Recycling done, output is 6.5kg"*

**AI Agent Processing:**
1. Parses output weight
2. Calls recycling complete endpoint

**AI Agent Calls:**
```http
POST /api/v1/recycling/complete
{
  "qr_id": "QR-SEGREGATED-20240325-0001",  // QR-B
  "worker_id": "W-003",
  "facility_id": "F-REC-001",
  "output_weight_kg": 6.5,
  "gps_lat": 19.0728,
  "gps_lng": 73.0123,
  "agent_id": "AI-GEMINI-001"
}
```

**Backend Response:**
```json
{
  "batch_id": "B-20240325-0002",
  "qr_id": "QR-SEGREGATED-20240325-0001",
  "status": "QC",
  "loss_pct": 4.3,
  "parent_qr_retired": true,               // QR-A retired if all siblings done
  "parent_qr_id": "QR-COLLECTION-20240325-0001"
}
```

**Result:** 
- QR-B retires
- Batch marked as QC complete
- If all sibling batches complete, QR-A also retires

---

### Stage 6: Product Ready for Sale

**User Action:**
1. Worker says: *"Created 13kg of recycled PET pellets from batches B-002 and B-003"*

**AI Agent Processing:**
1. Parses product details
2. Links to source batches

**AI Agent Calls:**
```http
POST /api/v1/product/ready
{
  "source_batch_ids": ["B-20240325-0002", "B-20240325-0003"],
  "worker_id": "W-003",
  "facility_id": "F-REC-001",
  "product_weight_kg": 13.0,
  "product_type": "Recycled PET Pellets",
  "gps_lat": 19.0728,
  "gps_lng": 73.0123,
  "agent_id": "AI-GEMINI-001"
}
```

**Backend Response:**
```json
{
  "batch_id": "B-20240325-0004",
  "qr_id": "QR-PRODUCT-20240325-0001",     // QR-D for product
  "qr_image_base64": "...",                 // New QR for product
  "product_type": "Recycled PET Pellets",
  "product_weight_kg": 13.0,
  "passport_url": "/passport/B-20240325-0004"
}
```

**Result:** QR-D generated for recycled product.

---

### Stage 7: Product Sold to Buyer

**User Action:**
1. Worker says: *"Sold to Reliance Industries"*

**AI Agent Processing:**
1. Identifies buyer/partner
2. Calls sale endpoint

**AI Agent Calls:**
```http
POST /api/v1/sale
{
  "qr_id": "QR-PRODUCT-20240325-0001",     // QR-D
  "worker_id": "W-003",
  "facility_id": "F-PAR-001",
  "partner_id": "F-PAR-001",
  "gps_lat": 19.0232,
  "gps_lng": 73.0120,
  "agent_id": "AI-GEMINI-001"
}
```

**Backend Response:**
```json
{
  "batch_id": "B-20240325-0004",
  "qr_id": "QR-PRODUCT-20240325-0001",
  "status": "SOLD",
  "passport_locked": true,                  // Passport finalized
  "carbon_saved_kg": 27.3,
  "passport_url": "/passport/B-20240325-0004",
  "timestamp": "2024-03-25T18:45:00Z"
}
```

**Result:** 
- QR-D retires
- Material Passport locked (immutable)
- Journey complete

---

## 🤖 AI Agent Responsibilities

### Input Processing
- **Photo Recognition**: Extract QR codes from images
- **Natural Language Understanding**: Parse unstructured text/voice
- **Context Awareness**: Remember user identity, location, previous interactions
- **Data Extraction**: Convert "15kg mixed waste" → structured JSON

### API Integration
- **Endpoint Selection**: Choose correct API based on context
- **Data Structuring**: Format data according to API schema
- **Error Handling**: Retry on failures, explain errors to user
- **Response Interpretation**: Convert API responses to user-friendly messages

### User Interaction
- **Conversational**: Accept input via WhatsApp, voice, or app
- **Confirmation**: Ask for clarification when uncertain
- **Feedback**: Inform user of success/failure
- **Guidance**: Suggest next steps in workflow

---

## 📱 Supported Channels

1. **WhatsApp**: Photo + text message
2. **Voice**: Speech-to-text + QR scan
3. **Mobile App**: Camera + form input
4. **Manual**: Direct form entry (fallback)

---

## 🔍 Tracking at Each Stage

| Stage | QR Used | Event Type | New QR Generated |
|-------|---------|------------|------------------|
| Collection | Dustbin QR (DB-001) | INTAKE | QR-A (tracking) |
| Segregation Entry | QR-A | SEGREGATION_ENTRY | - |
| Segregation Complete | QR-A | SEGREGATION_COMPLETE | QR-B, QR-C (per material) |
| Recycling Entry | QR-B/C | PROCESSING | - |
| Recycling Complete | QR-B/C | QC | - |
| Product Ready | - | - | QR-D (product) |
| Sale | QR-D | SALE | - |

---

## 🎯 Key Principles

1. **AI Extracts, Backend Validates**: AI parses input, backend enforces rules
2. **Every Stage Tracked**: Scan at arrival, scan at completion
3. **New QR at Key Points**: Collection → QR-A, Segregation → QR-B/C, Product → QR-D
4. **Immutable History**: All events logged, passport locked at sale
5. **Agent Accountability**: Every AI action logged with `agent_id`

---

## 🚀 Next Steps for Full AI Integration

1. **Connect to Gemini API**: For photo recognition and NLP
2. **Implement OCR**: Extract QR codes from photos
3. **Add Voice Input**: Speech-to-text processing
4. **WhatsApp Integration**: Bot for conversational interface
5. **Context Management**: Remember user sessions
6. **Error Recovery**: Handle ambiguous inputs gracefully
