import sqlglot
from sqlglot import exp

from circulens_nlp_query_agent.agents.permissions import get_role_permissions
from circulens_nlp_query_agent.agents.state import CirkulensState


async def validate_sql_guardrails_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    sql = state.get("generated_sql", "")
    role = state.get("role", "")
    role_permissions = get_role_permissions(role)

    try:
        parsed = sqlglot.parse_one(sql, read="bigquery")
    except Exception as exc:
        state["error"] = f"Generated query is invalid SQL: {exc}"
        return state

    if parsed.find(exp.Drop):
        state["error"] = "DROP operations are never permitted"
        return state
    if parsed.find(exp.Delete):
        state["error"] = "DELETE operations are never permitted"
        return state
    if parsed.find(exp.Alter):
        state["error"] = "ALTER operations are never permitted"
        return state
    if parsed.find(exp.Update) and role != "admin":
        state["error"] = "UPDATE requires admin role"
        return state
    if parsed.find(exp.Insert) and not role_permissions.get("can_write"):
        state["error"] = "Your role cannot write data"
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
            return state

    return state
