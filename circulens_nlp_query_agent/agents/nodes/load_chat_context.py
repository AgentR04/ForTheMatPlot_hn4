import logging

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.mongo import get_relevant_context_messages

logger = logging.getLogger("circulens.nodes.load_chat_context")


async def load_chat_context_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    user_id = state.get("user_id", "")
    session_id = state.get("session_id", user_id)
    raw_input = state.get("raw_input", "")

    if not user_id:
        state["prior_messages"] = []
        state["context_window_used"] = 0
        return state

    try:
        msgs = get_relevant_context_messages(
            user_id=user_id,
            session_id=session_id,
            current_message=raw_input,
            max_messages=6,
        )
        state["prior_messages"] = msgs
        state["context_window_used"] = len(msgs)
        logger.info("[CTX] loaded %s prior messages", len(msgs))
    except Exception as exc:
        logger.error(f"[CTX] failed to load context: {exc}", exc_info=True)
        state["prior_messages"] = []
        state["context_window_used"] = 0

    return state
