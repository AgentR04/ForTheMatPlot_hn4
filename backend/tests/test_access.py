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


def test_guessing_is_slowed_without_locking_the_owner_out(plant):
    attacker = TestClient(app, client=("10.0.0.1", 1))
    codes = [attacker.post("/api/login", json={"email": "manager@demo.circulens.app",
                                               "password": f"guess-{i}"}).status_code
             for i in range(9)]
    assert codes == [401] * 8 + [429]
    sign_in("manager")  # from another address, still works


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
