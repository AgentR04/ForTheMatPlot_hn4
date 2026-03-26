import logging

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.db import execute_query

logger = logging.getLogger("circulens.nodes.execute_query")


async def execute_query_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    try:
        params = {}
        for item in state.get("query_params", []):
            raw_name = str(item.get("name") or "")
            name = raw_name[1:] if raw_name.startswith(":") else raw_name
            if name:
                params[name] = item.get("value")
        logger.info(f"[EXECUTE_QUERY] executing sql={state.get('generated_sql')!r}")
        rows = execute_query(state.get("generated_sql", ""), params)
        state["query_results"] = rows or []
        logger.info(f"[EXECUTE_QUERY] returned {len(rows or [])} rows")
        logger.debug(f"[EXECUTE_QUERY] results={rows}")
    except Exception as exc:
        state["error"] = f"Failed to execute query: {exc}"
        state["query_results"] = []
        logger.error(f"[EXECUTE_QUERY] failed: {exc}", exc_info=True)

    return state
