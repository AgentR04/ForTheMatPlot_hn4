import json
import logging
from pathlib import Path
from typing import Any

from circulens_nlp_query_agent.agents.nodes.common import parse_json
from circulens_nlp_query_agent.utils.gemini import call_gemini

logger = logging.getLogger("circulens.dynamic_sql")

_SCHEMA_CACHE: dict[str, Any] | None = None

_FALLBACK_SCHEMA: dict[str, Any] = {
    "dialect": "postgres",
    "tables": {
        "collection_events": {"columns": {}},
        "batches": {"columns": {}},
        "process_events": {"columns": {}},
        "ml_predictions": {"columns": {}},
        "batch_lineage": {"columns": {}},
        "agent_traces": {"columns": {}},
    },
}


def _schema_path() -> Path:
    return Path(__file__).resolve().parents[1] / "db_schema.json"


def load_db_schema() -> dict[str, Any]:
    global _SCHEMA_CACHE
    if _SCHEMA_CACHE is not None:
        return _SCHEMA_CACHE

    p = _schema_path()
    if p.exists():
        _SCHEMA_CACHE = json.loads(p.read_text(encoding="utf-8"))
        return _SCHEMA_CACHE

    logger.warning("[DYNAMIC_SQL] db_schema.json not found; using fallback schema")
    _SCHEMA_CACHE = _FALLBACK_SCHEMA
    return _SCHEMA_CACHE


def _system_prompt(mode: str, role: str, allowed_tables: list[str], allowed_operations: list[str]) -> str:
    return f"""You are a PostgreSQL SQL generator for CIRCULENS.
Return ONLY valid JSON. No markdown. No prose.

Rules:
1) Generate exactly one SQL statement.
2) Use named parameters only (example: :vendor_id, :limit).
3) Never interpolate user values directly into SQL.
4) Keep output operation constrained to mode={mode}.
5) Respect role={role}, allowed_tables={allowed_tables}, allowed_operations={allowed_operations}.
6) For read mode, default LIMIT to 10 when omitted.
7) No DROP, DELETE, ALTER, TRUNCATE, GRANT, REVOKE, CREATE.

Output JSON schema:
{{
  "sql": "string",
  "params": [
    {{"name": "string", "value": "any"}}
  ]
}}

Task hints:
- read + filter_json.metric=yield: use process_events joined with batches and optional collection_events.
- read + filter_json.metric=carbon: aggregate carbon from batches.
- read + filter_json.metric=anomalies: select anomaly rows from process_events where anomaly_flag=TRUE.
- read + write_payload.task=check_passport_locked: return one row with passport_locked from batches filtered by :batch_id.
- read + write_payload.task=vendor_yield: return one row with avg_yield_pct from process_events joined collection_events using :vendor_id and PROCESSING events.
- write + write_payload.task=write_purchase: insert into collection_events with named params from write_payload.values.
- write + write_payload.task=write_process_event: insert into process_events with named params from write_payload.values.
"""


def _user_prompt(
    *,
    mode: str,
    role: str,
    raw_input: str,
    filter_json: dict[str, Any] | None,
    write_payload: dict[str, Any] | None,
    schema: dict[str, Any],
) -> str:
    payload = {
        "mode": mode,
        "role": role,
        "raw_input": raw_input,
        "filter_json": filter_json or {},
        "write_payload": write_payload or {},
        "schema": schema,
    }
    return json.dumps(payload, ensure_ascii=True)


def _normalize_params(parsed: dict[str, Any]) -> list[dict[str, Any]]:
    raw_params = parsed.get("params", [])
    if not isinstance(raw_params, list):
        raise ValueError("params must be a list")

    normalized: list[dict[str, Any]] = []
    for item in raw_params:
        if not isinstance(item, dict):
            raise ValueError("each param must be an object")
        name = str(item.get("name", "")).strip()
        if not name:
            raise ValueError("param name cannot be empty")
        normalized.append({"name": name, "value": item.get("value")})
    return normalized


async def generate_dynamic_sql(
    *,
    mode: str,
    role: str,
    allowed_tables: list[str],
    allowed_operations: list[str],
    raw_input: str,
    filter_json: dict[str, Any] | None = None,
    write_payload: dict[str, Any] | None = None,
) -> tuple[str, list[dict[str, Any]]]:
    schema = load_db_schema()
    system_prompt = _system_prompt(mode, role, allowed_tables, allowed_operations)
    prompt = _user_prompt(
        mode=mode,
        role=role,
        raw_input=raw_input,
        filter_json=filter_json,
        write_payload=write_payload,
        schema=schema,
    )

    raw = await call_gemini(
        prompt=prompt,
        system_prompt=system_prompt,
        temperature=0.0,
        max_tokens=1024,
    )
    parsed = parse_json(raw)
    sql = str(parsed.get("sql", "")).strip()
    if not sql:
        raise ValueError("LLM did not return SQL")
    params = _normalize_params(parsed)
    return " ".join(sql.split()), params