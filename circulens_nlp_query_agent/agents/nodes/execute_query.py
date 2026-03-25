from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.db import execute_query


async def execute_query_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    try:
        params = {item["name"]: item.get("value") for item in state.get("query_params", [])}
        rows = execute_query(state.get("generated_sql", ""), params)
        state["query_results"] = rows or []
    except Exception as exc:
        state["error"] = f"Failed to execute query: {exc}"
        state["query_results"] = []

    return state
