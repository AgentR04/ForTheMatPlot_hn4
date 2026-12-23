"""WhatsApp Business Cloud API. Same reader, same drafts, same ledger as every other channel."""

import hashlib
import hmac
import logging
from datetime import UTC, datetime, timedelta

import httpx
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError

from . import security
from .assistant import service
from .assistant.parser import NO, YES, normalise
from .config import get_settings
from .db import SessionLocal
from .errors import DomainError
from .models import AssistantTurn, Channel, User

log = logging.getLogger("circulens.whatsapp")


def signature_valid(body: bytes, header: str | None) -> bool:
    secret = get_settings().whatsapp_app_secret
    expected = "sha256=" + hmac.new(secret.encode(), body, hashlib.sha256).hexdigest()
    return bool(secret and header) and hmac.compare_digest(expected, header)


def messages(payload: dict) -> list[tuple[str, str, str, datetime]]:
    """(message id, sender phone, text, sent at) for each text message in a webhook call."""
    found = []
    for entry in payload.get("entry") or []:
        for change in entry.get("changes") or []:
            for m in (change.get("value") or {}).get("messages") or []:
                if m.get("type") == "text":
                    sent = datetime.fromtimestamp(int(m["timestamp"]), UTC)
                    found.append((m["id"], m["from"], m["text"]["body"][:1000], sent))
    return found


def render(reply: dict) -> str:
    lines = [reply["text"]]
    lines += [f"{f['label']}: {f['value']}" for f in reply.get("fields", [])]
    lines += [": ".join(row) for row in reply.get("rows", [])]
    if reply["kind"] == "draft":
        lines.append("Reply YES to record it or NO to cancel.")
    return "\n".join(lines)


def respond(message_id: str, phone: str, text: str, sent: datetime) -> str | None:
    """Return the reply, or None if this message was already handled."""
    with SessionLocal() as db:
        if db.scalar(select(AssistantTurn.id).where(AssistantTurn.external_id == message_id)):
            return None
        digits = phone.lstrip("+")
        user = db.scalar(select(User).where(User.phone.in_([digits, f"+{digits}"]), User.active))
        if user is None or not security.account_allowed(user):
            return "This number is not registered. Ask your plant manager to add it."
        word = normalise(text).strip(" .!")
        try:
            if word in YES | NO:
                pending = service.pending(db, user, Channel.WHATSAPP)
                # A late or repeated YES must not confirm a draft written after it was sent.
                # WhatsApp times are whole seconds, hence the allowance.
                if pending and sent >= pending.created_at - timedelta(seconds=2):
                    turn = service.settle(db, user, pending.id, word in YES, message_id)
                    return render(turn.reply)
                return "There is nothing waiting for a yes or no."
            turn = service.handle(db, user, text, Channel.WHATSAPP, external_id=message_id)
            return render(turn.reply)
        except IntegrityError:
            return None  # the same message arrived twice at once
        except DomainError as exc:
            return exc.message


def handle_payload(payload: dict) -> None:
    for message_id, phone, text, sent in messages(payload):
        try:
            answer = respond(message_id, phone, text, sent)
            if answer:
                send(phone, answer)
        except Exception:
            log.exception("could not handle WhatsApp message %s", message_id)


def send(phone: str, text: str) -> None:
    s = get_settings()
    response = httpx.post(
        f"https://graph.facebook.com/v23.0/{s.whatsapp_phone_id}/messages", timeout=15,
        headers={"Authorization": f"Bearer {s.whatsapp_token}"},
        json={"messaging_product": "whatsapp", "to": phone, "type": "text",
              "text": {"body": text[:4000]}})
    response.raise_for_status()
