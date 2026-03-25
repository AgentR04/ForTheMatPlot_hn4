from circulens_nlp_query_agent.agents.permissions import get_role_permissions
from circulens_nlp_query_agent.agents.state import CirkulensState


async def check_role_permission_node(state: CirkulensState) -> CirkulensState:
    role = state.get("role", "")
    intent = state.get("intent", "OTHER")
    perms = get_role_permissions(role)

    if not perms:
        state["error"] = f"Unknown role: {role}."
        return state

    allowed_intents = perms.get("allowed_intents", [])
    if intent not in allowed_intents:
        state["error"] = f"Your role ({role}) does not have permission for {intent} operations."

    return state
