import hashlib
import hmac
import json
import time
import uuid

import pytest
from conftest import ok
from sqlalchemy import func, select

from app import whatsapp
from app.assistant import llm, service
from app.assistant.parser import Reading, read
from app.models import Batch, User
from evals.run import NOW, P, V


def say(client, text):
    return ok(client.post("/api/assistant", json={"text": text}))


def count(db):
    db.rollback()
    return db.scalar(select(func.count()).select_from(Batch))


def test_nothing_is_recorded_until_confirmed(manager, db):
    before = count(db)
    turn = say(manager, "Bought 300 kg PET from Rajan Traders, 6% contaminated")
    assert turn["reply"]["kind"] == "draft" and count(db) == before
    assert "Expected output" in [f["label"] for f in turn["reply"]["fields"]]
    done = ok(manager.post(f"/api/assistant/{turn['id']}/confirm"))
    assert done["reply"]["kind"] == "done" and count(db) == before + 1
    assert manager.post(f"/api/assistant/{turn['id']}/confirm").status_code == 409
    assert count(db) == before + 1


def test_missing_facts_are_asked_for(manager):
    assert "How many kg" in say(manager, "Got some PET from Rajan")["reply"]["text"]
    turn = say(manager, "120")
    assert turn["reply"]["kind"] == "draft" and "120 kg" in turn["reply"]["text"]
    ok(manager.post(f"/api/assistant/{turn['id']}/cancel"))


def test_a_draft_belongs_to_its_author(manager, worker):
    turn = say(manager, "Bought 90 kg PET from Rajan Traders")
    assert worker.post(f"/api/assistant/{turn['id']}/confirm").status_code == 404


def test_workers_cannot_sell(worker):
    assert say(worker, "Send B-20261201-7K3Q to Thane Polyfibre")["reply"]["kind"] == "refused"


def test_answers_come_from_the_records(manager, receive):
    receive(77.5, "EWASTE", "V-05")
    reply = say(manager, "How much e-waste did we receive this month from Mumbai Plastics Hub?")
    assert reply["reply"]["kind"] == "answer" and "77.5 kg" in reply["reply"]["text"]


def test_process_and_dispatch_by_message(manager, receive):
    b = receive(400)
    turn = say(manager, f"Processed {b['id']}, 400 kg in, 352 kg out in 80 minutes")
    ok(manager.post(f"/api/assistant/{turn['id']}/confirm"))
    ok(manager.post(f"/api/batches/{b['id']}/grade", json={"grade": "A"}))
    turn = say(manager, f"Send {b['id']} to Thane Polyfibre")
    assert ok(manager.post(f"/api/assistant/{turn['id']}/confirm"))["reply"]["link"] \
        == f"/passport/{b['id']}"


def test_vendor_scores_and_sealed_batches(manager, receive):
    receive(60)
    turn = say(manager, "query vendor score by vendor")["reply"]
    assert "of 100" in turn["text"] and turn["columns"] == ["Vendor", "Trust score"]
    b = manager.get("/api/batches", params={"status": "DISPATCHED"}).json()
    b = (b["items"] if isinstance(b, dict) else b)[0]["id"]
    assert "passport is sealed" in say(manager, f"Check if batch {b} is sealed")["reply"]["text"]


def test_an_unknown_batch_number_is_not_ignored(manager):
    """We never print 0 or 1, so a number with one was misread. Say so."""
    reply = say(manager, "processed batch B-20260325-0011, 222 kg out")["reply"]
    assert reply["kind"] == "clarify" and "no batch B-20260325-0011" in reply["text"]
    assert read("B-20261130 sold", V, P, NOW).batch_id is None


@pytest.mark.parametrize(("text", "metric", "material"), [
    ("how much did we lose last month?", "loss", None),
    ("मागील महिन्यात किती कचरा आला?", "received", None),
    ("how much mixed came in?", "received", "MIXED")])
def test_questions_the_review_found(text, metric, material):
    r = read(text, V, P, NOW)
    assert (r.intent, r.metric, r.material) == ("QUERY", metric, material)


def test_the_model_cannot_invent_facts():
    """A model reading that disagrees with the message changes nothing that would be recorded."""
    text = "maal aaya 50 kg"
    lie = llm.ModelReading(intent="INTAKE", material="ALUMINIUM", quantity_kg=5000,
                           name="Rajan Traders", metric=None, group_by=None)
    r = service.merge(read(text, V, P, NOW), lie, text, V, P)
    assert (r.quantity_kg, r.material, r.vendor_id) == (50, None, None)
    chat = service.merge(Reading(), lie, "good morning", V, P)
    assert chat.intent == "OTHER"


def test_model_failure_falls_back_to_rules(monkeypatch):
    monkeypatch.setattr(llm, "read", lambda _: (None, 2))
    r, reader, retries = service.understand("Bought PET from Rajan Traders", V, P)
    assert (r.vendor_id, reader, retries) == ("V-01", "rules", 2)


def test_model_is_not_asked_when_the_rules_have_every_fact(monkeypatch):
    monkeypatch.setattr(llm, "read", lambda _: pytest.fail("asked the model"))
    assert service.understand("Bought 300 kg PET from Rajan Traders", V, P)[1] == "rules"


def test_typed_yes_confirms_like_the_button(manager, db):
    before = count(db)
    turn = say(manager, "Bought 61 kg PET from Rajan Traders")
    assert say(manager, "Yes")["reply"]["kind"] == "done" and count(db) == before + 1
    assert manager.post(f"/api/assistant/{turn['id']}/confirm").status_code == 409


@pytest.mark.parametrize(("text", "vendor"), [
    ("मुंबई प्लास्टिक्स से 20 किलो", "V-05"), ("राजन ट्रेडर्स", "V-01"),
    ("rajen treders", "V-01"), ("what is the price today", None),
])
def test_vendor_names_survive_spelling(text, vendor):
    assert read(text, V, P, NOW).vendor_id == vendor


# WhatsApp


def hook(client, text, message_id=None, at=None, secret="app-secret",  # noqa: S107
         phone="919800000001"):
    message = {"id": message_id or uuid.uuid4().hex, "from": phone, "type": "text",
               "timestamp": str(int(at or time.time())), "text": {"body": text}}
    body = json.dumps({"entry": [{"changes": [{"value": {"messages": [message]}}]}]}).encode()
    sig = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return client.post("/api/whatsapp", content=body, headers={"x-hub-signature-256": sig})


@pytest.fixture
def sent(monkeypatch):
    out = []
    monkeypatch.setattr(whatsapp, "send", lambda phone, text: out.append(text))
    return out


def test_whatsapp_needs_metas_signature(anyone, sent):
    assert hook(anyone, "hello", secret="guess").status_code == 403
    assert anyone.post("/api/whatsapp", content=b"{}").status_code == 403
    assert sent == []


def test_whatsapp_handshake(anyone):
    q = {"hub.mode": "subscribe", "hub.verify_token": "verify-me", "hub.challenge": "42"}
    assert anyone.get("/api/whatsapp", params=q).text == "42"
    assert anyone.get("/api/whatsapp",
                      params=q | {"hub.verify_token": "no"}).status_code == 403


def test_whatsapp_records_once_even_if_delivered_twice(anyone, sent, db):
    before = count(db)
    ok(hook(anyone, "Rajan se 250 kilo botal kharida", "m-1"))
    ok(hook(anyone, "Rajan se 250 kilo botal kharida", "m-1"))
    assert len(sent) == 1 and "Reply YES" in sent[0]
    ok(hook(anyone, "haan", "m-2"))
    ok(hook(anyone, "haan", "m-2"))
    assert len(sent) == 2 and "Weighed in as" in sent[1] and count(db) == before + 1


def test_late_yes_does_not_confirm_a_newer_draft(anyone, sent, db):
    before = count(db)
    ok(hook(anyone, "Rajan se 40 kilo botal kharida"))
    ok(hook(anyone, "yes", at=time.time() - 600))
    assert "nothing waiting" in sent[-1] and count(db) == before
    ok(hook(anyone, "no"))
    assert "Nothing was recorded" in sent[-1]


@pytest.mark.parametrize(("who", "phone"), [("buyer", "919800000008"), ("brand", "919800000009")])
def test_whatsapp_gives_outsiders_no_plant_records(anyone, sent, db, who, phone):
    user = db.scalar(select(User).where(User.email == f"{who}@demo.circulens.app"))
    user.phone = phone
    db.commit()
    for text in ("Which vendor had the most loss?", "What is in stock?",
                 "Where is B-20261201-7K3Q?", "How much will I get from 500 kg PET?"):
        ok(hook(anyone, text, phone=phone))
    assert set(sent) == {"Your account does not have access to the assistant."}


def test_whatsapp_unknown_number(anyone, sent):
    ok(hook(anyone, "hello", phone="15550001111"))
    assert "not registered" in sent[0]
