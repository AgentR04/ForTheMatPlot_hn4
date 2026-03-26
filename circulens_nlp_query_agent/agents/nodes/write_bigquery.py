from datetime import datetime, timedelta
import json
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
from circulens_nlp_query_agent.utils.dynamic_sql import generate_dynamic_sql, load_db_schema

logger = logging.getLogger("circulens.nodes.write")


def _friendly_write_error(exc: Exception, intent: str, batch_id: str | None) -> str:
    msg = str(exc)
    lower = msg.lower()

    if (
        "foreignkeyviolation" in lower
        and "batch_id" in lower
        and "not present in table \"batches\"" in lower
    ):
        if intent == "PURCHASE":
            return (
                f"I could not save this collecting entry because batch ID {batch_id or '(missing)'} was not found. "
                "Please use an existing batch ID or create the batch first, then try again."
            )
        return (
            f"I could not save this {intent.lower()} entry because batch ID {batch_id or '(missing)'} was not found. "
            "Please log the collecting step for that batch first, then retry this step."
        )

    if "duplicate key value violates unique constraint" in lower:
        return "This record looks like a duplicate entry. Please verify the identifiers and try again."

    return (
        "I could not save this entry due to a data validation issue. "
        "Please check batch ID, material, and required fields, then try again."
    )


def _table_columns(table: str) -> dict:
    schema = load_db_schema()
    tables = schema.get("tables", {}) if isinstance(schema, dict) else {}
    node = tables.get(table, {}) if isinstance(tables, dict) else {}
    cols = node.get("columns", {}) if isinstance(node, dict) else {}
    return cols if isinstance(cols, dict) else {}


def _pk_columns(table: str) -> list[str]:
    cols = _table_columns(table)
    out: list[str] = []
    for name, spec in cols.items():
        if "primary key" in str(spec).lower():
            out.append(str(name))
    return out


def _normalize_for_compare(value):
    if value is None:
        return None
    if isinstance(value, (int, float, bool)):
        return value
    s = str(value).strip()
    # Normalize timestamps for fuzzy equality checks.
    return s.replace("T", " ")


def _same_row(existing: dict, incoming: dict) -> bool:
    for key, new_value in incoming.items():
        if new_value is None:
            continue
        old_value = existing.get(key)
        a = _normalize_for_compare(old_value)
        b = _normalize_for_compare(new_value)

        if isinstance(a, str) and isinstance(b, str):
            if re.fullmatch(r"\d{4}-\d{2}-\d{2}", b) and a.startswith(b):
                continue

        if a != b:
            return False
    return True


def _fetch_pk_conflict_row(table: str, values: dict) -> dict | None:
    pk_cols = _pk_columns(table)
    if not pk_cols:
        return None
    if any(values.get(c) is None for c in pk_cols):
        return None

    where = " AND ".join([f"{c} = :{c}" for c in pk_cols])
    sql = f"SELECT * FROM {table} WHERE {where} LIMIT 1"
    rows = execute_query(sql, {c: values.get(c) for c in pk_cols})
    return rows[0] if rows else None


def _pick_existing_time_col(table: str) -> str | None:
    cols = _table_columns(table)
    for candidate in ["timestamp", "created_at", "event_date", "event_time"]:
        if candidate in cols:
            return candidate
    return None


def _fetch_natural_key_conflict_row(table: str, values: dict, event_date: str) -> dict | None:
    time_col = _pick_existing_time_col(table)

    if table == "process_events":
        batch_id = values.get("batch_id")
        event_type = values.get("event_type")
        if not batch_id or not event_type:
            return None

        params = {"batch_id": batch_id, "event_type": event_type}
        where = ["batch_id = :batch_id", "event_type = :event_type"]
        if time_col:
            start = f"{event_date} 00:00:00"
            end = f"{(datetime.fromisoformat(event_date) + timedelta(days=1)).date().isoformat()} 00:00:00"
            params.update({"window_start": start, "window_end": end})
            where.append(f"{time_col} >= :window_start")
            where.append(f"{time_col} < :window_end")

        sql = f"SELECT * FROM {table} WHERE {' AND '.join(where)} ORDER BY {time_col or 'event_id'} DESC LIMIT 1"
        rows = execute_query(sql, params)
        return rows[0] if rows else None

    if table == "collection_events":
        batch_id = values.get("batch_id")
        if not batch_id:
            return None

        params = {"batch_id": batch_id}
        where = ["batch_id = :batch_id"]

        if time_col:
            start = f"{event_date} 00:00:00"
            end = f"{(datetime.fromisoformat(event_date) + timedelta(days=1)).date().isoformat()} 00:00:00"
            params.update({"window_start": start, "window_end": end})
            where.append(f"{time_col} >= :window_start")
            where.append(f"{time_col} < :window_end")

        sql = f"SELECT * FROM {table} WHERE {' AND '.join(where)} ORDER BY {time_col or 'batch_id'} DESC LIMIT 1"
        rows = execute_query(sql, params)
        return rows[0] if rows else None

    return None


def _truncate_json(obj: dict, max_len: int = 350) -> str:
    text = json.dumps(obj, default=str, ensure_ascii=True)
    if len(text) <= max_len:
        return text
    return text[: max_len - 3] + "..."


def _format_conflict_summary(row: dict) -> str:
    batch_id = row.get("batch_id") or "n/a"
    event_type = row.get("event_type") or "n/a"
    input_weight = row.get("input_weight")
    output_weight = row.get("output_weight")
    created_at = row.get("created_at") or row.get("timestamp") or "n/a"
    return (
        f"batch={batch_id}, event={event_type}, "
        f"input={input_weight if input_weight is not None else 'n/a'} kg, "
        f"output={output_weight if output_weight is not None else 'n/a'} kg, "
        f"time={created_at}"
    )


def _precheck_insert_conflict(table: str, values: dict, event_date: str) -> str | None:
    try:
        pk_row = _fetch_pk_conflict_row(table, values)
        if pk_row:
            if _same_row(pk_row, values):
                return "This entry already exists in the database. No new row was written."

            return (
                "A row with the same primary key already exists. "
                "This entry might already exist with different details. "
                f"Existing entry: {_truncate_json(pk_row)} | New entry: {_truncate_json(values)}. "
                "Please provide a new primary key value and retry."
            )

        natural_row = _fetch_natural_key_conflict_row(table, values, event_date)
        if natural_row and _same_row(natural_row, values):
            return "This entry already exists in the database (natural-key match). No new row was written."

        if natural_row:
            return (
                "A similar entry already exists for this batch and event window. "
                f"Existing: {_format_conflict_summary(natural_row)}. "
                f"Incoming: {_format_conflict_summary(values)}. "
                "If this is a new run, provide a new batch identifier and retry."
            )
    except Exception as exc:
        logger.warning(f"[WRITE] precheck skipped due to error on table {table}: {exc}")

    return None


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


def _material_tag(material_type: str | None) -> str:
    raw = re.sub(r"[^A-Z0-9]", "", str(material_type or "MIXED").upper())
    return raw[:8] if raw else "MIXED"


def _generate_child_batch_id(parent_batch_id: str, material_type: str | None) -> str:
    parent = (parent_batch_id or "").strip().upper()
    tag = _material_tag(material_type)

    for _ in range(6):
        uid = uuid4().hex[:4].upper()
        candidate = f"{parent}-{tag}{uid}"
        if not _batch_exists(candidate):
            return candidate

    uid = uuid4().hex[:8].upper()
    return f"{parent}-{tag}{uid}"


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


def _batch_exists(batch_id: str) -> bool:
    if not batch_id:
        return False
    rows = execute_query(
        "SELECT 1 AS exists_flag FROM batches WHERE batch_id = :batch_id LIMIT 1",
        {"batch_id": batch_id},
    )
    return bool(rows)


def _get_batch_row(batch_id: str) -> dict | None:
    rows = execute_query(
        "SELECT * FROM batches WHERE batch_id = :batch_id LIMIT 1",
        {"batch_id": batch_id},
    )
    return rows[0] if rows else None


def _ensure_purchase_batch_exists(
    *,
    batch_id: str,
    parent_batch_id: str | None,
    material_type: str | None,
    vendor_id: str | None,
    intake_weight: float,
) -> None:
    if _batch_exists(batch_id):
        return

    # Create the canonical batch row first so downstream FK-linked events can be inserted safely.
    execute_write(
        """
        INSERT INTO batches (
            batch_id,
            parent_batch_id,
            material_type,
            vendor_id,
            status,
            passport_locked,
            intake_weight,
            trust_score,
            carbon_saved_kg,
            passport_url
        ) VALUES (
            :batch_id,
            :parent_batch_id,
            :material_type,
            :vendor_id,
            :status,
            FALSE,
            :intake_weight,
            80,
            0,
            NULL
        )
        """,
        {
            "batch_id": batch_id,
            "parent_batch_id": parent_batch_id,
            "material_type": material_type,
            "vendor_id": vendor_id,
            "status": "PURCHASED",
            "intake_weight": intake_weight,
        },
    )


def _ensure_child_batch_exists_for_processing(
    *,
    batch_id: str,
    parent_batch_id: str | None,
    material_type: str | None,
    vendor_id: str | None,
    intake_weight: float,
) -> bool:
    if _batch_exists(batch_id):
        return True
    if not parent_batch_id:
        return False

    parent = _get_batch_row(parent_batch_id)
    if not parent:
        return False

    execute_write(
        """
        INSERT INTO batches (
            batch_id,
            parent_batch_id,
            material_type,
            vendor_id,
            status,
            passport_locked,
            intake_weight,
            trust_score,
            carbon_saved_kg,
            passport_url
        ) VALUES (
            :batch_id,
            :parent_batch_id,
            :material_type,
            :vendor_id,
            :status,
            FALSE,
            :intake_weight,
            80,
            0,
            NULL
        )
        """,
        {
            "batch_id": batch_id,
            "parent_batch_id": parent_batch_id,
            "material_type": material_type or parent.get("material_type"),
            "vendor_id": vendor_id or parent.get("vendor_id"),
            "status": "SEGREGATED",
            "intake_weight": intake_weight,
        },
    )
    return True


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
    buyer_id = entity.get("buyer_id")
    logger.info(f"[WRITE] intent={state.get('intent')} | material={state.get('extracted_entity_json', {}).get('material_type')}")

    raw_input_text = state.get("raw_input", "")
    raw_input_lc = raw_input_text.lower()
    explicit_batch_id = _extract_batch_id_from_input(state.get("raw_input", ""))
    extracted_batch_id = entity.get("batch_id")
    parent_batch_id = entity.get("parent_batch_id")
    auto_generated_child_batch = False

    if intent == "PROCESSING":
        # If message explicitly says "parent batch <id>", treat single extracted id as parent unless child id exists.
        if not parent_batch_id and "parent batch" in raw_input_lc and explicit_batch_id:
            parent_batch_id = explicit_batch_id
            entity["parent_batch_id"] = parent_batch_id

        # If extractor copied parent id into batch_id, treat it as parent and generate a child id.
        if (
            extracted_batch_id
            and parent_batch_id
            and str(extracted_batch_id).upper() == str(parent_batch_id).upper()
        ):
            extracted_batch_id = None

        # If we only have one batch id and input clearly refers to parent batch, do not use it as child id.
        if (
            extracted_batch_id
            and not parent_batch_id
            and "parent batch" in raw_input_lc
            and explicit_batch_id
            and str(extracted_batch_id).upper() == str(explicit_batch_id).upper()
        ):
            parent_batch_id = explicit_batch_id
            entity["parent_batch_id"] = parent_batch_id
            extracted_batch_id = None

        if extracted_batch_id:
            batch_id = extracted_batch_id
        elif parent_batch_id:
            batch_id = _generate_child_batch_id(parent_batch_id, entity.get("material_type"))
            auto_generated_child_batch = True
        else:
            batch_id = explicit_batch_id or state.get("batch_id") or new_batch_id()
    else:
        batch_id = extracted_batch_id or explicit_batch_id or state.get("batch_id") or new_batch_id()

    state["batch_id"] = batch_id
    logger.info(f"[WRITE] generated batch_id={batch_id}")

    if intent in {"PROCESSING", "DISPATCH"} and not _batch_exists(batch_id):
        if intent == "PROCESSING":
            created = _ensure_child_batch_exists_for_processing(
                batch_id=batch_id,
                parent_batch_id=entity.get("parent_batch_id"),
                material_type=entity.get("material_type"),
                vendor_id=vendor_id,
                intake_weight=float(entity.get("quantity_kg") or 0.0),
            )
            if created:
                logger.info(f"[WRITE] created child batch from parent | batch_id={batch_id}")

    if intent in {"PROCESSING", "DISPATCH"} and not _batch_exists(batch_id):
        state["error"] = (
            f"Batch ID {batch_id} does not exist. "
            "Log a COLLECTING entry for this batch first, or use an existing batch ID."
        )
        state["response_to_user"] = state["error"]
        logger.warning(f"[WRITE] BLOCKED - missing batch_id={batch_id}")
        return state

    if batch_id and await _check_passport_locked(state.get("role", ""), batch_id):
        state["error"] = "This batch is passport-locked and cannot be modified."
        state["response_to_user"] = state["error"]
        logger.warning(f"[WRITE] BLOCKED — passport_locked=TRUE for batch {batch_id}")
        return state

    quantity = float(entity.get("quantity_kg") or 0.0)
    event_date = entity.get("date") or datetime.utcnow().date().isoformat()
    intake_material = entity.get("material_type") or "MIXED"

    try:
        perms = get_role_permissions(state.get("role", ""))

        if intent == "PURCHASE":
            _ensure_purchase_batch_exists(
                batch_id=batch_id,
                parent_batch_id=entity.get("parent_batch_id"),
                material_type=intake_material,
                vendor_id=vendor_id,
                intake_weight=quantity,
            )

            write_payload = {
                "task": "write_purchase",
                "table": "collection_events",
                "values": {
                    "batch_id": batch_id,
                    "bin_id": entity.get("bin_id"),
                    "worker_id": entity.get("worker_id") or state.get("user_id"),
                    "gps_lat": entity.get("gps_lat"),
                    "gps_lng": entity.get("gps_lng"),
                    "timestamp": event_date,
                    "vendor_id": vendor_id,
                    "channel": state.get("channel"),
                    "raw_input": state.get("raw_input"),
                    "confidence_score": float(state.get("confidence_score", 0.8)),
                },
            }
            precheck_msg = _precheck_insert_conflict(
                table=write_payload["table"],
                values=write_payload["values"],
                event_date=event_date,
            )
            if precheck_msg:
                state["error"] = precheck_msg
                state["response_to_user"] = precheck_msg
                return state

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
                f"'event_date': {event_date!r}, 'vendor_id': {vendor_id!r}, 'channel': {state.get('channel')!r}}}"
            )
            state["response_to_user"] = (
                f"Logged: COLLECTING intake of {quantity} kg {intake_material} "
                f"from source {entity.get('source_type') or 'not specified'} and Vendor {vendor_id or 'not specified'} "
                f"on {event_date}. Batch ID: {batch_id}."
            )
            logger.info("[WRITE] DB write successful")
            return state

        event_type = entity.get("event_type") or ("RECYCLING" if intent == "PROCESSING" else "DISPATCH")
        if event_type == "PROCESSING":
            event_type = "RECYCLING"
        yield_pct = await _vendor_yield(state.get("role", ""), vendor_id)
        output_weight, loss_pct = compute_output_and_loss(quantity, yield_pct)

        # Guard against impossible mass balance before writing.
        if output_weight > quantity:
            state["error"] = (
                "Anomaly detected: output weight cannot be greater than input weight. "
                f"Input={quantity:.2f} kg, Output={output_weight:.2f} kg."
            )
            state["response_to_user"] = state["error"]
            logger.warning(
                "[WRITE] BLOCKED - output_weight > input_weight "
                f"| batch_id={batch_id} | input={quantity} | output={output_weight}"
            )
            return state

        write_payload = {
            "task": "write_process_event",
            "table": "process_events",
            "values": {
                "event_id": str(uuid4()),
                "batch_id": batch_id,
                "event_type": event_type,
                "buyer_id": buyer_id if event_type == "DISPATCH" else None,
                "input_weight": quantity,
                "output_weight": output_weight,
                "loss_pct": loss_pct,
                "processing_time_min": 0,
                "anomaly_flag": False,
                "anomaly_reason": None,
            },
        }
        precheck_msg = _precheck_insert_conflict(
            table=write_payload["table"],
            values=write_payload["values"],
            event_date=event_date,
        )
        if precheck_msg:
            state["error"] = precheck_msg
            state["response_to_user"] = precheck_msg
            return state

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
        child_note = ""
        if auto_generated_child_batch:
            child_note = f" Generated child batch ID: {batch_id}."
        state["response_to_user"] = (
            f"Logged: {event_type} of {quantity} kg {entity.get('material_type') or 'material'} "
            f"from Vendor {vendor_id or 'not specified'} on {event_date}. "
            f"Predicted yield: {output_weight:.2f} kg ({yield_pct:.2f}% based on vendor history). "
            f"Estimated carbon saving: {carbon:.2f} kg CO2 if processed. Batch ID: {batch_id}.{child_note}"
        )
        logger.info("[WRITE] DB write successful")
    except Exception as exc:
        state["error"] = _friendly_write_error(exc, intent, batch_id)
        state["response_to_user"] = state["error"]
        logger.error(f"[WRITE] DB write failed: {exc}", exc_info=True)

    return state
