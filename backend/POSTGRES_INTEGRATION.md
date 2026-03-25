# PostgreSQL Integration Guide

## 🎯 Objective

Replace Neo4j with PostgreSQL (Neon DB) while maintaining all traceability logic and enabling AI integration.

## 🔄 Migration Strategy

### What Changed
- **Database**: Neo4j → PostgreSQL (Neon)
- **Graph Relationships**: Converted to SQL tables with recursive queries
- **Connection**: Bolt driver → asyncpg
- **Queries**: Cypher → SQL with CTEs

### What Stayed the Same
- All API endpoints ✅
- Business logic ✅
- QR lifecycle ✅
- Frontend ✅
- Response formats ✅

## 📊 Schema Mapping

### Neo4j → PostgreSQL

| Neo4j Concept | PostgreSQL Equivalent |
|---------------|----------------------|
| `(:Batch)` node | `batches` table |
| `(:Source)` node | `sources` table |
| `(:QR)` node | `qr_codes` table |
| `[:ORIGINATES_FROM]` | `batch_lineage.root_batch_id` |
| `[:SPLIT_FROM]` | `batch_lineage.parent_batch_id` |
| `[:TRANSITIONS_TO]` | `qr_transitions` table |
| `[:HAS_QR]` | `qr_codes.batch_id` FK |
| `[:COLLECTED_FROM]` | `batches.source_id` FK |
| Graph traversal | Recursive CTEs |

## 🔧 Setup

### 1. Install Dependencies

```bash
pip install asyncpg
```

Update `requirements.txt`:
```
asyncpg>=0.29.0
```

### 2. Configure Database

Update `.env`:
```bash
# Replace Neo4j config with PostgreSQL
DATABASE_URL=postgresql://neondb_owner:npg_0ahKGUrvlXt3@ep-lucky-mountain-a1rgu548-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

### 3. Initialize Schema

```bash
# Schema will auto-initialize on first run
# Or manually:
psql $DATABASE_URL < backend/db/postgres_schema.sql
```

## 🔍 Key Queries

### Recursive Lineage (Replaces Graph Traversal)

```sql
WITH RECURSIVE lineage AS (
    SELECT * FROM batch_lineage WHERE child_batch_id = 'B-20240325-0001'
    UNION ALL
    SELECT bl.* FROM batch_lineage bl
    INNER JOIN lineage l ON bl.child_batch_id = l.parent_batch_id
)
SELECT * FROM lineage;
```

### QR Chain (Replaces [:TRANSITIONS_TO])

```sql
WITH RECURSIVE qr_chain AS (
    SELECT * FROM qr_codes WHERE qr_id = 'QR-COLLECTION-20240325-0001'
    UNION ALL
    SELECT q.* FROM qr_codes q
    INNER JOIN qr_transitions qt ON q.qr_id = qt.from_qr_id
    INNER JOIN qr_chain qc ON qt.to_qr_id = qc.qr_id
)
SELECT * FROM qr_chain ORDER BY created_at;
```

### Check Siblings Recycled

```sql
SELECT check_siblings_recycled('B-20240325-0001');
```

## 🤖 AI Integration

### Agent Traces Table

Every AI action MUST be logged:

```python
await log_agent_trace(db, {
    'agent_id': 'AI-001',
    'action': 'COLLECTION_CREATE',
    'input_payload': request.dict(),
    'resolved_payload': response.dict(),
    'status': 'SUCCESS',
    'batch_id': batch_id
})
```

### API Contract

AI must call these endpoints (never direct DB writes):

1. **POST /api/v1/collection** - Create batch from Source QR
2. **POST /api/v1/scan** - Record scan event
3. **POST /api/v1/segregate** - Split batch
4. **POST /api/v1/recycling/complete** - Complete recycling
5. **POST /api/v1/dispatch** - Dispatch product
6. **POST /api/v1/sale** - Record sale

### Request Format (AI Integration)

All requests from AI must include `agent_id`:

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
  "agent_id": "AI-001"  ← Required for AI calls
}
```

## 🔒 Business Rules (Enforced in Code)

1. **Passport Lock**: `passport_locked = TRUE` → Reject all updates
2. **Source QR Protection**: Source QRs only at collection endpoint
3. **Lineage Integrity**: Every batch MUST have `root_batch_id`
4. **Weight Validation**: Split weights ≤ parent weight (+5% tolerance)
5. **Idempotency**: All operations retry-safe
6. **Agent Logging**: All AI actions logged to `agent_traces`

## 📝 Code Changes Required

### Update main.py

```python
from db.postgres_client import PostgresClient
from db import postgres_queries as queries

# Replace Neo4j client
postgres_client = None

@asynccontextmanager
async def lifespan(app: FastAPI):
    global postgres_client
    
    database_url = os.getenv("DATABASE_URL")
    postgres_client = PostgresClient(database_url)
    await postgres_client.connect()
    await postgres_client.init_schema()
    
    print("✓ PostgreSQL connected and initialized")
    
    yield
    
    await postgres_client.close()
    print("✓ PostgreSQL connection closed")
```

### Update API Endpoints

Replace all `neo4j_client` references with `postgres_client`:

```python
async def get_db():
    from main import postgres_client
    return postgres_client
```

Replace query calls:

```python
# Before (Neo4j)
source = await queries.get_source_by_id(db, source_id)

# After (PostgreSQL) - Same interface!
source = await queries.get_source_by_id(db, source_id)
```

### Add Agent Logging

In every endpoint that AI calls:

```python
# At start of endpoint
agent_id = request.agent_id if hasattr(request, 'agent_id') else None

# On success
if agent_id:
    await queries.log_agent_trace(db, {
        'agent_id': agent_id,
        'action': 'COLLECTION_CREATE',
        'input_payload': request.dict(),
        'resolved_payload': response.dict(),
        'status': 'SUCCESS',
        'batch_id': batch_id
    })

# On error
if agent_id:
    await queries.log_agent_trace(db, {
        'agent_id': agent_id,
        'action': 'COLLECTION_CREATE',
        'input_payload': request.dict(),
        'status': 'FAILED',
        'error_message': str(error)
    })
```

## 🧪 Testing

### 1. Test Connection

```python
import asyncio
from db.postgres_client import PostgresClient

async def test():
    client = PostgresClient(os.getenv("DATABASE_URL"))
    await client.connect()
    result = await client.fetchval("SELECT 1")
    print(f"Connection test: {result}")
    await client.close()

asyncio.run(test())
```

### 2. Test Schema

```sql
-- Check tables exist
SELECT table_name FROM information_schema.tables 
WHERE table_schema = 'public';

-- Check seed data
SELECT * FROM sources;
SELECT * FROM vendors;
SELECT * FROM workers;
SELECT * FROM facilities;
```

### 3. Test Full Flow

```bash
# 1. Create collection
curl -X POST http://localhost:8000/api/v1/collection \
  -H "Content-Type: application/json" \
  -d '{
    "source_id": "DB-001",
    "worker_id": "W-001",
    "facility_id": "F-COL-001",
    "material_type": "MIXED",
    "estimated_weight_kg": 15.0,
    "gps_lat": 19.0422,
    "gps_lng": 72.8553,
    "channel": "QR_SCAN",
    "agent_id": "AI-001"
  }'

# 2. Check agent trace
SELECT * FROM agent_traces WHERE agent_id = 'AI-001';

# 3. Check lineage
SELECT * FROM batch_lineage;

# 4. Test trace
curl http://localhost:8000/api/v1/trace/QR-COLLECTION-20240325-0001
```

## 🚀 Deployment Checklist

- [ ] Update `requirements.txt` with asyncpg
- [ ] Update `.env` with DATABASE_URL
- [ ] Remove Neo4j dependencies
- [ ] Update `main.py` with PostgresClient
- [ ] Add agent_id to all request models
- [ ] Add agent logging to all endpoints
- [ ] Test schema initialization
- [ ] Test full flow end-to-end
- [ ] Verify agent_traces logging
- [ ] Test recursive queries
- [ ] Deploy to production

## 🔄 Rollback Plan

If issues occur:

1. Keep Neo4j code in separate branch
2. Switch DATABASE_URL back to Neo4j
3. Revert main.py changes
4. Redeploy previous version

## 📊 Performance Considerations

### Indexes Created

- `batches(status, source_id, created_at)`
- `batch_lineage(child_batch_id, parent_batch_id, root_batch_id)`
- `qr_codes(batch_id, status, zone)`
- `process_events(batch_id, event_type, timestamp)`
- `agent_traces(agent_id, batch_id, created_at)`

### Query Optimization

- Recursive CTEs limited to 100 levels
- Connection pool: 5-20 connections
- Query timeout: 60 seconds
- Prepared statements for common queries

## 🆘 Troubleshooting

### Connection Issues

```bash
# Test connection
psql $DATABASE_URL -c "SELECT 1"

# Check SSL
psql "$DATABASE_URL&sslmode=require"
```

### Schema Issues

```sql
-- Drop and recreate
DROP SCHEMA public CASCADE;
CREATE SCHEMA public;
-- Then re-run schema.sql
```

### Performance Issues

```sql
-- Check slow queries
SELECT * FROM pg_stat_statements 
ORDER BY total_exec_time DESC LIMIT 10;

-- Analyze tables
ANALYZE batches;
ANALYZE batch_lineage;
```

## 📞 Support

- PostgreSQL Docs: https://www.postgresql.org/docs/
- asyncpg Docs: https://magicstack.github.io/asyncpg/
- Neon Docs: https://neon.tech/docs/
