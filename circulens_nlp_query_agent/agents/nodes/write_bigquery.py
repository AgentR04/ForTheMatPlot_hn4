from datetime import datetime
import logging
import re
from uuid import uuid4

from circulens_nlp_query_agent.agents.nodes.common import new_batch_id
from circulens_nlp_query_agent.agents.nodes.validate_sql import validate_sql_guardrails_node
from circulens_nlp_query_agent.agents.permissions import get_role_permissions
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import EntitySchema
from circulens_nlp_query_agent.utils.carbon import compute_carbon_saved, compute_output_and_loss
from circulens_nlp_query_agent.utils.db import execute_query, execute_write
from circulens_nlp_query_agent.utils.dynamic_sql import generate_dynamic_sql

logger = logging.getLogger("circulens.nodes.write")


def _params_list_to_dict(params: list[dict]) -> dict:
    normalized: dict = {}
    for item in params:
        raw_name = str(item.get("name") or "")
        name = raw_name[1:] if raw_name.startswith(":") else raw_name
        if name:
            normalized[name] = item.get("value")
    return normalized


def _extract_batch_id_from_input(raw_input: str) -> str | None:
    match = re.search(r"\bB-[0-9]{8}-[A-Z0-9]{4,}\b", raw_input or "", flags=re.IGNORECASE)
    if not match:
        return None
    return match.group(0).upper()


async def _validate_sql(role: str, sql: str, params: list[dict]) -> str:
    tmp_state: CirkulensState = {
        "role": role,
        "generated_sql": sql,
        "query_params": params,
        "error": "",
    }
    validated = await validate_sql_guardrails_node(tmp_state)
    return validated.get("error", "")


async def _run_dynamic_read(
    *,
    role: str,
    raw_input: str,
    write_payload: dict,
) -> list[dict]:
    perms = get_role_permissions(role)
    sql, params = await generate_dynamic_sql(
        mode="read",
        role=role,
        allowed_tables=perms.get("allowed_tables", []),
        allowed_operations=perms.get("allowed_operations", ["SELECT"]),
        raw_input=raw_input,
        write_payload=write_payload,
    )
    err = await _validate_sql(role, sql, params)
    if err:
        raise ValueError(err)
    return execute_query(sql, _params_list_to_dict(params))


async def _check_passport_locked(role: str, batch_id: str) -> bool:
    rows = await _run_dynamic_read(
        role=role,
        raw_input=f"Check if batch {batch_id} is passport locked",
        write_payload={
            "task": "check_passport_locked",
            "batch_id": batch_id,
        },
    )
    return bool(rows and rows[0].get("passport_locked") is True)


async def _vendor_yield(role: str, vendor_id: str | None) -> float:
    if not vendor_id:
        return 85.0
    rows = await _run_dynamic_read(
        role=role,
        raw_input=f"Find historical average processing yield for vendor {vendor_id}",
        write_payload={
            "task": "vendor_yield",
            "vendor_id": vendor_id,
        },
    )
    if not rows or rows[0].get("avg_yield_pct") is None:
        return 85.0
    return float(rows[0]["avg_yield_pct"])


async def write_to_bigquery_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    entity = EntitySchema.model_validate(state.get("extracted_entity_json", {})).model_dump()
    intent = state.get("intent", "OTHER")
    vendor_id = entity.get("vendor_id")
    logger.info(f"[WRITE] intent={state.get('intent')} | material={state.get('extracted_entity_json', {}).get('material_type')}")

    explicit_batch_id = _extract_batch_id_from_input(state.get("raw_input", ""))
    batch_id = explicit_batch_id or state.get("batch_id") or new_batch_id()
    state["batch_id"] = batch_id
    logger.info(f"[WRITE] generated batch_id={batch_id}")

    if batch_id and await _check_passport_locked(state.get("role", ""), batch_id):
        state["error"] = "This batch is passport-locked and cannot be modified."
        state["response_to_user"] = state["error"]
        logger.warning(f"[WRITE] BLOCKED — passport_locked=TRUE for batch {batch_id}")
        return state

    quantity = float(entity.get("quantity_kg") or 0.0)
    event_date = entity.get("date") or datetime.utcnow().date().isoformat()

    try:
        perms = get_role_permissions(state.get("role", ""))

        if intent == "PURCHASE":
            write_payload = {
                "task": "write_purchase",
                "table": "collection_events",
                "values": {
                    "batch_id": batch_id,
                    "worker_id": state.get("user_id"),
                    "timestamp": event_date,
                    "material_type": entity.get("material_type"),
                    "estimated_weight": quantity,
                    "vendor_id": vendor_id,
                    "channel": state.get("channel"),
                    "raw_input": state.get("raw_input"),
                    "confidence_score": float(state.get("confidence_score", 0.8)),
                },
            }
            insert_sql, insert_params = await generate_dynamic_sql(
                mode="write",
                role=state.get("role", ""),
                allowed_tables=perms.get("allowed_tables", []),
                allowed_operations=perms.get("allowed_operations", ["INSERT"]),
                raw_input=state.get("raw_input", ""),
                write_payload=write_payload,
            )
            err = await _validate_sql(state.get("role", ""), insert_sql, insert_params)
            if err:
                state["error"] = err
                state["response_to_user"] = err
                return state
            state["generated_sql"] = insert_sql
            execute_write(insert_sql, _params_list_to_dict(insert_params))
            logger.debug(
                f"[WRITE] insert params={{'batch_id': {batch_id!r}, 'worker_id': {state.get('user_id')!r}, "
                f"'event_date': {event_date!r}, 'material_type': {entity.get('material_type')!r}, "
                f"'estimated_weight': {quantity!r}, 'vendor_id': {vendor_id!r}, 'channel': {state.get('channel')!r}}}"
            )
            state["response_to_user"] = (
                f"Logged: PURCHASE intake of {quantity} kg {entity.get('material_type') or 'material'} "
                f"from Vendor {vendor_id or 'not specified'} on {event_date}. Batch ID: {batch_id}."
            )
            logger.info("[WRITE] DB write successful")
            return state

        event_type = entity.get("event_type") or ("PROCESSING" if intent == "PROCESSING" else "DISPATCH")
        yield_pct = await _vendor_yield(state.get("role", ""), vendor_id)
        output_weight, loss_pct = compute_output_and_loss(quantity, yield_pct)

        write_payload = {
            "task": "write_process_event",
            "table": "process_events",
            "values": {
                "event_id": str(uuid4()),
                "batch_id": batch_id,
                "event_type": event_type,
                "input_weight": quantity,
                "output_weight": output_weight,
                "loss_pct": loss_pct,
                "processing_time_min": 0,
                "anomaly_flag": False,
                "anomaly_reason": None,
            },
        }
        insert_sql, insert_params = await generate_dynamic_sql(
            mode="write",
            role=state.get("role", ""),
            allowed_tables=perms.get("allowed_tables", []),
            allowed_operations=perms.get("allowed_operations", ["INSERT"]),
            raw_input=state.get("raw_input", ""),
            write_payload=write_payload,
        )
        err = await _validate_sql(state.get("role", ""), insert_sql, insert_params)
        if err:
            state["error"] = err
            state["response_to_user"] = err
            return state
        state["generated_sql"] = insert_sql
        execute_write(insert_sql, _params_list_to_dict(insert_params))
        logger.debug(
            f"[WRITE] insert params={{'batch_id': {batch_id!r}, 'event_type': {event_type!r}, "
            f"'input_weight': {quantity!r}, 'output_weight': {output_weight!r}, 'loss_pct': {loss_pct!r}}}"
        )

        carbon = compute_carbon_saved(entity.get("material_type"), output_weight)
        state["response_to_user"] = (
            f"Logged: {event_type} of {quantity} kg {entity.get('material_type') or 'material'} "
            f"from Vendor {vendor_id or 'not specified'} on {event_date}. "
            f"Predicted yield: {output_weight:.2f} kg ({yield_pct:.2f}% based on vendor history). "
            f"Estimated carbon saving: {carbon:.2f} kg CO2 if processed. Batch ID: {batch_id}."
        )
        logger.info("[WRITE] DB write successful")
    except Exception as exc:
        state["error"] = f"Failed to write data to database: {exc}"
        state["response_to_user"] = state["error"]
        logger.error(f"[WRITE] DB write failed: {exc}", exc_info=True)

    return state
