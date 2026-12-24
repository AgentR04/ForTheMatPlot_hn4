import logging

import sqlglot
from sqlglot import exp

from circulens_nlp_query_agent.agents.permissions import get_role_permissions
from circulens_nlp_query_agent.agents.state import CirkulensState

logger = logging.getLogger("circulens.nodes.validate_sql")


def _detect_operation(parsed: exp.Expression) -> str:
    if isinstance(parsed, exp.Select):
        return "SELECT"
    if isinstance(parsed, exp.Insert):
        return "INSERT"
    if isinstance(parsed, exp.Update):
        return "UPDATE"
    if isinstance(parsed, exp.Delete):
        return "DELETE"
    if isinstance(parsed, exp.Drop):
        return "DROP"
    if isinstance(parsed, exp.Alter):
        return "ALTER"
    return "OTHER"


async def validate_sql_guardrails_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    sql = state.get("generated_sql", "")
    logger.debug(f"[VALIDATE_SQL] sql={sql!r}")
    role = state.get("role", "")
    role_permissions = get_role_permissions(role)

    try:
        parsed_many = sqlglot.parse(sql, read="postgres")
    except Exception as exc:
        state["error"] = f"Generated query is invalid SQL: {exc}"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state

    if len(parsed_many) != 1:
        state["error"] = "Exactly one SQL statement is allowed"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state

    parsed = parsed_many[0]

    operation = _detect_operation(parsed)
    allowed_ops = set(role_permissions.get("allowed_operations", []))

    if parsed.find(exp.Drop):
        state["error"] = "DROP operations are never permitted"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state
    if parsed.find(exp.Delete):
        state["error"] = "DELETE operations are never permitted"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state
    if parsed.find(exp.Alter):
        state["error"] = "ALTER operations are never permitted"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state
    if parsed.find(exp.Update) and role != "admin":
        state["error"] = "UPDATE requires admin role"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state

    if operation not in {"SELECT", "INSERT", "UPDATE"}:
        state["error"] = f"Unsupported SQL operation: {operation}"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state

    if operation not in allowed_ops:
        state["error"] = f"Role {role} cannot execute {operation} operations"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state

    if operation in {"INSERT", "UPDATE"} and not role_permissions.get("can_write"):
        state["error"] = "Your role cannot write data"
        logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
        return state

    tables = []
    for table in parsed.find_all(exp.Table):
        table_name = table.name
        if table_name:
            tables.append(table_name)

    allowed_tables = role_permissions.get("allowed_tables", [])
    for table in tables:
        if allowed_tables != ["all"] and table not in allowed_tables:
            state["error"] = f"Role {role} cannot access table {table}"
            logger.warning(f"[VALIDATE_SQL] BLOCKED — reason={state['error']}")
            return state

    logger.info("[VALIDATE_SQL] AST validation passed")
    return state
