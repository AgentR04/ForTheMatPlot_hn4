"""One migrated database per run. Set TEST_DATABASE_URL to an empty PostgreSQL database to run the
same tests there. Records cannot be deleted by design, so tests use their own batches instead of
expecting an empty plant."""

import os
import tempfile
from pathlib import Path

TMP = Path(tempfile.mkdtemp(prefix="circulens-test-"))
os.environ.update({
    "CIRCULENS_DATABASE_URL": os.environ.get("TEST_DATABASE_URL")
    or f"sqlite:///{(TMP / 'test.db').as_posix()}",
    "CIRCULENS_DATA_DIR": str(TMP),
    "CIRCULENS_STATIC_DIR": str(TMP / "dist"),
    "CIRCULENS_PUBLIC_URL": "https://plant.example",
    "CIRCULENS_DEMO": "true",
    "CIRCULENS_LLM_ENABLED": "false",
    "CIRCULENS_AUDITOR_INTERVAL_HOURS": "0",
    "CIRCULENS_SIGNING_KEY_PEM": "",
    "CIRCULENS_RETIRED_PUBLIC_KEYS": "",
    "CIRCULENS_WHATSAPP_TOKEN": "t",
    "CIRCULENS_WHATSAPP_PHONE_ID": "1",
    "CIRCULENS_WHATSAPP_VERIFY_TOKEN": "verify-me",
    "CIRCULENS_WHATSAPP_APP_SECRET": "app-secret",
})
(TMP / "dist" / "assets").mkdir(parents=True)
(TMP / "dist" / "index.html").write_text("<title>app shell</title>")
(TMP / "dist" / "assets" / "a-1.js").write_text("1")
(TMP / "outside.txt").write_text("private")

import pytest  # noqa: E402
from alembic import command  # noqa: E402
from alembic.config import Config  # noqa: E402
from fastapi.testclient import TestClient  # noqa: E402

from app import ml, security  # noqa: E402
from app.api import DEMO_PASSWORD  # noqa: E402
from app.db import SessionLocal  # noqa: E402
from app.main import app  # noqa: E402
from app.seed import _master  # noqa: E402

BACKEND = Path(__file__).resolve().parent.parent


@pytest.fixture(scope="session", autouse=True)
def plant():
    config = Config(BACKEND / "alembic.ini")
    config.set_main_option("script_location", str(BACKEND / "migrations"))
    command.upgrade(config, "head")
    ml.train(n=1500)
    with SessionLocal() as db:
        _master(db)
        db.commit()


@pytest.fixture(autouse=True)
def fresh_limits():
    security.login_failures.hits.clear()
    security.assistant_use.hits.clear()


@pytest.fixture
def db(plant):
    with SessionLocal() as session:
        yield session


def sign_in(who: str, address: str = "testclient") -> TestClient:
    client = TestClient(app, client=(address, 50000))
    r = client.post("/api/login", json={"email": f"{who}@demo.circulens.app",
                                        "password": DEMO_PASSWORD})
    assert r.status_code == 200, r.text
    return client


@pytest.fixture
def anyone(plant):
    return TestClient(app)


@pytest.fixture
def manager(plant):
    return sign_in("manager")


@pytest.fixture
def worker(plant):
    return sign_in("worker")


@pytest.fixture
def buyer(plant):
    return sign_in("buyer")


@pytest.fixture
def brand(plant):
    return sign_in("brand")


def ok(response, status=200):
    assert response.status_code == status, response.text
    return response.json()


@pytest.fixture
def receive(manager):
    def go(kg=300, material="PET", vendor="V-01", **more):
        return ok(manager.post("/api/batches", json={
            "vendor_id": vendor, "material": material, "intake_kg": kg, **more}), 201)
    return go


@pytest.fixture
def ready(manager, receive):
    """A batch graded and ready to sell."""
    def go(kg=600, out=None, material="PET", grade="A", **more):
        b = receive(kg, material)
        ok(manager.post(f"/api/batches/{b['id']}/process", json={
            "output_kg": out or kg * 0.88, "duration_min": kg / 5}))
        return ok(manager.post(f"/api/batches/{b['id']}/grade", json={"grade": grade, **more}))
    return go


@pytest.fixture
def sold(manager, ready):
    def go(**more):
        b = ready(**more)
        partner = ok(manager.get(f"/api/batches/{b['id']}/matches"))[0]
        assert not partner["blocked_reason"]
        return ok(manager.post(f"/api/batches/{b['id']}/dispatch",
                               json={"partner_id": partner["partner_id"]}))
    return go
