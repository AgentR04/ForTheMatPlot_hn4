# CIRCULENS - End-to-End Traceability System for Recycled Materials

A complete waste management and recycling traceability system that tracks materials from collection through segregation, recycling, and final sale. Built with FastAPI (Python) backend and React (Vite) frontend.

## 🌟 Features

### Complete Material Journey Tracking
- **Collection**: Log bin collections with GPS coordinates and worker information
- **Segregation**: Receive garbage at segregation sites and create child batches by material type
- **Recycling**: Receive child batches and create recycled products
- **Sale**: Record product sales with buyer information
- **Traceability**: View complete end-to-end journey from collection to sale

### QR Code System
- Automatic QR code generation for each batch
- QR types: 'S' (Segregation), 'R' (Recycling)
- Multiple input modes: Camera, Upload, Manual entry
- Real-time QR scanning using html5-qrcode library

### Database Features
- PostgreSQL (Neon) database with complete schema
- Batch lineage tracking (parent-child relationships)
- Event logging for all major actions
- GPS location tracking
- Material type classification (PET, HDPE, MIXED, EWASTE, OIL, CARDBOARD)

## 🏗️ Architecture

```
CIRCULENS/
├── backend/                      # FastAPI Python backend
│   ├── services/                 # API endpoints & services
│   │   ├── collection.py         # Collection event logging
│   │   ├── segregation.py        # Segregation operations
│   │   ├── recycling.py          # Recycling operations
│   │   ├── trace.py              # Sale recording & tracking
│   │   ├── database.py           # Database client
│   │   ├── whatsapp_service.py   # WhatsApp integration
│   │   └── call_service.py       # Call handling
│   ├── scripts/                  # Maintenance & utility scripts
│   │   ├── setup/                # Setup scripts
│   │   ├── maintenance/          # Maintenance scripts
│   │   └── dev/                  # Development scripts
│   ├── utils/                    # Utilities (QR generation, validators)
│   ├── static/qr/                # Generated QR code images
│   └── main.py                   # FastAPI application
│
└── frontend/                     # React + Vite frontend
    ├── src/
    │   ├── pages/                # Page components
    │   │   ├── CollectionPage.jsx
    │   │   ├── SegregationPage.jsx
    │   │   ├── RecyclingPage.jsx
    │   │   └── TracePage.jsx
    │   └── App.jsx               # Main app with routing
    └── package.json
```

## 🚀 Quick Start

### Prerequisites
- Python 3.11+
- Node.js 18+
- PostgreSQL database (Neon recommended)

### Backend Setup

1. **Navigate to backend directory**
```bash
cd backend
```

2. **Create virtual environment**
```bash
python -m venv venv
venv\Scripts\activate  # Windows
source venv/bin/activate  # Linux/Mac
```

3. **Install dependencies**
```bash
pip install -r requirements.txt
```

4. **Configure environment**
Create `.env` file:
```env
DATABASE_URL=postgresql://user:password@host/database
```

5. **Run database migrations**
```bash
python scripts/setup/run_migration.py
```

6. **Start backend server**
```bash
uvicorn main:app --reload --port 8000
```

Backend will be available at: http://localhost:8000

### Frontend Setup

1. **Navigate to frontend directory**
```bash
cd frontend
```

2. **Install dependencies**
```bash
npm install
```

3. **Start development server**
```bash
npm run dev
```

Frontend will be available at: http://localhost:5174

## 📖 User Guide

### 1. Collection Page
**Purpose**: Log bin collections from vendors

**Steps**:
1. Go to Collection page
2. Choose input mode: Camera / Upload / Manual
3. Scan or enter bin ID (e.g., `BIN-TEST-001`)
4. Enter worker ID and vendor ID
5. GPS coordinates are captured automatically
6. Click "Log Collection Event"

**Output**: Collection event logged in database

---

### 2. Segregation Page

#### Feature 1: Receive Garbage at Segregation Site
**Purpose**: Acknowledge receipt of collected bins

**Steps**:
1. Go to Segregation page → "Receive Garbage" tab
2. Scan or enter bin ID
3. Enter employee ID
4. Click "Acknowledge Receipt"

**Output**: Receipt logged with timestamp and employee info

#### Feature 2: Create Child Batches
**Purpose**: Split mixed waste into material-specific batches

**Steps**:
1. Go to "Create Child Batches" tab
2. Enter parent batch ID (can be bin ID)
3. Add materials with weights:
   - PET, HDPE, MIXED, EWASTE, OIL, CARDBOARD
4. Click "Complete Segregation & Generate QR Codes"

**Output**: 
- New child batch created for each material
- QR codes generated (Type: 'S')
- Batch lineage recorded
- QR images displayed (200x200px)

---

### 3. Recycling Page

#### Feature 1: Receive Child Batches at Recycling Site
**Purpose**: Acknowledge receipt of segregated batches

**Steps**:
1. Go to Recycling page → "Receive Child Batches" tab
2. Scan or enter child batch ID (from segregation)
3. Enter employee ID
4. Click "Acknowledge Receipt"

**Output**: Receipt logged at recycling site

#### Feature 2: Create Recycled Products
**Purpose**: Convert child batches into recycled products

**Steps**:
1. Go to "Create Recycled Products" tab
2. Enter parent batch ID (child batch from segregation)
3. Add products with:
   - Product name (e.g., "Recycled Pellets")
   - Product type (material)
   - Weight in kg
4. Click "Complete Recycling & Generate QR Codes"

**Output**:
- New recycled product batches created
- QR codes generated (Type: 'R')
- Product lineage recorded
- QR images displayed

---

### 4. Trace Page

#### Feature 1: Record Sale
**Purpose**: Record sale of recycled products

**Steps**:
1. Go to Trace page → "Record Sale" tab
2. Scan or enter recycled product batch ID
3. Enter:
   - Buyer name
   - Weight (kg)
   - Price ($)
   - Employee ID
4. Click "Record Sale"

**Output**: Sale information stored in database

#### Feature 2: View End-to-End Tracking
**Purpose**: View complete material journey

**Steps**:
1. Go to "View Tracking" tab
2. Enter any batch ID (bin, child batch, or recycled product)
3. Click "View Tracking"

**Output**: Complete journey flowchart showing:
1. **Collection** - Bin scan with GPS location
2. **Segregation Receipt** - Received at segregation site
3. **Child Batch Created** - Material-specific batch
4. **Recycling Receipt** - Received at recycling site
5. **Recycled Product Created** - Final product
6. **Sale** - Sold to buyer with price

---

## 🗄️ Database Schema

### Core Tables

**batches**
- `batch_id` (PK): Unique batch identifier
- `parent_batch_id`: Parent batch reference
- `material_type`: PET, HDPE, MIXED, etc.
- `status`: COLLECTED, SEGREGATED, RECYCLED
- `intake_weight`: Weight in kg
- `created_at`: Timestamp

**qr_registry**
- `qr_id` (PK): UUID for QR code
- `batch_id`: Associated batch
- `qr_type`: 'S' (Segregation) or 'R' (Recycling)
- `status`: ACTIVE, INACTIVE
- `received_at_segregation`: Receipt timestamp
- `received_at_recycling`: Receipt timestamp
- `sold_at`: Sale timestamp
- `sold_to_buyer`: Buyer name
- `sold_weight_kg`: Sale weight
- `sold_price`: Sale price

**batch_lineage**
- `parent_batch_id`: Parent batch
- `child_batch_id`: Child batch
- `split_reason`: Reason for split
- `split_weight_kg`: Weight of child
- `created_at`: Timestamp

**collection_events**
- `bin_id`: Bin identifier
- `worker_id`: Worker who collected
- `vendor_id`: Vendor information
- `gps_lat`, `gps_lng`: GPS coordinates
- `timestamp`: Collection time
- `channel`: Collection method

**batch_events**
- `event_id` (PK): Event identifier
- `batch_id`: Associated batch
- `event_type`: SEGREGATION, RECYCLING, SALE
- `metadata`: JSON event details
- `created_at`: Timestamp

## 🔧 API Endpoints

### Collection
- `POST /api/collection` - Log collection event

### Segregation
- `POST /api/segregation/receive` - Acknowledge receipt
- `POST /api/segregation/process` - Create child batches

### Recycling
- `POST /api/recycling/receive` - Acknowledge receipt
- `POST /api/recycling/process` - Create recycled products

### Trace
- `POST /api/trace/sale` - Record sale
- `GET /api/trace/{batch_id}` - Get tracking history
- `GET /api/trace/list-batches` - List all batches (debug)

### Health
- `GET /health` - Health check
- `GET /` - API information

## 🧪 Testing

### Generate Test QR Code
```bash
cd backend
python scripts/dev/generate_test_qr.py
```

This creates `backend/static/qr/TEST_BIN_QR.png` with bin ID: `BIN-TEST-001`

### Complete Test Flow
1. **Collection**: Upload TEST_BIN_QR.png or enter `BIN-TEST-001`
2. **Segregation**: Receive bin, then create child batches (PET: 10kg)
3. **Recycling**: Receive PET batch, create product (Pellets: 8kg)
4. **Trace**: Record sale (Buyer: ABC, Price: $100), view tracking

## 🛠️ Maintenance Scripts

### Setup Scripts (`backend/scripts/setup/`)
- `run_migration.py` - Run database migrations (required for initial setup)

### Maintenance Scripts (`backend/scripts/maintenance/`)
- `diagnose_database.py` - Check database health and integrity
- `verify_and_fix_qr_data.py` - Fix QR-batch mismatches and missing data

### Development Scripts (`backend/scripts/dev/`)
- `generate_test_qr.py` - Generate test QR codes for testing

**Usage examples**:
```bash
# Run migration (first time setup)
python scripts/setup/run_migration.py

# Diagnose database issues
python scripts/maintenance/diagnose_database.py

# Fix QR data problems
python scripts/maintenance/verify_and_fix_qr_data.py

# Generate test QR
python scripts/dev/generate_test_qr.py
```

## 📊 Material Types

- **PET** - Polyethylene Terephthalate (plastic bottles)
- **HDPE** - High-Density Polyethylene (milk jugs, detergent bottles)
- **MIXED** - Mixed recyclables
- **EWASTE** - Electronic waste
- **OIL** - Used oil
- **CARDBOARD** - Cardboard and paper

## 🔐 Security Notes

- All GPS coordinates are captured automatically
- Employee IDs track all actions
- Timestamps recorded for all events
- QR codes use UUID for uniqueness
- Database uses PostgreSQL with proper constraints

## 🐛 Troubleshooting

### Backend won't start
- Check DATABASE_URL in `.env`
- Verify PostgreSQL is running
- Run migrations: `python scripts/setup/run_migration.py`

### Frontend won't start
- Delete `node_modules` and run `npm install`
- Check if port 5174 is available
- Clear browser cache

### QR codes not scanning
- Ensure html5-qrcode library is installed
- Check camera permissions in browser
- Try manual entry mode

### Tracking shows missing stages
- Verify all steps were completed in order
- Check database with `python scripts/maintenance/diagnose_database.py`
- Ensure receipt steps were not skipped

### Batch not found errors
- Use exact batch ID from previous step
- Check batch exists: `GET /api/trace/list-batches`
- Run `python scripts/maintenance/verify_and_fix_qr_data.py`

## 📝 License

This project is proprietary software for waste management and recycling traceability.

## � Support

For issues or questions, please check:
1. This README
2. API documentation at http://localhost:8000/docs
3. Database diagnostic tools in `backend/scripts/`

---

**Built with ❤️ for sustainable waste management**
