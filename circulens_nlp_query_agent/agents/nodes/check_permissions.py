import logging

from circulens_nlp_query_agent.agents.permissions import get_role_permissions
from circulens_nlp_query_agent.agents.state import CirkulensState

logger = logging.getLogger("circulens.nodes.check_permissions")


async def check_role_permission_node(state: CirkulensState) -> CirkulensState:
    role = state.get("role", "")
    intent = state.get("intent", "OTHER")
    perms = get_role_permissions(role)
    logger.info(f"[PERMISSIONS] role={state.get('role')} | intent={state.get('intent')}")

    if not perms:
        state["error"] = f"Unknown role: {role}."
        logger.warning(f"[PERMISSIONS] BLOCKED | unknown role={role}")
        return state

    allowed_intents = perms.get("allowed_intents", [])
    logger.info(f"[PERMISSIONS] allowed_intents={allowed_intents}")
    if intent not in allowed_intents:
        state["error"] = f"Your role ({role}) does not have permission for {intent} operations."
        logger.warning(f"[PERMISSIONS] BLOCKED | role={role} not allowed for intent={intent}")

    return state
