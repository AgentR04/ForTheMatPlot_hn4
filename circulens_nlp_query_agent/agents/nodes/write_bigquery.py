from datetime import datetime
from uuid import uuid4

from circulens_nlp_query_agent.agents.nodes.common import new_batch_id
from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.models.schemas import EntitySchema
from circulens_nlp_query_agent.utils.db import execute_query, execute_write
from circulens_nlp_query_agent.utils.carbon import compute_carbon_saved, compute_output_and_loss


def _check_passport_locked(batch_id: str) -> bool:
    sql = """
    SELECT passport_locked
    FROM batches
    WHERE batch_id = :batch_id
    LIMIT 1
    """
    rows = execute_query(sql, {"batch_id": batch_id})
    return bool(rows and rows[0].get("passport_locked") is True)


def _vendor_yield(vendor_id: str | None) -> float:
    if not vendor_id:
        return 85.0
    sql = """
    SELECT AVG((pe.output_weight / NULLIF(pe.input_weight, 0)) * 100) AS avg_yield_pct
    FROM process_events pe
    JOIN collection_events ce USING(batch_id)
    WHERE ce.vendor_id = :vendor_id
      AND pe.event_type = 'PROCESSING'
    """
    rows = execute_query(sql, {"vendor_id": vendor_id})
    if not rows or rows[0].get("avg_yield_pct") is None:
        return 85.0
    return float(rows[0]["avg_yield_pct"])


async def write_to_bigquery_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    entity = EntitySchema.model_validate(state.get("extracted_entity_json", {})).model_dump()
    intent = state.get("intent", "OTHER")
    vendor_id = entity.get("vendor_id")

    batch_id = state.get("batch_id") or new_batch_id()
    state["batch_id"] = batch_id

    if batch_id and _check_passport_locked(batch_id):
        state["error"] = "This batch is passport-locked and cannot be modified."
        return state

    quantity = float(entity.get("quantity_kg") or 0.0)
    event_date = entity.get("date") or datetime.utcnow().date().isoformat()

    try:
        if intent == "PURCHASE":
            insert_sql = """
                        INSERT INTO collection_events (
              batch_id, bin_id, worker_id, gps_lat, gps_lng, timestamp,
              material_type, estimated_weight, vendor_id, channel, raw_input, confidence_score
            ) VALUES (
                            :batch_id, NULL, :worker_id, NULL, NULL, CAST(:event_date AS TIMESTAMP),
                            :material_type, :estimated_weight, :vendor_id, :channel, :raw_input, :confidence_score
            )
            """
                        execute_write(
                insert_sql,
                                {
                                        "batch_id": batch_id,
                                        "worker_id": state.get("user_id"),
                                        "event_date": event_date,
                                        "material_type": entity.get("material_type"),
                                        "estimated_weight": quantity,
                                        "vendor_id": vendor_id,
                                        "channel": state.get("channel"),
                                        "raw_input": state.get("raw_input"),
                                        "confidence_score": float(state.get("confidence_score", 0.8)),
                                },
            )
            state["response_to_user"] = (
                f"Logged: PURCHASE intake of {quantity} kg {entity.get('material_type') or 'material'} "
                f"from Vendor {vendor_id or 'not specified'} on {event_date}. Batch ID: {batch_id}."
            )
            return state

        event_type = entity.get("event_type") or ("PROCESSING" if intent == "PROCESSING" else "DISPATCH")
        yield_pct = _vendor_yield(vendor_id)
        output_weight, loss_pct = compute_output_and_loss(quantity, yield_pct)

        insert_sql = """
                INSERT INTO process_events (
          event_id, batch_id, event_type, input_weight, output_weight,
          loss_pct, processing_time_min, anomaly_flag, anomaly_reason
        ) VALUES (
                    :event_id, :batch_id, :event_type, :input_weight, :output_weight,
                    :loss_pct, :processing_time_min, :anomaly_flag, :anomaly_reason
        )
        """
                execute_write(
            insert_sql,
                        {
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
        )

        carbon = compute_carbon_saved(entity.get("material_type"), output_weight)
        state["response_to_user"] = (
            f"Logged: {event_type} of {quantity} kg {entity.get('material_type') or 'material'} "
            f"from Vendor {vendor_id or 'not specified'} on {event_date}. "
            f"Predicted yield: {output_weight:.2f} kg ({yield_pct:.2f}% based on vendor history). "
            f"Estimated carbon saving: {carbon:.2f} kg CO2 if processed. Batch ID: {batch_id}."
        )
    except Exception as exc:
        state["error"] = f"Failed to write data to database: {exc}"

    return state
