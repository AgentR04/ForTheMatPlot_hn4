import logging

from circulens_nlp_query_agent.agents.permissions import get_role_permissions
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.utils.dynamic_sql import generate_dynamic_sql

logger = logging.getLogger("circulens.nodes.build_sql")

async def build_sql_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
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
