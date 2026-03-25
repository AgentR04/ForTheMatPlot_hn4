from circulens_nlp_query_agent.agents.state import CirkulensState


async def error_node(state: CirkulensState) -> CirkulensState:
    error = state.get("error") or "Unable to process this request at the moment."
    state["response_to_user"] = error
    return state
