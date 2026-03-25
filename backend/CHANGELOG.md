# Changelog

## [1.1.0] - Source QR Integration

### Added
- **(:Source) Node**: New entity representing physical dustbin QRs
- **Source QR Protection**: Dustbin QRs rejected at `/scan` endpoint
- **Dual QR System**: Source QRs for origin, System QRs for lifecycle
- **Source-Vendor Relationship**: `(:Source)-[:OWNED_BY]->(:Vendor)`
- **Enhanced Trace Response**: Includes source and vendor information
- **Migration Guide**: Complete documentation for Source QR model

### Changed
- **Collection Endpoint**: Now requires `source_id` instead of `vendor_id`
- **Batch Relationships**: `[:COLLECTED_FROM]->(:Source)` instead of `[:COLLECTED_FROM]->(:Vendor)`
- **QR Payload**: Added `source_id` and `facility_id` fields
- **Duplicate Prevention**: Now per `source_id` + date instead of `vendor_id` + date
- **Trace Response**: Root batch now includes source and vendor separately
- **Passport Response**: Shows source as primary origin, vendor as secondary

### Database Changes
- Added constraint: `source_unique` for (:Source) nodes
- Added seed data: 3 dustbin sources (DB-001, DB-002, DB-003)
- Added relationships: Sources linked to vendors via OWNED_BY

### Frontend Changes
- Collection page: Dropdown for source selection with info box
- Trace page: Displays source (dustbin) as origin
- Passport page: Shows source and vendor separately

### Technical Details
- Source QRs are NOT (:QR) nodes - they're separate (:Source) entities
- Source QRs never participate in TRANSITIONS_TO chain
- Source QRs have no status (ACTIVE/RETIRED) - they're permanent
- Every batch MUST have exactly one COLLECTED_FROM → Source relationship

### Backward Compatibility
- ⚠️ Breaking: Collection endpoint API changed
- ✅ All other endpoints unchanged
- ✅ QR-A/B/C/D lifecycle unchanged
- ✅ Segregation, recycling, trace logic unchanged
- ✅ ORIGINATES_FROM chain unchanged

### Migration Steps
1. Update Neo4j with new Source constraint
2. Run seed data to create dustbin sources
3. Update frontend collection forms to use source_id
4. Update any external integrations calling /collection endpoint

---

## [1.0.0] - Initial Release

### Features
- End-to-end traceability from collection to sale
- QR-A/B/C/D lifecycle management
- Automatic QR retirement logic
- Geo-fence validation
- Weight loss tracking with anomaly detection
- Material Passport generation
- Offline queue support
- Carbon impact calculation
- Neo4j graph database integration
- FastAPI backend with async support
- React frontend with Tailwind CSS
