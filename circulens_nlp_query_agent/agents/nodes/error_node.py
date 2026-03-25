import logging

from circulens_nlp_query_agent.agents.state import CirkulensState

logger = logging.getLogger("circulens.nodes.error")


async def error_node(state: CirkulensState) -> CirkulensState:
    logger.error(f"[ERROR_NODE] error={state.get('error')!r} | intent={state.get('intent')} | role={state.get('role')}")
    error = state.get("error") or "Unable to process this request at the moment."
    state["response_to_user"] = error
    return state
