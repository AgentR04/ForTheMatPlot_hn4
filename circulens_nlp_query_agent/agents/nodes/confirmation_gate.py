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
    intent = state.get("intent") or "OTHER"
    material = payload.get("material_type") or "Mixed material"
    quantity = payload.get("quantity_kg") or "Unknown"
    batch_id = payload.get("batch_id") or state.get("batch_id") or "auto-generated"
    parent_batch = payload.get("parent_batch_id")
    vendor = payload.get("vendor_id")
    source = payload.get("source_type")
    date = payload.get("date") or now_date_iso()
    buyer_id = payload.get("buyer_id")

    # Build intent-specific, user-friendly messages
    if str(intent).upper() == "PURCHASE":
        message = (
            "Ready to record a new collection?\n\n"
            f"📦 Material: {material}\n"
            f"⚖️  Amount: {quantity} kg\n"
            f"📍 Source: {source or 'Not specified'}\n"
            f"📅 Date: {date}\n"
            f"🏢 Vendor: {vendor or 'Not specified'}\n\n"
            "Type CONFIRM to save or CANCEL to go back."
        )
    elif str(intent).upper() == "PROCESSING":
        message = (
            "Ready to process this batch?\n\n"
            f"📦 From Batch: {parent_batch or batch_id}\n"
            f"♻️  Material: {material}\n"
            f"⚖️  Amount: {quantity} kg\n"
            f"🆔 Processing Batch: {batch_id}\n"
            f"📅 Date: {date}\n\n"
            "Type CONFIRM to proceed or CANCEL to go back."
        )
    elif str(intent).upper() == "DISPATCH":
        message = (
            "Ready to ship this batch?\n\n"
            f"📦 From Batch: {batch_id}\n"
            f"♻️  Material: {material}\n"
            f"⚖️  Amount: {quantity} kg\n"
            f"🚚 Destination: {buyer_id or 'Not specified'}\n"
            f"📅 Date: {date}\n\n"
            "Type CONFIRM to ship or CANCEL to go back."
        )
    else:
        # Fallback generic format
        message = (
            f"Confirm this {intent.lower()} operation?\n\n"
            f"📦 Batch: {batch_id}\n"
            f"♻️  Material: {material}\n"
            f"⚖️  Amount: {quantity} kg\n"
            f"📅 Date: {date}\n\n"
            "Type CONFIRM to proceed or CANCEL to go back."
        )

    state["response_to_user"] = message
    state["confirmation_pending"] = True
    logger.info("[CONFIRM_GATE] confirmation message sent to user")
    return state
