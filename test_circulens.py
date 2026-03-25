import httpx
import pytest
import time

BASE = "http://localhost:8000"

# -----------------------------------------------------------------------
# HELPERS
# -----------------------------------------------------------------------

def post(payload: dict, expected_status: int = 200) -> dict:
    r = httpx.post(f"{BASE}/api/nlp/process", json=payload, timeout=60)
    print(f"\n[REQUEST] {payload['raw_input']!r}")
    print(f"[RESPONSE] {r.json()}")
    assert r.status_code == expected_status, f"Expected {expected_status} got {r.status_code}: {r.text}"
    return r.json()

def get_history(user_id: str) -> dict:
    r = httpx.get(f"{BASE}/api/nlp/history/{user_id}", timeout=30)
    print(f"\n[HISTORY] user={user_id} -> {r.json()}")
    assert r.status_code == 200
    return r.json()

def health() -> dict:
    r = httpx.get(f"{BASE}/health", timeout=10)
    print(f"\n[HEALTH] {r.json()}")
    return r.json()

# -----------------------------------------------------------------------
# RATE LIMITER — 15 calls per minute (4 seconds between tests)
# -----------------------------------------------------------------------

@pytest.fixture(autouse=True)
def rate_limit():
    """Automatically add 4-second delay between tests to respect 15 calls/min rate limit"""
    yield
    time.sleep(4)

# -----------------------------------------------------------------------
# TEST 1 — Health check
# -----------------------------------------------------------------------

def test_01_health():
    result = health()
    assert result["status"] == "ok", f"Server degraded: {result}"
    print("[PASS] Health check OK")

# -----------------------------------------------------------------------
# TEST 2 — PURCHASE intent full flow (confirm)
# -----------------------------------------------------------------------

def test_02_purchase_confirm():
    # Step 1 — trigger confirmation
    resp = post({
        "raw_input": "purchase 320 kg PET from vendor Karan",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "PURCHASE", f"Expected PURCHASE got {resp['intent']}"
    assert resp["confirmation_pending"] == True, "Expected confirmation_pending=True"
    assert resp["state_token"] is not None, "Expected state_token"
    token = resp["state_token"]
    print(f"[PASS] PURCHASE confirmation gate triggered | token={token}")

    # Step 2 — confirm
    resp2 = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False
    assert "Batch ID" in resp2["response"], f"Expected Batch ID in response: {resp2['response']}"
    print(f"[PASS] PURCHASE confirmed and written | response={resp2['response']}")

# -----------------------------------------------------------------------
# TEST 3 — PURCHASE intent cancelled
# -----------------------------------------------------------------------

def test_03_purchase_cancel():
    resp = post({
        "raw_input": "purchase 170 kg HDPE from vendor Neha",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["confirmation_pending"] == True
    token = resp["state_token"]

    resp2 = post({
        "raw_input": "CANCEL",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False
    print(f"[PASS] PURCHASE cancelled correctly | response={resp2['response']}")

# -----------------------------------------------------------------------
# TEST 4 — PROCESSING intent full flow
# -----------------------------------------------------------------------

def test_04_processing_confirm():
    resp = post({
        "raw_input": "processed batch B-20260325-0011 input 260kg PET output 222kg after washing",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "PROCESSING", f"Expected PROCESSING got {resp['intent']}"
    assert resp["confirmation_pending"] == True
    token = resp["state_token"]

    resp2 = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False
    print(f"[PASS] PROCESSING confirmed | response={resp2['response']}")

# -----------------------------------------------------------------------
# TEST 5 — DISPATCH intent full flow
# -----------------------------------------------------------------------

def test_05_dispatch_confirm():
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

    resp2 = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": token
    })
    assert resp2["confirmation_pending"] == False
    print(f"[PASS] DISPATCH confirmed | response={resp2['response']}")

# -----------------------------------------------------------------------
# TEST 6 — QUERY yield
# -----------------------------------------------------------------------

def test_06_query_yield():
    resp = post({
        "raw_input": "show me yield percentage for all batches",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY", f"Expected QUERY got {resp['intent']}"
    assert resp["confirmation_pending"] == False
    assert len(resp["response"]) > 10, "Expected non-empty narrative"
    print(f"[PASS] QUERY yield | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 7 — QUERY carbon
# -----------------------------------------------------------------------

def test_07_query_carbon():
    resp = post({
        "raw_input": "query carbon savings for PET for this month",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert len(resp["response"]) > 10
    print(f"[PASS] QUERY carbon | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 8 — QUERY anomalies
# -----------------------------------------------------------------------

def test_08_query_anomalies():
    resp = post({
        "raw_input": "show all anomalies flagged this week",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert len(resp["response"]) > 10
    print(f"[PASS] QUERY anomalies | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 9 — QUERY vendor score
# -----------------------------------------------------------------------

def test_09_query_vendor_score():
    resp = post({
        "raw_input": "query vendor score by vendor",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    assert len(resp["response"]) > 10
    print(f"[PASS] QUERY vendor_score | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 10 — QUERY batch count
# -----------------------------------------------------------------------

def test_10_query_batch_count():
    resp = post({
        "raw_input": "query batch count grouped by material type",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "QUERY"
    print(f"[PASS] QUERY batch_count | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 11 — Role guardrail: field_worker blocked from PURCHASE
# -----------------------------------------------------------------------

def test_11_role_guardrail_purchase():
    resp = post({
        "raw_input": "purchase 210 kg HDPE from vendor Neha",
        "user_id": "user_002",
        "role": "field_worker",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] == "PURCHASE"
    assert "permission" in resp["response"].lower() or "role" in resp["response"].lower(), \
        f"Expected permission error, got: {resp['response']}"
    assert resp["confirmation_pending"] == False
    print(f"[PASS] Role guardrail blocked field_worker PURCHASE | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 12 — Role guardrail: field_worker can query
# -----------------------------------------------------------------------

def test_12_role_guardrail_query_allowed():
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
    print(f"[PASS] field_worker allowed to QUERY | response={resp['response']}")

# -----------------------------------------------------------------------
# TEST 13 — WhatsApp channel
# -----------------------------------------------------------------------

def test_13_whatsapp_channel():
    resp = post({
        "raw_input": "collected 120kg ewaste from Ramesh",
        "user_id": "user_003",
        "role": "plant_manager",
        "channel": "WHATSAPP",
        "confirmed": False,
        "state_token": None
    })
    assert resp["intent"] in ["PURCHASE", "PROCESSING"]
    assert resp["confirmation_pending"] == True
    print(f"[PASS] WhatsApp channel works | intent={resp['intent']}")

# -----------------------------------------------------------------------
# TEST 14 — State token expiry (invalid token)
# -----------------------------------------------------------------------

def test_14_invalid_state_token():
    resp = post({
        "raw_input": "CONFIRM",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": True,
        "state_token": "invalid-token-that-does-not-exist"
    }, expected_status=404)
    assert "not found" in resp.get("detail", "").lower() or "expired" in resp.get("detail", "").lower()
    print(f"[PASS] Invalid state token handled gracefully | response={resp}")

# -----------------------------------------------------------------------
# TEST 15 — History endpoint
# -----------------------------------------------------------------------

def test_15_history():
    result = get_history("user_001")
    assert isinstance(result, dict), f"Expected dict got {type(result)}"
    assert "history" in result and isinstance(result["history"], list), f"Expected history list in response: {result}"
    assert len(result["history"]) > 0, "Expected at least one trace for user_001"
    print(f"[PASS] History returned {len(result['history'])} traces for user_001")

# -----------------------------------------------------------------------
# TEST 16 — Immutability: locked batch cannot be written
# -----------------------------------------------------------------------

def test_16_passport_locked():
    # B-20260325-0002 has passport_locked=TRUE in dummy data
    resp = post({
        "raw_input": "processed batch B-20260325-0002 input 405kg HDPE output 380kg",
        "user_id": "user_001",
        "role": "plant_manager",
        "channel": "WEBCHAT",
        "confirmed": False,
        "state_token": None
    })
    if resp["confirmation_pending"]:
        token = resp["state_token"]
        resp2 = post({
            "raw_input": "CONFIRM",
            "user_id": "user_001",
            "role": "plant_manager",
            "channel": "WEBCHAT",
            "confirmed": True,
            "state_token": token
        })
        assert "locked" in resp2["response"].lower() or "immutable" in resp2["response"].lower(), \
            f"Expected locked error, got: {resp2['response']}"
        print(f"[PASS] Passport locked batch correctly blocked | response={resp2['response']}")
    else:
        assert "locked" in resp["response"].lower() or "immutable" in resp["response"].lower()
        print(f"[PASS] Passport locked batch blocked at gate | response={resp['response']}")
