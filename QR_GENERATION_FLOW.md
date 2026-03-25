# QR Generation Flow - Complete Journey

## 📱 QR Codes Generated at Each Stage

### Stage 1: Collection
**Input:** Physical Dustbin QR (DB-001, DB-002, DB-003)
**Action:** Scan dustbin QR → Create batch
**Output:** **QR-A** (Tracking QR)
- Format: `QR-COLLECTION-YYYYMMDD-XXXX`
- Zone: `COLLECTION`
- Purpose: Track mixed batch through segregation
- Contains: Batch ID, Source ID, Material Type, Weight

```
Dustbin QR (DB-001) 
    ↓ [SCAN]
QR-A Generated ✅
(QR-COLLECTION-20240325-0001)
```

---

### Stage 2: Segregation Entry
**Input:** QR-A from collection
**Action:** Scan QR-A at segregation center
**Output:** Event logged (no new QR yet)
- Records arrival
- Checks weight loss
- Updates status to INTAKE

```
QR-A 
    ↓ [SCAN at Segregation Center]
Event Logged (SEGREGATION_ENTRY)
No new QR generated
```

---

### Stage 3: Segregation Complete
**Input:** QR-A
**Action:** Split batch by material type
**Output:** **QR-B, QR-C, QR-D...** (One per material)
- Format: `QR-SEGREGATED-YYYYMMDD-XXXX`
- Zone: `SEGREGATED`
- Purpose: Track individual material batches
- Contains: Material-specific batch data

```
QR-A (15kg MIXED)
    ↓ [SEGREGATE]
QR-B Generated ✅ (7kg PET)
QR-C Generated ✅ (6kg HDPE)
QR-D Generated ✅ (2kg CARDBOARD)

Each QR has unique batch ID and material info
```

**QR-A Status:** Retires when all children complete recycling

---

### Stage 4: Recycling Center Entry
**Input:** QR-B (or QR-C, QR-D)
**Action:** Scan at recycling facility
**Output:** Event logged (no new QR)
- Records arrival at recycling center
- Checks weight
- Updates status to PROCESSING

```
QR-B (PET batch)
    ↓ [SCAN at Recycling Center]
Event Logged (PROCESSING)
No new QR generated
```

---

### Stage 5: Recycling Complete
**Input:** QR-B
**Action:** Complete recycling process
**Output:** Status updated, QR-B retires
- Records output weight
- Calculates loss percentage
- Marks as QC complete
- **QR-B retires** (no longer scannable)

```
QR-B
    ↓ [RECYCLING COMPLETE]
Status: QC ✅
QR-B RETIRED ❌
(No new QR at this stage)
```

**Note:** At this point, material is ready but no new QR yet. New QR created when product is ready for sale.

---

### Stage 6: Product Ready
**Input:** Recycled batch IDs (B-002, B-003)
**Action:** Create product from recycled materials
**Output:** **QR-E** (Product QR)
- Format: `QR-PRODUCT-YYYYMMDD-XXXX`
- Zone: `RECYCLED_PRODUCT`
- Purpose: Track final product to buyer
- Contains: Product type, weight, source batches

```
Recycled Batches (B-002, B-003)
    ↓ [CREATE PRODUCT]
QR-E Generated ✅
(QR-PRODUCT-20240325-0001)
"13kg Recycled PET Pellets"
```

---

### Stage 7: Product Sold
**Input:** QR-E
**Action:** Scan at sale to buyer
**Output:** Passport locked, QR-E retires
- Records sale
- Locks Material Passport (immutable)
- Calculates carbon savings
- **QR-E retires**

```
QR-E
    ↓ [SOLD to Buyer]
Passport Locked 🔒
QR-E RETIRED ❌
Journey Complete ✅
```

---

## 📊 Summary Table

| Stage | Input QR | Action | New QR Generated | QR Format | Status |
|-------|----------|--------|------------------|-----------|--------|
| **Collection** | Dustbin QR (DB-001) | Scan dustbin | **QR-A** ✅ | QR-COLLECTION-xxx | ACTIVE |
| **Segregation Entry** | QR-A | Scan arrival | None | - | QR-A still ACTIVE |
| **Segregation Complete** | QR-A | Split materials | **QR-B, QR-C** ✅ | QR-SEGREGATED-xxx | ACTIVE |
| **Recycling Entry** | QR-B/C | Scan arrival | None | - | QR-B/C still ACTIVE |
| **Recycling Complete** | QR-B/C | Process done | None | - | QR-B/C RETIRED |
| **Product Ready** | Batch IDs | Create product | **QR-E** ✅ | QR-PRODUCT-xxx | ACTIVE |
| **Sale** | QR-E | Sold to buyer | None | - | QR-E RETIRED |

---

## 🔄 QR Lifecycle States

### ACTIVE
- QR can be scanned
- Material is in transit or processing
- Updates can be made

### RETIRED
- QR cannot be scanned anymore
- Material has moved to next stage
- Historical record only

---

## 🎯 Key Points

1. **3 New QRs Generated:**
   - QR-A at Collection
   - QR-B/C/D at Segregation (one per material)
   - QR-E at Product Ready

2. **2 Scan-Only Stages:**
   - Segregation Entry (scan QR-A)
   - Recycling Entry (scan QR-B/C)

3. **QR Retirement:**
   - QR-A retires when all children complete recycling
   - QR-B/C retire after recycling complete
   - QR-E retires after sale

4. **Traceability Chain:**
   ```
   DB-001 → QR-A → QR-B → QR-E → SOLD
                 ↘ QR-C ↗
   ```

5. **Each QR Contains:**
   - Unique QR ID
   - Batch ID
   - Material type
   - Current weight
   - Zone (COLLECTION/SEGREGATED/PRODUCT)
   - Timestamp
   - GPS location
   - Source origin

---

## 🚀 Implementation Status

✅ **Collection** - QR-A generation working
✅ **Segregation** - QR-B/C generation working  
✅ **Product** - QR-E generation working
✅ **Scan Events** - Tracking at each stage
✅ **QR Retirement** - Automatic lifecycle management

---

## 📱 Frontend Display

Each generated QR should show:
- QR Code image (scannable)
- QR ID
- Batch ID
- Material type
- Weight
- Assigned facility (for segregated batches)
- Download/Print option

---

## 🔍 Verification

To verify QR generation:

1. **Collection**: Check response has `qr_image_base64`
2. **Segregation**: Check `children` array, each has `qr_image_base64`
3. **Product**: Check response has `qr_image_base64`

All QR images are returned as base64-encoded PNG images.
