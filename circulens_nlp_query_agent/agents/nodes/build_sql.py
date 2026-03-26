import logging

from circulens_nlp_query_agent.agents.permissions import get_role_permissions
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.dynamic_sql import generate_dynamic_sql

logger = logging.getLogger("circulens.nodes.build_sql")


def _is_chat_history_query(raw_input: str) -> bool:
    text = (raw_input or "").lower()
    markers = [
        "last chat",
        "previous chat",
        "chat history",
        "conversation history",
        "what did we discuss",
        "what did we talk",
    ]
    return any(m in text for m in markers)


def _build_context_reply(prior_messages: list[dict]) -> str:
    if not prior_messages:
        return "I could not find prior chat messages in this session yet."

    last_user = None
    last_assistant = None
    for msg in reversed(prior_messages):
        role = (msg.get("role") or "").lower()
        content = (msg.get("content") or "").strip()
        if not content:
            continue
        if role == "assistant" and last_assistant is None:
            last_assistant = content
        elif role == "user" and last_user is None:
            last_user = content
        if last_user and last_assistant:
            break

    if last_user and last_assistant:
        return (
            "From our last exchange:\n"
            f"- You said: {last_user}\n"
            f"- I replied: {last_assistant}"
        )

    if last_user:
        return f"From our last exchange, you said: {last_user}"

    return f"From our last exchange, I replied: {last_assistant}"

async def build_sql_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    if _is_chat_history_query(state.get("raw_input", "")):
        reply = _build_context_reply(state.get("prior_messages") or [])
        state["response_to_user"] = reply
        state["narrative"] = reply
        state["serve_from_context"] = True
        state["generated_sql"] = ""
        state["query_params"] = []
        logger.info("[BUILD_SQL] served query directly from chat context (no SQL)")
        return state

    role = state.get("role", "")
    filter_json = state.get("filter_json", {})
    logger.info(f"[BUILD_SQL] filter_json={filter_json}")

    try:
        perms = get_role_permissions(role)
        sql, params = await generate_dynamic_sql(
            mode="read",
            role=role,
            allowed_tables=perms.get("allowed_tables", []),
            allowed_operations=perms.get("allowed_operations", ["SELECT"]),
            raw_input=state.get("raw_input", ""),
            filter_json=filter_json,
        )
        state["generated_sql"] = sql
        state["query_params"] = params
        logger.info(f"[BUILD_SQL] generated_sql={state.get('generated_sql')!r}")
    except Exception as exc:
        state["error"] = f"Failed to build SQL dynamically: {exc}"
        logger.error(f"[BUILD_SQL] failed: {exc}", exc_info=True)

    return state
