"""The language model reads; it never writes or answers. Any OpenAI-compatible server works."""

import json
import logging
import threading
import time

import httpx
from pydantic import BaseModel, ConfigDict, ValidationError

from ..config import get_settings
from .parser import GROUPS, INTENTS, METRICS

log = logging.getLogger("circulens.llm")
MATERIALS = ("PET", "HDPE", "ALUMINIUM", "CARDBOARD", "EWASTE", "OIL", "MIXED")
MAX_RETRIES = 2
PROMPT_VERSION = "2026-12-1"


def _nullable(*values: str) -> dict:
    return {"anyOf": [{"type": "string", "enum": list(values)}, {"type": "null"}]}


_NUM = {"anyOf": [{"type": "number"}, {"type": "null"}]}
_STR = {"anyOf": [{"type": "string"}, {"type": "null"}]}
SCHEMA = {
    "type": "object",
    "additionalProperties": False,
    "properties": {
        "intent": {"type": "string", "enum": list(INTENTS)},
        "material": _nullable(*MATERIALS),
        "quantity_kg": _NUM,
        "name": _STR,
        "metric": _nullable(*[m for m in METRICS if m not in ("batch", "trust")]),
        "group_by": _nullable(*GROUPS),
    },
    "required": ["intent", "material", "quantity_kg", "name", "metric", "group_by"],
}


class ModelReading(BaseModel):
    model_config = ConfigDict(extra="forbid")
    intent: str
    material: str | None
    quantity_kg: float | None
    name: str | None
    metric: str | None
    group_by: str | None


SYSTEM = """You read messages from a recycling plant in India. Messages may be English, Hindi, \
Marathi or a mix. Return ONLY valid JSON. Use null for anything not stated. Never guess.

intent:
INTAKE = material was bought, received or arrived at the plant
PICKUP = a worker collected material from a street bin
PROCESS = a batch was washed, shredded, melted or baled
DISPATCH = a batch is sold or sent to a buyer
QUERY = a question about past records
FORECAST = asks what output to expect from a quantity
OTHER = anything else

name = the vendor or buyer named in the message
metric (QUERY only): received, dispatched, yield, loss, co2e, flags (problems), stock (in the \
plant now), contamination (how dirty), loads (count)
group_by (QUERY only): material, vendor or month, when a breakdown or "which" is asked

Message: Rajan se 250 kilo botal kharida
{"intent":"INTAKE","material":"PET","quantity_kg":250,"name":"Rajan","metric":null,"group_by":null}
Message: which supplier brings the dirtiest cardboard?
{"intent":"QUERY","material":"CARDBOARD","quantity_kg":null,"name":null,\
"metric":"contamination","group_by":"vendor"}"""

_lock = threading.Lock()
_down_until = 0.0


def available() -> bool:
    return get_settings().llm_enabled and time.monotonic() >= _down_until


def _trip(reason: str) -> None:
    """Stop trying for a minute, so an unreachable model costs one slow message, not all."""
    global _down_until
    with _lock:
        _down_until = time.monotonic() + 60
    log.warning("language model unavailable for 60 s: %s", reason)


def reachable() -> bool:
    s = get_settings()
    if not s.llm_enabled:
        return False
    try:
        r = httpx.get(f"{s.llm_base_url}/models", timeout=2, headers=_headers())
        return r.is_success
    except httpx.HTTPError:
        return False


def _headers() -> dict:
    key = get_settings().llm_api_key
    return {"Authorization": f"Bearer {key}"} if key else {}


def read(text: str) -> tuple[ModelReading | None, int]:
    """Return the reading and how many retries it took. None means use the parser alone."""
    if not available():
        return None, 0
    s = get_settings()
    messages = [{"role": "system", "content": SYSTEM},
                {"role": "user", "content": f"Message: {text}"}]
    for attempt in range(MAX_RETRIES + 1):
        try:
            response = httpx.post(
                f"{s.llm_base_url}/chat/completions", headers=_headers(), timeout=s.llm_timeout_s,
                json={"model": s.llm_model, "messages": messages, "temperature": 0,
                      "max_tokens": 160,
                      "response_format": {"type": "json_schema", "json_schema": {
                          "name": "reading", "strict": True, "schema": SCHEMA}}})
            response.raise_for_status()
            content = response.json()["choices"][0]["message"]["content"]
        except (httpx.HTTPError, KeyError, IndexError, ValueError) as exc:
            _trip(type(exc).__name__)
            return None, attempt
        try:
            reading = ModelReading.model_validate(json.loads(content))
            if reading.intent not in INTENTS:
                raise ValueError(f"unknown intent {reading.intent}")
            return reading, attempt
        except (ValidationError, ValueError) as exc:
            messages += [
                {"role": "assistant", "content": content},
                {"role": "user", "content": f"That had this error: {str(exc)[:300]}. "
                                            "Return the full corrected JSON only."}]
    return None, MAX_RETRIES
