from datetime import UTC, datetime

import pytest
from conftest import ok, sign_in
from fastapi.testclient import TestClient

from app import security, whatsapp
from app.config import get_settings
from app.main import app

OPEN = {("POST", "/api/login"), ("POST", "/api/logout"), ("GET", "/api/config"),
        ("GET", "/api/passports/{batch_id}")}


def test_every_other_route_needs_an_account(anyone):
    """Walks the published schema, so a new route without a check fails here."""
    seen = 0
    for path, methods in app.openapi()["paths"].items():
        for method in methods:
            if (method.upper(), path) in OPEN:
                continue
            url = path.replace("{", "").replace("}", "")
            assert anyone.request(method, url, json={}).status_code == 401, (method, path)
            seen += 1
    assert seen > 40


@pytest.mark.parametrize(("who", "path"), [
    ("worker", "/api/batches"), ("worker", "/api/overview"), ("worker", "/api/passports"),
    ("worker", "/api/lots"), ("brand", "/api/batches"), ("brand", "/api/users"),
    ("brand", "/api/assistant"), ("buyer", "/api/batches"), ("buyer", "/api/carbon"),
    ("buyer", "/api/anomalies"), ("buyer", "/api/vendors"), ("manager", "/api/requests/1/withdraw"),
])
def test_roles_are_kept_apart(plant, who, path):
    client = sign_in(who)
    method = "POST" if path.endswith("withdraw") else "GET"
    assert client.request(method, path).status_code == 403


def test_buyers_see_only_their_own(manager, buyer, ready):
    b = ready(kg=600)
    other = next(m for m in ok(manager.get(f"/api/batches/{b['id']}/matches"))
                 if not m["blocked_reason"] and m["partner_id"] != "P-01")
    ok(manager.post(f"/api/batches/{b['id']}/dispatch", json={"partner_id": other["partner_id"]}))
    assert b["id"] not in [p["batch_id"] for p in ok(buyer.get("/api/passports"))]


def test_session_cookie_and_sign_out(manager):
    cookie = next(iter(manager.cookies.jar))
    assert cookie.has_nonstandard_attr("HttpOnly") and "SameSite" in cookie._rest
    token = cookie.value
    assert manager.post("/api/logout").status_code == 204
    thief = TestClient(app, cookies={"circulens_session": token})
    assert thief.get("/api/me").status_code == 401


def test_wrong_password_and_unknown_account_look_the_same(anyone):
    replies = [anyone.post("/api/login", json={"email": e, "password": "wrong"})
               for e in ("manager@demo.circulens.app", "nobody@demo.circulens.app")]
    assert {r.status_code for r in replies} == {401}
    assert replies[0].json() == replies[1].json()


def test_guessing_is_slowed_without_locking_the_owner_out(manager, anyone):
    ok(manager.post("/api/users", json={"email": "owner@plant.example", "name": "Owner",
                                        "role": "worker", "password": "a-long-password"}), 201)
    attacker = TestClient(app, client=("10.0.0.1", 1))
    codes = [attacker.post("/api/login", json={"email": "owner@plant.example",
                                               "password": f"guess-{i}"}).status_code
             for i in range(9)]
    assert codes == [401] * 8 + [429]
    ok(anyone.post("/api/login", json={"email": "owner@plant.example",
                                       "password": "a-long-password"}))  # from another address


def test_mistakes_do_not_lock_everyone_out_of_the_demo(anyone):
    for i in range(12):
        anyone.post("/api/login", json={"email": "manager@demo.circulens.app",
                                        "password": f"typo-{i}"})
    sign_in("manager")


def test_a_shared_demo_cannot_be_spoiled(manager, receive, monkeypatch):
    monkeypatch.setattr(get_settings(), "demo_locked", True)
    assert ok(manager.get("/api/config"))["locked"]
    vendor = {"id": "V-66", "name": "Rude words", "area": "x", "lat": 19, "lng": 72}
    buyer = {**{k: v for k, v in vendor.items() if k != "area"}, "city": "x", "materials": ["PET"]}
    place = {**vendor, "address": "x", "material": "PET", "vendor_id": "V-01"}
    del place["area"]
    person = {"email": "x@y.example", "name": "x", "role": "manager", "password": "long-enough-1"}
    tries = [manager.post("/api/vendors", json=vendor), manager.post("/api/partners", json=buyer),
             manager.post("/api/bins", json=place), manager.post("/api/users", json=person),
             manager.put("/api/vendors/V-01", json=vendor | {"id": "V-01"}),
             manager.put("/api/partners/P-01", json=buyer | {"id": "P-01"}),
             manager.put("/api/bins/BIN-017", json=place | {"id": "BIN-017"}),
             manager.patch("/api/users/5", json={"active": False})]
    assert [r.status_code for r in tries] == [403] * 8
    b = receive(300)
    ok(manager.post(f"/api/batches/{b['id']}/process", json={"output_kg": 150}))
    flag = ok(manager.get(f"/api/batches/{b['id']}"))["anomalies"][0]
    note = ok(manager.post(f"/api/anomalies/{flag['id']}/review",
                           json={"status": "CONFIRMED", "note": "Rude words"}))["note"]
    assert "Rude" not in note


def test_demo_visitors_do_not_see_each_others_messages():
    first, second = sign_in("manager"), sign_in("manager")
    turn = ok(first.post("/api/assistant", json={"text": "Bought 90 kg PET from Rajan Traders"}))
    assert turn["id"] in [t["id"] for t in ok(first.get("/api/assistant"))]
    assert ok(second.get("/api/assistant")) == []
    assert second.post(f"/api/assistant/{turn['id']}/confirm").status_code == 404
    assert ok(second.post("/api/assistant", json={"text": "yes"}))["reply"]["kind"] == "answer"


def test_signing_in_again_does_not_renew_the_message_limit():
    def send(client, times):
        return [client.post("/api/assistant", json={"text": "hello"}).status_code
                for _ in range(times)]
    assert send(sign_in("manager"), 31) == [200] * 30 + [429]
    for _ in range(3):
        assert send(sign_in("manager"), 30) == [200] * 30
    assert send(sign_in("manager"), 1) == [429]
    elsewhere = sign_in("manager", address="198.51.100.7")
    assert send(elsewhere, 1) == [200]  # one flood does not silence everyone


@pytest.mark.parametrize(("path", "body", "says"), [
    ("users", {"email": "nope", "name": "A", "role": "worker", "password": "long-enough-1"},
     "Check the email: it should look like name@example.com."),
    ("users", {"email": "a@b.co", "name": "A", "role": "worker", "password": "short"},
     "Check the password: use at least 10 characters."),
    ("pickups", {"bin_id": "BIN-017", "worker_id": 2, "due_on": "2026-02-31"},
     "Check the day: there is no such day."),
    ("pickups", {"bin_id": "BIN-017", "worker_id": 2, "due_on": "2001-01-01"},
     "Choose today or a later day."),
    ("batches", {"vendor_id": "V-01", "material": "PET", "intake_kg": 0},
     "Check the weight: it must be above 0."),
    ("batches", {"vendor_id": "V-01", "material": "PET", "intake_kg": 60000},
     "Check the weight: it must be 50,000 or less."),
])
def test_mistakes_are_explained_in_words(manager, path, body, says):
    r = manager.post(f"/api/{path}", json=body)
    assert (r.status_code, r.json()["message"]) == (422, says)


def test_huge_requests_are_refused_unread(anyone):
    assert anyone.post("/api/login", content=b"x" * 300_000).status_code == 413


def test_flooding_the_limiter_does_not_reset_it():
    t = security.Throttle(limit=2, window_s=60)
    t.hit("me")
    t.hit("me")
    for i in range(10_050):
        t.hit(f"noise-{i}")
    with pytest.raises(security.TooManyAttempts):
        t.check("me")


def test_demo_accounts_stop_working_when_demo_is_off(manager, anyone, monkeypatch):
    monkeypatch.setattr(get_settings(), "demo", False)
    assert manager.get("/api/me").status_code == 401
    r = anyone.post("/api/login", json={"email": "manager@demo.circulens.app",
                                        "password": "circulens-demo"})
    assert r.status_code == 401
    assert ok(anyone.get("/api/config"))["demo_password"] is None
    now = datetime.now(UTC)
    assert "not registered" in whatsapp.respond("demo-off", "919800000001", "hello", now)


def test_a_demo_database_cannot_become_a_real_plant(plant, monkeypatch):
    with TestClient(app) as c:
        ok(c.get("/healthz"))
    monkeypatch.setattr(get_settings(), "demo", False)
    with pytest.raises(RuntimeError, match="example plant"), TestClient(app):
        pass


def test_other_sites_cannot_write(manager):
    body = {"vendor_id": "V-01", "material": "PET", "intake_kg": 10}
    evil = manager.post("/api/batches", json=body, headers={"origin": "https://evil.example"})
    assert evil.status_code == 403
    assert manager.post("/api/batches", json=body,
                        headers={"origin": "https://plant.example"}).status_code == 201


def test_new_account_lifecycle(manager):
    body = {"email": "new.worker@plant.example", "name": "New Worker", "role": "worker",
            "password": "long-enough-1", "phone": "+919811111111"}
    user = ok(manager.post("/api/users", json=body), 201)
    assert "password" not in str(user)
    assert manager.post("/api/users", json=body).status_code == 409
    c = TestClient(app)
    ok(c.post("/api/login", json={"email": body["email"].upper(), "password": body["password"]}))
    ok(manager.patch(f"/api/users/{user['id']}", json={"active": False}))
    assert c.get("/api/me").status_code == 401
    me = ok(manager.get("/api/me"))
    assert manager.patch(f"/api/users/{me['id']}", json={"active": False}).status_code == 403


@pytest.mark.parametrize("path", [
    "../outside.txt", "..%2foutside.txt", "%2e%2e/outside.txt", "assets/..%2f..%2foutside.txt",
    "%5c%5cevil%5cshare", "//evil/share", "C:/Windows/win.ini", "..%5coutside.txt",
])
def test_files_outside_the_web_app_stay_private(anyone, path):
    r = anyone.get(f"/{path}")
    assert "private" not in r.text and "[fonts]" not in r.text
    assert "app shell" in r.text or r.status_code == 404


def test_a_missing_script_is_not_a_web_page(anyone):
    assert anyone.get("/assets/gone-1.js").status_code == 404


def test_web_app_and_headers(anyone):
    assert "immutable" in anyone.get("/assets/a-1.js").headers["cache-control"]
    page = anyone.get("/batches/anything")
    assert "app shell" in page.text and page.headers["cache-control"] == "no-cache"
    assert "frame-ancestors 'none'" in page.headers["content-security-policy"]
    assert anyone.get("/api/nothing").status_code == 404
    assert ok(anyone.get("/readyz"))["schema"]


def test_errors_never_show_internals(manager, monkeypatch):
    from app import analytics

    def broken(*_):
        raise RuntimeError("secret detail")

    monkeypatch.setattr(analytics, "carbon", broken)
    c = TestClient(app, raise_server_exceptions=False, cookies=manager.cookies)
    r = c.get("/api/carbon")
    assert r.status_code == 500 and "secret detail" not in r.text and "Reference" in r.text
