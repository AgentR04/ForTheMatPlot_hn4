import json
import logging
from uuid import uuid4

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import TraceRecord
from circulens_nlp_query_agent.utils.db import execute_write

logger = logging.getLogger("circulens.nodes.log_trace")


async def log_trace_node(state: CirkulensState) -> CirkulensState:
    trace_id = state.get("trace_id") or str(uuid4())
    state["trace_id"] = trace_id

    payload = {
        "trace_id": trace_id,
        "user_id": state.get("user_id", ""),
        "role": state.get("role", ""),
        "raw_input": state.get("raw_input", ""),
        "intent": state.get("intent", "OTHER"),
        "extracted_json": json.dumps(state.get("extracted_entity_json") or state.get("filter_json") or {}),
        "generated_sql": state.get("generated_sql"),
        "retry_count": int(state.get("retry_count", 0)),
        "confirmed": bool(state.get("confirmed", False)),
    }

    try:
        logger.info(
            f"[TRACE] writing trace | trace_id={state.get('trace_id')} | intent={state.get('intent')} | user={state.get('user_id')}"
        )
        rec = TraceRecord.model_validate(payload)
        execute_write(
            """INSERT INTO agent_traces
               (trace_id, user_id, role, raw_input, intent, extracted_json,
                generated_sql, retry_count, confirmed, created_at)
               VALUES (:trace_id, :user_id, :role, :raw_input, :intent,
                       :extracted_json, :generated_sql, :retry_count,
                       :confirmed, NOW())""",
            {
                "trace_id": str(uuid4()),
                "user_id": state.get("user_id"),
                "role": state.get("role"),
                "raw_input": state.get("raw_input"),
                "intent": state.get("intent"),
                "extracted_json": json.dumps(state.get("extracted_entity_json") or state.get("filter_json")),
                "generated_sql": state.get("generated_sql"),
                "retry_count": state.get("retry_count", 0),
                "confirmed": state.get("confirmed", False),
            },
        )
        logger.info("[TRACE] trace written successfully")
    except Exception as exc:
        logger.error(f"[TRACE] failed to write trace: {exc}", exc_info=True)

    return state
