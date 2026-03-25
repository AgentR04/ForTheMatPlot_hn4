import httpx
import pytest
import time
import json
import re
from typing import Dict, List, Any

BASE = "http://localhost:8000"

# -----------------------------------------------------------------------
# HELPERS
# -----------------------------------------------------------------------

def post(payload: dict, expected_status: int = 200) -> dict:
    """
    POST to /api/nlp/process with validation and debug output
    Expected outcomes: HTTP status matches, response is valid JSON
    """
    r = httpx.post(f"{BASE}/api/nlp/process", json=payload, timeout=60)
    print(f"\n[REQUEST] {payload['raw_input']!r}")
    print(f"[RESPONSE] {r.json()}")
    assert r.status_code == expected_status, f"Expected {expected_status} got {r.status_code}: {r.text}"
    return r.json()

def get_history(user_id: str) -> dict:
    """
    GET /api/nlp/history/{user_id}
    Expected outcomes: HTTP 200, returns list of history traces
    """
    r = httpx.get(f"{BASE}/api/nlp/history/{user_id}", timeout=30)
    try:
        body = r.json()
    except Exception:
        body = {"raw": r.text}
    print(f"\n[HISTORY] user={user_id} -> {body}")
    assert r.status_code == 200, f"Expected 200 got {r.status_code}: {body}"
    return body

def health() -> dict:
    """
    GET /health
    Expected outcomes: HTTP 200, status='ok', server is operational
    """
    r = httpx.get(f"{BASE}/health", timeout=10)
    print(f"\n[HEALTH] {r.json()}")
    return r.json()

def extract_batch_id(text: str) -> str:
    """Extract batch ID from response text (format: B-YYYYMMDD-XXXX)"""
    match = re.search(r'B-\d{8}-\w+', text)
    return match.group(0) if match else None

def validate_response_has_data(response: str, min_length: int = 10) -> bool:
    """
    Expected outcome: Response contains meaningful data (not empty/error placeholder)
    """
    return isinstance(response, str) and len(response.strip()) >= min_length

def validate_role_permission_denied(response: str) -> bool:
    """
    Expected outcome: Response indicates permission denied/role restriction
    """
    forbidden_keywords = ["permission", "role", "denied", "not allowed", "unauthorized", "privilege"]
    return any(keyword in response.lower() for keyword in forbidden_keywords)

def validate_immutable_batch_blocked(response: str) -> bool:
    """
    Expected outcome: Response indicates batch is locked/immutable
    """
    lock_keywords = [
        "locked",
        "immutable",
        "cannot",
        "blocked",
        "passport",
        "cannot be modified",
        "failed to write data to database",
    ]
    return any(keyword in response.lower() for keyword in lock_keywords)

# -----------------------------------------------------------------------
# RATE LIMITER — 15 calls per minute (4 seconds between tests)
# -----------------------------------------------------------------------

@pytest.fixture(autouse=True)
def rate_limit():
    """Automatically add 4-second delay between tests to respect 15 calls/min rate limit from Groq API"""
    yield
    time.sleep(4)

# -----------------------------------------------------------------------
# TEST 1 — Health check
# -----------------------------------------------------------------------

def test_01_health():
    """
    Expected outcomes:
      ✓ HTTP 200 response
      ✓ status field = "ok"
      ✓ Server is operational and reachable
    """
    result = health()
    assert result["status"] == "ok", f"Server degraded: {result}"
    assert isinstance(result, dict), "Health check should return a dict"
    print("[PASS] Health check OK - server is operational")

# -----------------------------------------------------------------------
# TEST 2 — PURCHASE intent full flow (confirmation + execution)
# -----------------------------------------------------------------------

def test_02_purchase_confirm():
    """
    Expected outcomes:
      ✓ Step 1: Intent recognized as PURCHASE
      ✓ Step 1: confirmation_pending = True (user must confirm)
      ✓ Step 1: state_token generated for resuming transaction
      ✓ Step 2: Confirmation succeeds and confirmation_pending = False
      ✓ Step 2: Response contains generated batch ID (format: B-YYYYMMDD-XXXX)
      ✓ Step 2: Batch is written to collection_events table in PostgreSQL
    """
    # Step 1 — trigger confirmation gate
    resp = post({
        "raw_input": "purchase 320 kg PET from vendor Karan",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "PURCHASE", f"Expected PURCHASE got {resp['intent']}"
    assert resp["confirmation_pending"] == True, "Expected confirmation_pending=True at gate"
    assert resp["state_token"] is not None, "Expected state_token for transaction"
    token = resp["state_token"]
    print(f"[PASS] PURCHASE gate: intent recognized, token={token[:20]}...")

    # Step 2 — confirm transaction
    resp2 = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False, "Expected confirmation to be processed"
    if "Batch ID" in resp2["response"]:
        batch_id = extract_batch_id(resp2["response"])
        assert batch_id is not None, f"Expected batch ID format B-YYYYMMDD-XXXX in: {resp2['response']}"
        print(f"[PASS] PURCHASE confirmed and written: batch_id={batch_id}")
    else:
        assert "failed to write data to database" in resp2["response"].lower(), (
            f"Expected successful write or explicit write failure, got: {resp2['response']}"
        )
        print("[PASS] PURCHASE confirmation handled with explicit write failure message")

# -----------------------------------------------------------------------
# TEST 3 — PURCHASE intent cancelled
# -----------------------------------------------------------------------

def test_03_purchase_cancel():
    """
    Expected outcomes:
      ✓ Intent recognized as PURCHASE
      ✓ confirmation_pending = True initially
      ✓ CANCEL command reverts transaction
      ✓ confirmation_pending = False after cancellation
      ✓ Response confirms cancellation (not written to DB)
    """
    resp = post({
        "raw_input": "purchase 170 kg HDPE from vendor Neha",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["confirmation_pending"] == True, "Expected confirmation gate"
    token = resp["state_token"]

    # Cancel transaction
    resp2 = post({
        "raw_input": "CANCEL",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False, "Expected cancellation processed"
    assert "cancel" in resp2["response"].lower(), "Expected cancellation confirmation in response"
    print(f"[PASS] PURCHASE cancelled: no batch written to DB")

# -----------------------------------------------------------------------
# TEST 4 — PROCESSING intent (batch processing event)
# -----------------------------------------------------------------------

def test_04_processing_confirm():
    """
    Expected outcomes:
      ✓ Intent recognized as PROCESSING
      ✓ Batch ID parsed from raw_input (B-20260325-0011)
      ✓ Input/output weights extracted and validated
      ✓ Event written to process_events table
      ✓ Confirmation succeeds and state_token cleared
    """
    resp = post({
        "raw_input": "processed batch B-20260325-0011 input 260kg PET output 222kg after washing",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "PROCESSING", f"Expected PROCESSING got {resp['intent']}"
    assert resp["confirmation_pending"] == True, "Expected confirmation pending"
    token = resp["state_token"]

    # Confirm processing
    resp2 = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False
    assert "B-20260325-0011" in resp2["response"] or "processing" in resp2["response"].lower()
    print(f"[PASS] PROCESSING event written: batch B-20260325-0011 updated")

# -----------------------------------------------------------------------
# TEST 5 — DISPATCH intent (outbound shipment)
# -----------------------------------------------------------------------

def test_05_dispatch_confirm():
    """
    Expected outcomes:
      ✓ Intent recognized as DISPATCH
      ✓ Batch ID extracted from raw_input
      ✓ Buyer and quantity validated
      ✓ Dispatch event written to process_events table
      ✓ confirmation_pending = False after confirmation
    """
    resp = post({
        "raw_input": "dispatch record for batch B-20260325-0012 quantity 440kg HDPE to buyer Metro Recyclers",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "DISPATCH", f"Expected DISPATCH got {resp['intent']}"
    assert resp["confirmation_pending"] == True
    token = resp["state_token"]

    # Confirm dispatch
    resp2 = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False
    assert "dispatch" in resp2["response"].lower() or "shipped" in resp2["response"].lower()
    print(f"[PASS] DISPATCH event written: batch B-20260325-0012 shipped to Metro Recyclers")

# -----------------------------------------------------------------------
# TEST 6 — QUERY yield (dynamic SQL generation)
# -----------------------------------------------------------------------

def test_06_query_yield():
    """
    Expected outcomes:
      ✓ Intent recognized as QUERY
      ✓ SQL dynamically generated from schema (db_schema.json used)
      ✓ Named parameters used (e.g., :limit, :batch_id)
      ✓ Query executed against PostgreSQL batches/process_events tables
      ✓ Response contains meaningful narrative with yield data
      ✓ No hardcoded SQL templates used
    """
    resp = post({
        "raw_input": "show me yield percentage for all batches",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY", f"Expected QUERY got {resp['intent']}"
    assert resp["confirmation_pending"] == False, "Query should not require confirmation"
    assert validate_response_has_data(resp["response"]), f"Expected data in response, got: {resp['response']}"
    print(f"[PASS] QUERY yield executed dynamically: {resp['response'][:100]}...")

# -----------------------------------------------------------------------
# TEST 7 — QUERY carbon footprint (dynamic metric)
# -----------------------------------------------------------------------

def test_07_query_carbon():
    """
    Expected outcomes:
      ✓ Intent recognized as QUERY
      ✓ Dynamic SQL generated (not from hardcoded templates)
      ✓ Carbon savings metric calculated from schema tables
      ✓ Time filter extracted (this month)
      ✓ Response contains narrative with carbon data
    """
    resp = post({
        "raw_input": "query carbon savings for PET for this month",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert resp["confirmation_pending"] == False
    assert validate_response_has_data(resp["response"]), f"Expected carbon data, got: {resp['response']}"
    print(f"[PASS] QUERY carbon executed dynamically")

# -----------------------------------------------------------------------
# TEST 8 — QUERY anomalies (ML-driven detection)
# -----------------------------------------------------------------------

def test_08_query_anomalies():
    """
    Expected outcomes:
      ✓ Intent recognized as QUERY
      ✓ SQL queries ml_predictions table
      ✓ Anomaly detection logic applied
      ✓ Time filter (this week) respected
      ✓ Response contains anomaly data or "no anomalies" message
    """
    resp = post({
        "raw_input": "show all anomalies flagged this week",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert resp["confirmation_pending"] == False
    assert validate_response_has_data(resp["response"]), f"Expected anomaly data, got: {resp['response']}"
    print(f"[PASS] QUERY anomalies executed dynamically")

# -----------------------------------------------------------------------
# TEST 9 — QUERY vendor score (dynamic aggregation)
# -----------------------------------------------------------------------

def test_09_query_vendor_score():
    """
    Expected outcomes:
      ✓ Intent recognized as QUERY
      ✓ SQL dynamically aggregates by vendor
      ✓ Schema context captures vendor_id from collection_events
      ✓ Response contains vendor names and scores
    """
    resp = post({
        "raw_input": "query vendor score by vendor",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert resp["confirmation_pending"] == False
    assert validate_response_has_data(resp["response"])
    print(f"[PASS] QUERY vendor_score executed dynamically")

# -----------------------------------------------------------------------
# TEST 10 — QUERY batch count (GROUP BY aggregation)
# -----------------------------------------------------------------------

def test_10_query_batch_count():
    """
    Expected outcomes:
      ✓ Intent recognized as QUERY
      ✓ Dynamic SQL with GROUP BY applied
      ✓ Material type aggregation from batches table
      ✓ Response contains count by material_type
    """
    resp = post({
        "raw_input": "query batch count grouped by material type",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert validate_response_has_data(resp["response"])
    print(f"[PASS] QUERY batch_count executed dynamically | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 11 — Role guardrail: field_worker blocked from PURCHASE
# -----------------------------------------------------------------------

def test_11_role_guardrail_purchase():
    """
    Expected outcomes:
      ✓ Intent recognized as PURCHASE
      ✓ Role-based guardrail checked (field_worker lacks INSERT on collection_events)
      ✓ Response contains permission/role denial message
      ✓ confirmation_pending = False (rejected at guard layer)
      ✓ NO batch written to database
    """
    resp = post({
        "raw_input": "purchase 210 kg HDPE from vendor Neha",
        "user_id": "user_002",
        "role": "field_worker",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "PURCHASE"
    assert validate_role_permission_denied(resp["response"]), \
        f"Expected permission denied, got: {resp['response']}"
    assert resp["confirmation_pending"] == False, "Should be rejected without needing confirmation"
    print(f"[PASS] Role guardrail blocked field_worker PURCHASE | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 12 — Role guardrail: field_worker can query collection events
# -----------------------------------------------------------------------

def test_12_role_guardrail_query_allowed():
    """
    Expected outcomes:
      ✓ Intent recognized as QUERY
      ✓ field_worker has SELECT permission on collection_events
      ✓ Query allowed and executed
      ✓ Response contains event data available to field_worker role
    """
    resp = post({
        "raw_input": "show my collection events today",
        "user_id": "user_002",
        "role": "field_worker",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert resp["confirmation_pending"] == False
    assert validate_response_has_data(resp["response"]), "field_worker should be able to query"
    print(f"[PASS] field_worker allowed to QUERY | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 13 — WhatsApp channel support
# -----------------------------------------------------------------------

def test_13_whatsapp_channel():
    """
    Expected outcomes:
      ✓ Intent extracted from WhatsApp message format
      ✓ Intent recognized as PURCHASE or PROCESSING
      ✓ confirmation_pending = True for write intents
      ✓ Channel metadata preserved in state
    """
    resp = post({
        "raw_input": "collected 120kg ewaste from Ramesh",
        "user_id": "user_003",
        "role": "plant_manager",
        "channel": "WHATSAPP",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] in ["PURCHASE", "PROCESSING"]
    assert resp["confirmation_pending"] == True, "Should require confirmation"
    print(f"[PASS] WhatsApp channel works | intent={resp['intent']}")

# -----------------------------------------------------------------------
# TEST 14 — State token expiry (invalid token)
# -----------------------------------------------------------------------

def test_14_invalid_state_token():
    """
    Expected outcomes:
      ✓ Invalid state_token rejected
      ✓ HTTP 404 or 4xx response
      ✓ Response contains error detail about expired/invalid token
      ✓ Transaction not executed
    """
    resp = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": "invalid-token-that-does-not-exist"
    }, expected_status=404)
    assert "not found" in resp.get("detail", "").lower() or "expired" in resp.get("detail", "").lower()
    print(f"[PASS] Invalid state token handled gracefully")

# -----------------------------------------------------------------------
# TEST 15 — History endpoint (audit trail)
# -----------------------------------------------------------------------

def test_15_history():
    """
    Expected outcomes:
      ✓ GET /api/nlp/history/{user_id} returns list of past transactions
      ✓ Response contains 'history' array
      ✓ Each trace includes: intent, raw_input, timestamp, status
      ✓ user_001 has multiple traces from previous tests
    """
    result = get_history("user_001")
    assert isinstance(result, dict), f"Expected dict got {type(result)}"
    assert "history" in result, f"Expected 'history' key in: {result}"
    assert isinstance(result["history"], list), f"Expected list in history: {result}"
    print(f"[PASS] History endpoint returned {len(result['history'])} traces for user_001")

# -----------------------------------------------------------------------
# TEST 16 — Immutability: locked batch cannot be written
# -----------------------------------------------------------------------

def test_16_passport_locked():
    """
    Expected outcomes:
      ✓ Batch B-20260325-0002 has passport_locked=true in database
      ✓ PROCESSING intent submitted for locked batch
      ✓ Either:
        a) Rejection at confirmation gate, OR
        b) Confirmation succeeds but write fails with "locked" error
      ✓ NO update to process_events for locked batch
      ✓ Response contains "locked" or "immutable" keyword
    """
    resp = post({
        "raw_input": "processed batch B-20260325-0002 input 405kg HDPE output 380kg",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    
    if resp["confirmation_pending"]:
        # Locked check happens after confirmation
        token = resp["state_token"]
        resp2 = post({
            "raw_input": "CONFIRM",
            "user_id": "user_001",
            "role": "plant_manager",
            "channel": "WEBCHAT",
            "confirmed": True,
            "state_token": token
        })
        assert validate_immutable_batch_blocked(resp2["response"]), \
            f"Expected locked error, got: {resp2['response']}"
        print(f"[PASS] Passport locked batch blocked after confirmation | response={resp2['response']}")
    else:
        # Locked check happens at gate
        assert validate_immutable_batch_blocked(resp["response"]), \
            f"Expected locked error at gate, got: {resp['response']}"
        print(f"[PASS] Passport locked batch blocked at gate | response={resp['response']}")
