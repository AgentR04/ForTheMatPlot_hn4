import logging

from circulens_nlp_query_agent.agents.nodes.common import now_date_iso
from circulens_nlp_query_agent.agents.state import CirkulensState

logger = logging.getLogger("circulens.nodes.confirmation_gate")


async def confirmation_gate_node(state: CirkulensState) -> CirkulensState:
    logger.info(f"[CONFIRM_GATE] confirmed={state.get('confirmed')} | pending={state.get('confirmation_pending')}")
    if state.get("cancellation_requested"):
        state["confirmation_pending"] = False
        state["confirmed"] = False
        state["error"] = "Operation cancelled by user."
        state["response_to_user"] = "Cancelled. No data has been written."
        return state

    if state.get("confirmed"):
        state["confirmation_pending"] = False
        return state

    payload = state.get("extracted_entity_json", {})
    message = (
        "Confirm this entry?\n"
        f"-> Type: {payload.get('event_type') or state.get('intent') or 'PURCHASE'}\n"
        f"-> Material: {payload.get('material_type') or 'not specified'}\n"
        f"-> Quantity: {payload.get('quantity_kg') or 'not specified'} kg\n"
        f"-> Vendor: {payload.get('vendor_id') or 'not specified'}\n"
        f"-> Date: {payload.get('date') or now_date_iso()}\n\n"
        "Reply with CONFIRM to proceed or CANCEL to abort."
    )
    state["response_to_user"] = message
    state["confirmation_pending"] = True
    logger.info("[CONFIRM_GATE] confirmation message sent to user")
    return state
