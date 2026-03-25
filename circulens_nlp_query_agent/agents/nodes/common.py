import json
import random
import re
import string
from datetime import datetime, timezone
from uuid import uuid4


VALID_INTENTS = {"PURCHASE", "PROCESSING", "DISPATCH", "QUERY", "SIMULATION", "OTHER"}


def clean_json_text(raw: str) -> str:
    txt = raw.strip()
    txt = re.sub(r"^```(?:json)?", "", txt, flags=re.IGNORECASE).strip()
    txt = re.sub(r"```$", "", txt).strip()
    start = txt.find("{")
    end = txt.rfind("}")
    if start != -1 and end != -1 and end > start:
        return txt[start : end + 1]
    return txt


def parse_json(raw: str) -> dict:
    cleaned = clean_json_text(raw)
    return json.loads(cleaned)


def new_trace_id() -> str:
    return str(uuid4())


def new_batch_id() -> str:
    date_part = datetime.now(tz=timezone.utc).strftime("%Y%m%d")
    suffix = "".join(random.choices(string.ascii_uppercase + string.digits, k=4))
    return f"B-{date_part}-{suffix}"


def now_date_iso() -> str:
    return datetime.now(tz=timezone.utc).date().isoformat()
