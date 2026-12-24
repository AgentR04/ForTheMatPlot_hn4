"""Message in, reply out. Nothing is recorded until a person confirms the draft."""

import time
from datetime import timedelta

from sqlalchemy import select, update
from sqlalchemy.orm import Session

from .. import custody, ml
from ..config import get_settings
from ..db import utcnow
from ..domain import MATERIALS, kg
from ..errors import Conflict, DomainError, Forbidden, NotFound
from ..models import (
    AssistantTurn,
    Batch,
    BatchStatus,
    Bin,
    Channel,
    Material,
    Partner,
    Role,
    User,
    Vendor,
)
from . import llm, queries
from .parser import MATERIAL_WORDS, Reading, has, match_name, normalise, read

DRAFT_TTL = timedelta(minutes=30)
FOLLOW_UP_TTL = timedelta(minutes=10)
ACTIONS = {
    Role.MANAGER: {"INTAKE", "PROCESS", "DISPATCH"},
    Role.WORKER: {"PICKUP"},
}
HELP = {
    Role.MANAGER: "I can log a purchase, a processing result or a dispatch, and answer questions "
                  "about your records. Try “Bought 300 kg PET from Rajan Traders” or “Which vendor "
                  "had the most loss last month?”",
    Role.WORKER: "Tell me the bin and the weight, like “Picked up 40 kg PET from BIN-042”.",
}


def complete(r: Reading) -> bool:
    """The rules found an intent and every fact it needs, so the model has nothing to add."""
    return {
        "INTAKE": r.material and r.vendor_id and r.quantities,
        "PICKUP": r.bin_id and r.quantities,
        "PROCESS": r.batch_id and r.quantities,
        "DISPATCH": r.batch_id and r.partner_id,
        "FORECAST": r.material and r.quantities,
        "QUERY": r.metric,
    }.get(r.intent) not in (None, False, "", [])


def understand(text: str, vendors: dict, partners: dict, use_model: bool = True,
               now=None) -> tuple[Reading, str, int]:
    """Combine the two readers. The model decides meaning; the text decides facts."""
    r = read(text, vendors, partners, now)
    if not use_model or complete(r):
        return r, "rules", 0
    m, retries = llm.read(text)
    if m is None:
        return r, "rules", retries
    return merge(r, m, text, vendors, partners), f"{get_settings().llm_model} + rules", retries


def merge(r: Reading, m: "llm.ModelReading", text: str, vendors: dict, partners: dict) -> Reading:
    t = normalise(text)
    # The parser only names an intent when it saw a word for it, so it wins when it has one.
    if r.intent == "OTHER" and m.intent != "OTHER":
        # A model may call small talk a purchase. Require something to act on.
        if m.intent == "QUERY" or r.quantities or r.batch_id:
            r.intent = m.intent
    if r.material is None and m.material and m.material != "MIXED":
        # Accept a material the parser missed only if a word in the text resembles it.
        words = t.split()
        if any(len(w) > 3 and match_name(w, {"x": k}, 0.75)
               for w in words for k in MATERIAL_WORDS[m.material]):
            r.material = m.material
    if m.quantity_kg in r.quantities:
        r.quantity_kg = m.quantity_kg if r.intent != "PROCESS" else r.quantity_kg
    if m.name and has(t, [normalise(m.name)]):
        r.vendor_id = r.vendor_id or match_name(m.name, vendors, 0.72)
        r.partner_id = r.partner_id or match_name(m.name, partners, 0.72)
    if r.intent == "QUERY" and r.metric != "batch":
        r.metric = r.metric or m.metric
        r.group_by = r.group_by or m.group_by
    return r


def _clarify(text: str) -> dict:
    return {"kind": "clarify", "text": text}


def _field(key: str, label: str, value: str) -> dict:
    return {"key": key, "label": label, "value": value}


def _draft(db: Session, user: User, r: Reading) -> tuple[dict, dict | None]:
    """Return the reply and, if complete, the arguments to run on confirmation."""
    partial = {"intent": r.intent, "material": r.material, "quantity_kg": r.quantity_kg,
               "vendor_id": r.vendor_id, "partner_id": r.partner_id, "bin_id": r.bin_id,
               "batch_id": r.batch_id, "contamination_pct": r.contamination_pct,
               "duration_min": r.duration_min}
    material = MATERIALS[Material(r.material)].label if r.material else None
    if r.quantity_kg is not None and not 0 < r.quantity_kg <= 50_000:
        return _clarify("That weight looks wrong. How many kg was it?"), partial

    if r.intent == "INTAKE":
        if r.quantity_kg is None:
            return _clarify("How many kg came in?"), partial
        if r.material is None:
            return _clarify("What material is it?"), partial
        if r.vendor_id is None:
            names = ", ".join(db.scalars(
                select(Vendor.name).where(Vendor.active).order_by(Vendor.name)))
            return _clarify(f"Which vendor is it from? You have {names}."), partial
        vendor = db.get(Vendor, r.vendor_id)
        fields = [_field("vendor", "Vendor", vendor.name), _field("material", "Material", material),
                  _field("weight", "Weight", kg(r.quantity_kg))]
        if r.contamination_pct is not None:
            fields.append(_field("contamination", "Contamination", f"{r.contamination_pct:g}%"))
        text = f"Weigh in {kg(r.quantity_kg)} of {material} from {vendor.name}?"
        if r.material != Material.MIXED:
            p = ml.predict_yield(r.material, r.quantity_kg, r.contamination_pct,
                                 ml.vendor_contamination(db, vendor.id), utcnow().month)
            if p:
                fields.append(_field(
                    "expected", "Expected output",
                    f"{kg(r.quantity_kg * p.low / 100)} to {kg(r.quantity_kg * p.high / 100)}"))
        return {"kind": "draft", "text": text, "fields": fields}, partial

    if r.intent == "PICKUP":
        if r.bin_id is None:
            return _clarify("Which bin? The number is on its label, like BIN-042."), partial
        bin_ = db.get(Bin, r.bin_id)
        if bin_ is None or not bin_.active:
            partial["bin_id"] = None
            return _clarify(f"I can't find {r.bin_id}. Check the number on the label."), partial
        if r.quantity_kg is None:
            return _clarify("About how many kg?"), partial
        chosen = r.material or bin_.material
        partial["material"] = chosen
        label = MATERIALS[Material(chosen)].label
        return {"kind": "draft", "text": f"Log {kg(r.quantity_kg)} of {label} from {bin_.name}?",
                "fields": [_field("bin", "Bin", f"{bin_.id}, {bin_.name}"),
                           _field("material", "Material", label),
                           _field("weight", "Estimated weight", kg(r.quantity_kg))]}, partial

    if r.batch_id is None:
        verb = "processed" if r.intent == "PROCESS" else "dispatched"
        return _clarify(f"Which batch was {verb}? Give its number, like B-20260325-7K3Q."), partial
    batch = db.get(Batch, r.batch_id)
    if batch is None:
        partial["batch_id"] = None
        return _clarify(f"There is no batch {r.batch_id}. Check the number on the tag."), partial

    if r.intent == "PROCESS":
        if batch.status not in (BatchStatus.RECEIVED, BatchStatus.SEGREGATED):
            return {"kind": "refused", "text": f"{batch.id} is already {batch.status.lower()}.",
                    "link": f"/batches/{batch.id}"}, None
        if r.quantity_kg is None:
            return _clarify(f"{batch.id} went in at {kg(batch.current_kg)}. "
                            "How many kg came out?"), partial
        fields = [_field("batch", "Batch", batch.id), _field("in", "In", kg(batch.current_kg)),
                  _field("out", "Out", kg(r.quantity_kg))]
        if r.duration_min:
            fields.append(_field("time", "Time", f"{r.duration_min:g} minutes"))
        return {"kind": "draft", "fields": fields,
                "text": f"Record {kg(r.quantity_kg)} out of {batch.id}?"}, partial

    if batch.status != BatchStatus.READY:
        return {"kind": "refused", "link": f"/batches/{batch.id}",
                "text": f"{batch.id} is {batch.status.lower()}. Grade it before dispatch."}, None
    if r.partner_id is None:
        options = [m for m in custody.match_partners(db, batch) if not m["blocked_reason"]][:3]
        if not options:
            return {"kind": "refused", "text": "No registered buyer takes this lot.",
                    "link": f"/batches/{batch.id}"}, None
        names = "; ".join(f"{o['name']} ({o['score']}/100)" for o in options)
        return _clarify(f"Who is buying {batch.id}? Best matches: {names}."), partial
    partner = db.get(Partner, r.partner_id)
    return {"kind": "draft",
            "text": f"Dispatch {batch.id} to {partner.name}? Its passport will be sealed and "
                    "cannot be changed.",
            "fields": [_field("batch", "Batch", batch.id),
                       _field("weight", "Weight", kg(batch.current_kg)),
                       _field("buyer", "Buyer", partner.name)]}, partial


def _forecast(db: Session, r: Reading) -> dict:
    if r.material in (None, Material.MIXED):
        return _clarify("Which material? I can estimate one material at a time.")
    dirt = ml.vendor_contamination(db, r.vendor_id) if r.vendor_id else None
    p = ml.predict_yield(r.material, r.quantity_kg, r.contamination_pct, dirt, utcnow().month)
    if p is None:
        return {"kind": "refused", "text": "The yield model has not been trained yet."}
    label = MATERIALS[Material(r.material)].label
    source = f" from {db.get(Vendor, r.vendor_id).name}" if r.vendor_id else ""
    return {"kind": "answer",
            "text": f"Expect about {kg(r.quantity_kg * p.mid / 100)} from {kg(r.quantity_kg)} of "
                    f"{label}{source}. Four times in five it lands between "
                    f"{kg(r.quantity_kg * p.low / 100)} and {kg(r.quantity_kg * p.high / 100)}."}


def own_turns(user: User, visit: str | None) -> tuple:
    return AssistantTurn.user_id == user.id, AssistantTurn.visit == visit


def _resume(db: Session, user: User, r: Reading, visit: str | None) -> Reading:
    """If the last reply was a question, treat a short answer as filling the gap."""
    last = db.scalar(select(AssistantTurn).where(*own_turns(user, visit))
                     .order_by(AssistantTurn.id.desc()).limit(1))
    if (last is None or last.reply["kind"] != "clarify" or not last.draft
            or last.created_at < utcnow() - FOLLOW_UP_TTL):
        return r
    if r.intent not in ("OTHER", last.draft["intent"]):
        return r
    r.intent = last.draft["intent"]
    for key, value in last.draft.items():
        if key != "intent" and getattr(r, key) is None:
            setattr(r, key, value)
    return r


def _bare_number(text: str) -> float | None:
    t = normalise(text).replace(",", "")
    try:
        return float(t)
    except ValueError:
        return None


def handle(db: Session, user: User, text: str, channel: str = Channel.WEBCHAT,
           external_id: str | None = None, visit: str | None = None) -> AssistantTurn:
    # Checked here, not only on the web route, so that no channel can skip it.
    if Role(user.role) not in ACTIONS:
        raise Forbidden("Your account does not have access to the assistant.")
    started = time.perf_counter()
    vendors = dict(db.execute(select(Vendor.id, Vendor.name).where(Vendor.active)).all())
    partners = dict(db.execute(select(Partner.id, Partner.name).where(Partner.active)).all())
    db.commit()  # do not hold a connection while the model thinks
    r, reader, retries = understand(text, vendors, partners)
    if r.quantity_kg is None and (n := _bare_number(text)) is not None:
        r.quantity_kg = n
    r = _resume(db, user, r, visit)
    draft = None
    role = Role(user.role)
    try:
        if r.intent in ("INTAKE", "PICKUP") and role in ACTIONS:
            # A worker's "received 40 kg from BIN-042" is a pickup; a manager's is an intake.
            r.intent = "PICKUP" if role == Role.WORKER else "INTAKE"
        if r.intent in ("INTAKE", "PICKUP", "PROCESS", "DISPATCH"):
            if r.intent not in ACTIONS.get(role, set()):
                reply = {"kind": "refused", "text": "Your account cannot record that step."}
            else:
                reply, draft = _draft(db, user, r)
        elif r.intent in ("QUERY", "FORECAST") and role == Role.WORKER:
            reply = queries.my_pickups(db, user)
        elif r.intent == "FORECAST":
            reply = _forecast(db, r)
        elif r.intent == "QUERY" and r.metric == "batch":
            reply = queries.batch_status(db, r.batch_id)
        elif r.intent == "QUERY" and (r.metric or r.material or r.vendor_id):
            reply = queries.run(db, r)
        else:
            reply = {"kind": "answer", "text": HELP[role]}
    except NotFound as exc:
        reply = {"kind": "refused", "text": exc.message}
    turn = AssistantTurn(
        user_id=user.id, visit=visit, channel=channel, external_id=external_id, text=text,
        reply=reply,
        intent=r.intent, reader=reader, retries=retries, draft=draft,
        draft_status="PENDING" if reply["kind"] == "draft" else None,
        latency_ms=round((time.perf_counter() - started) * 1000))
    db.add(turn)
    db.commit()
    return turn


def pending(db: Session, user: User, channel: str,
            visit: str | None = None) -> AssistantTurn | None:
    """The newest draft in this channel that is waiting for a yes or no."""
    return db.scalar(
        select(AssistantTurn)
        .where(*own_turns(user, visit), AssistantTurn.channel == channel,
               AssistantTurn.draft_status == "PENDING")
        .order_by(AssistantTurn.id.desc()).limit(1))


def settle(db: Session, user: User, turn_id: int, accept: bool,
           external_id: str | None = None, visit: str | None = None) -> AssistantTurn:
    """external_id is the message that settled it. Stored in the same transaction, so a message
    delivered twice cannot settle two drafts."""
    turn = db.get(AssistantTurn, turn_id)
    if turn is None or turn.user_id != user.id or turn.visit != visit:
        raise NotFound("That draft was not found.")
    # Claim it in one statement, so a double tap cannot record twice.
    claimed = db.execute(
        update(AssistantTurn)
        .where(AssistantTurn.id == turn_id, AssistantTurn.draft_status == "PENDING")
        .values(draft_status="DONE" if accept else "CANCELLED")
        .execution_options(synchronize_session=False))
    if claimed.rowcount != 1:
        raise Conflict("That draft was already settled.")
    if not accept:
        if external_id:
            turn = AssistantTurn(
                user_id=user.id, visit=visit, channel=turn.channel, external_id=external_id,
                text="Cancelled", intent=turn.intent, reader="confirmation",
                reply={"kind": "done", "text": "Cancelled. Nothing was recorded."})
            db.add(turn)
        db.commit()
        db.refresh(turn)
        return turn
    if turn.created_at < utcnow() - DRAFT_TTL:
        db.rollback()
        raise Conflict("That draft is over 30 minutes old. Send the message again.")
    d = turn.draft
    if d["intent"] not in ACTIONS.get(Role(user.role), set()):
        raise DomainError("Your account cannot record that step.")
    if d["intent"] == "INTAKE":
        batch = custody.receive(db, user, vendor_id=d["vendor_id"], material=d["material"],
                                intake_kg=d["quantity_kg"], channel=turn.channel,
                                contamination_pct=d["contamination_pct"])
        done, link = f"Weighed in as {batch.id}.", f"/batches/{batch.id}"
    elif d["intent"] == "PICKUP":
        custody.collect(db, user, bin_id=d["bin_id"], material=d["material"],
                        estimated_kg=d["quantity_kg"], client_ref=f"turn-{turn.id}",
                        channel=turn.channel)
        done, link = f"Pickup from {d['bin_id']} logged.", "/pickups"
    elif d["intent"] == "PROCESS":
        batch = custody.process(db, user, custody.get_batch(db, d["batch_id"]),
                                output_kg=d["quantity_kg"], duration_min=d["duration_min"],
                                channel=turn.channel)
        done, link = f"Recorded on {batch.id}.", f"/batches/{batch.id}"
        if batch.anomalies:
            done += f" Flagged: {batch.anomalies[-1].explanation}"
    else:
        passport = custody.dispatch(db, user, custody.get_batch(db, d["batch_id"]),
                                    partner_id=d["partner_id"], channel=turn.channel)
        done = f"{passport.batch_id} dispatched and its passport sealed."
        link = f"/passport/{passport.batch_id}"
    result = AssistantTurn(
        user_id=user.id, visit=visit, channel=turn.channel, external_id=external_id,
        text="Confirmed",
        intent=d["intent"], reader="confirmation",
        reply={"kind": "done", "text": done, "link": link})
    db.add(result)
    db.commit()
    return result
