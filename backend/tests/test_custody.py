import uuid
from concurrent.futures import ThreadPoolExecutor
from datetime import UTC, datetime

import pytest
from conftest import ok, sign_in
from sqlalchemy import update

from app import custody
from app.assistant import queries
from app.assistant.parser import Reading
from app.models import Batch


def scan(worker, **more):
    return worker.post("/api/pickups/collect", json={
        "client_ref": uuid.uuid4().hex, "bin_id": "BIN-064", "material": "MIXED",
        "estimated_kg": 400, "lat": 19.1197, "lng": 72.9081, "accuracy_m": 10} | more)


def test_bin_to_buyer(worker, manager, anyone):
    """The whole journey, from a scan at the bin to a passport anyone can check."""
    pickup = ok(scan(worker))
    b = ok(manager.post("/api/batches", json={
        "pickup_id": pickup["id"], "intake_kg": 390, "contamination_pct": 8}), 201)
    assert (b["vendor_id"], b["material"], b["next_step"]) == ("V-03", "MIXED", "segregate")
    assert [e["type"] for e in b["events"]] == ["COLLECTED", "RECEIVED"]
    split = ok(manager.post(f"/api/batches/{b['id']}/segregate", json={
        "outputs": [{"material": "PET", "kg": 260}, {"material": "ALUMINIUM", "kg": 95}],
        "reject_kg": 32}))
    assert split["status"] == "SPLIT" and split["open_flags"] == 0
    child = next(f for f in split["family"] if f["material"] == "PET")
    ok(manager.post(f"/api/batches/{child['id']}/process",
                    json={"output_kg": 230, "duration_min": 50}))
    ok(manager.post(f"/api/batches/{child['id']}/grade", json={"grade": "A"}))
    match = ok(manager.get(f"/api/batches/{child['id']}/matches"))[0]
    done = ok(manager.post(f"/api/batches/{child['id']}/dispatch",
                           json={"partner_id": match["partner_id"]}))
    assert done["status"] == "DISPATCHED" and done["co2e_kg"] == pytest.approx(230 * 1.8)
    p = ok(anyone.get(f"/api/passports/{child['id']}"))
    assert p["ledger_matches"] and p["ledger_problem"] is None
    # The passport follows the material back through the split to the bin.
    assert '"place":"Powai Hiranandani"' in p["payload"]
    for private in ("Anand Recyclers", "Arvind", "Deepika", "V-03"):
        assert private not in p["payload"]


def test_steps_only_run_in_order(manager, receive):
    b = receive()
    url = f"/api/batches/{b['id']}"
    assert manager.post(f"{url}/grade", json={"grade": "A"}).status_code == 409
    assert manager.post(f"{url}/dispatch", json={"partner_id": "P-01"}).status_code == 409
    ok(manager.post(f"{url}/process", json={"output_kg": 264}))
    r = manager.post(f"{url}/process", json={"output_kg": 200})
    assert r.status_code == 409 and "processed" in r.json()["message"]


def test_mixed_must_be_sorted_first(manager, receive):
    b = receive(material="MIXED")
    assert manager.post(f"/api/batches/{b['id']}/process",
                        json={"output_kg": 200}).status_code == 409


@pytest.mark.parametrize(("body", "status"), [
    ({"intake_kg": 0}, 422), ({"intake_kg": -5}, 422), ({"intake_kg": 50_001}, 422),
    ({"intake_kg": "lots"}, 422), ({"vendor_id": "V-99"}, 422), ({"material": "GOLD"}, 422),
    ({"contamination_pct": 101}, 422), ({"surprise": 1}, 422),
])
def test_bad_intake_is_refused(manager, body, status):
    good = {"vendor_id": "V-01", "material": "PET", "intake_kg": 10}
    r = manager.post("/api/batches", json=good | body)
    assert r.status_code == status and r.json()["message"]


def test_typing_error_is_refused_but_small_gain_is_flagged(manager, receive):
    b = receive(300)
    url = f"/api/batches/{b['id']}/process"
    assert manager.post(url, json={"output_kg": 2640}).status_code == 422
    after = ok(manager.post(url, json={"output_kg": 330}))
    assert [(a["rule"], a["severity"]) for a in after["anomalies"]] == [("WEIGHT_GAIN", "HIGH")]


def test_serious_flag_blocks_sale_until_reviewed(manager, receive):
    b = receive(600)
    url = f"/api/batches/{b['id']}"
    after = ok(manager.post(f"{url}/process", json={"output_kg": 300, "duration_min": 120}))
    flag = next(a for a in after["anomalies"] if a["rule"] == "EXCESSIVE_LOSS")
    assert flag["evidence"] and "%" in flag["explanation"]
    ok(manager.post(f"{url}/grade", json={"grade": "A"}))
    blocked = manager.post(f"{url}/dispatch", json={"partner_id": "P-01"})
    assert blocked.status_code == 409 and "review" in blocked.json()["message"].lower()
    before = ok(manager.get(url))["trust_score"]
    for a in after["anomalies"]:
        ok(manager.post(f"/api/anomalies/{a['id']}/review",
                        json={"status": "DISMISSED", "note": "Scale was recalibrated"}))
    assert ok(manager.get(url))["trust_score"] > before
    ok(manager.post(f"{url}/dispatch", json={"partner_id": "P-01"}))
    late = manager.post(f"/api/anomalies/{flag['id']}/review",
                        json={"status": "CONFIRMED", "note": "Changed my mind"})
    assert late.status_code == 409


def test_unaccounted_weight_in_sorting(manager, receive):
    b = receive(500, "MIXED")
    after = ok(manager.post(f"/api/batches/{b['id']}/segregate", json={
        "outputs": [{"material": "PET", "kg": 300}], "reject_kg": 50}))
    assert "UNACCOUNTED" in [a["rule"] for a in after["anomalies"]]
    # One material out continues the same batch under its new name.
    assert (after["material"], after["status"], after["current_kg"]) == ("PET", "SEGREGATED", 300)


def test_same_scan_twice_is_one_pickup(worker):
    ref = uuid.uuid4().hex
    first, second = ok(scan(worker, client_ref=ref)), ok(scan(worker, client_ref=ref))
    assert first["id"] == second["id"]


def test_queued_scan_is_not_recorded_under_another_worker(worker):
    me = ok(worker.get("/api/me"))["id"]
    assert scan(worker, worker_id=me + 1).status_code == 401
    ok(scan(worker, worker_id=me))


def test_scan_far_from_bin_is_flagged(worker, manager):
    p = ok(scan(worker, lat=19.30, lng=72.90))
    assert p["distance_m"] > 15_000
    b = ok(manager.post("/api/batches", json={"pickup_id": p["id"], "intake_kg": 390}), 201)
    assert "FAR_FROM_BIN" in [a["rule"] for a in b["anomalies"]]
    again = manager.post("/api/batches", json={"pickup_id": p["id"], "intake_kg": 390})
    assert again.status_code == 409


def test_offline_scan_keeps_its_time_only_when_plausible(worker):
    old = ok(scan(worker, collected_at="2001-01-01T00:00:00Z"))
    assert not old["collected_at"].startswith("2001")
    assert scan(worker, collected_at="2026-12-01T10:00:00").status_code == 422


def test_two_people_processing_at_once_record_once(receive):
    b = receive()
    clients = [sign_in("manager") for _ in range(4)]
    with ThreadPoolExecutor(4) as pool:
        codes = list(pool.map(lambda c: c.post(f"/api/batches/{b['id']}/process",
                                               json={"output_kg": 264}).status_code, clients))
    assert sorted(codes) == [200, 409, 409, 409]


def test_one_pickup_weighed_in_twice_at_once_makes_one_batch(worker):
    pickup = ok(scan(worker))
    clients = [sign_in("manager") for _ in range(4)]
    with ThreadPoolExecutor(4) as pool:
        codes = list(pool.map(lambda c: c.post("/api/batches", json={
            "pickup_id": pickup["id"], "intake_kg": 390}).status_code, clients))
    assert sorted(codes) == [201, 409, 409, 409]


def test_rejected_grade_cannot_be_sold(manager, ready):
    b = ready(grade="REJECT")
    assert (b["status"], b["next_step"]) == ("REJECTED", None)


def test_buyer_who_cannot_take_the_lot(manager, ready):
    b = ready(material="OIL")
    blocked = next(m for m in ok(manager.get(f"/api/batches/{b['id']}/matches"))
                   if m["blocked_reason"])
    r = manager.post(f"/api/batches/{b['id']}/dispatch",
                     json={"partner_id": blocked["partner_id"]})
    assert r.status_code == 422 and r.json()["field"] == "partner_id"


def test_request_to_buy(buyer, manager, ready):
    b = ready(ask_price_per_kg=60)
    lot = next(x for x in ok(buyer.get("/api/lots")) if x["batch_id"] == b["id"])
    assert lot["fit"]["score"] > 0
    r = ok(buyer.post("/api/requests", json={"batch_id": b["id"], "offer_per_kg": 58}), 201)
    assert buyer.post("/api/requests", json={"batch_id": b["id"]}).status_code == 409
    ok(manager.post(f"/api/batches/{b['id']}/dispatch", json={"partner_id": r["partner_id"]}))
    mine = next(x for x in ok(buyer.get("/api/requests")) if x["id"] == r["id"])
    assert mine["status"] == "ACCEPTED" and mine["passport_ready"]
    assert b["id"] in [p["batch_id"] for p in ok(buyer.get("/api/passports"))]


def test_reports_balance(manager, brand, sold, receive):
    sold()
    receive(123)
    o = ok(manager.get("/api/overview?days=30"))
    into = {n["id"]: 0.0 for n in o["flow_nodes"]}
    out = dict(into)
    for link in o["flow_links"]:
        into[link["target"]] += link["kg"]
        out[link["source"]] += link["kg"]
    vendors = sum(out[n["id"]] for n in o["flow_nodes"] if n["kind"] == "vendor")
    assert vendors == pytest.approx(o["received_kg"]["value"], abs=1)
    month = o["generated_at"][:7]
    target = {"year": int(month[:4]), "material": "PET", "target_kg": 9000}
    assert manager.put("/api/epr/targets", json=target).status_code < 300
    e = ok(brand.get(f"/api/epr?from_month={month}&to_month={month}"))
    assert e["total_kg"] == pytest.approx(sum(x["kg"] for x in e["entries"]), abs=0.1)
    assert e["total_co2e_kg"] == pytest.approx(ok(brand.get("/api/carbon"))["total_co2e_kg"], abs=1)
    pet = next(m for m in e["materials"] if m["material"] == "PET")
    assert pet["target_kg"] == 750  # 9,000 a year, one month
    assert brand.get("/api/epr?from_month=2026-05&to_month=2026-01").status_code == 422


def test_search_treats_wildcards_as_text(manager, receive):
    b = receive()
    assert ok(manager.get(f"/api/batches?q={b['id'].lower()}"))["total"] == 1
    assert ok(manager.get("/api/batches?q=%25"))["total"] == 0


def test_days_and_months_follow_the_plants_clock(db, manager, sold):
    """A sale at 00:30 on 1 July in Mumbai is 19:00 on 30 June in UTC. It belongs to July."""
    b = sold()
    at = datetime(2025, 6, 30, 19, tzinfo=UTC)
    assert custody._new_id(db, Batch, "B", at).startswith("B-20250701-")
    db.execute(update(Batch).where(Batch.id == b["id"]).values(dispatched_at=at))
    db.commit()

    def entries(month):
        r = ok(manager.get(f"/api/epr?from_month={month}&to_month={month}"))
        return [e["batch_id"] for e in r["entries"]]

    assert b["id"] in entries("2025-07") and b["id"] not in entries("2025-06")
    months = queries.run(db, Reading(intent="QUERY", metric="dispatched", group_by="month"))["rows"]
    assert "2025-07" in dict(months) and "2025-06" not in dict(months)
