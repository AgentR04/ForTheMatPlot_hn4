from circulens_nlp_query_agent.agents.permissions import role_can_access_table
from circulens_nlp_query_agent.agents.state import CirkulensState


def _extend_where(where_parts: list[str], fragment: str) -> None:
    if fragment:
        where_parts.append(fragment)


def _base_query(metric: str) -> tuple[str, list[str], str | None]:
    metric = metric or "yield"
    if metric == "yield":
        return (
            """
            SELECT pe.batch_id, b.material_type, ce.vendor_id,
                   ROUND((pe.output_weight / pe.input_weight) * 100, 2) AS yield_pct,
                   pe.output_weight, pe.input_weight
                 FROM process_events pe
                 JOIN batches b USING(batch_id)
                 LEFT JOIN collection_events ce USING(batch_id)
            """,
            ["process_events", "batches", "collection_events"],
            "ce.timestamp",
        )
    if metric == "carbon":
        return (
            """
            SELECT b.material_type, ce.vendor_id,
                   SUM(b.carbon_saved_kg) AS total_carbon_saved,
                   COUNT(*) AS batch_count
                 FROM batches b
                 LEFT JOIN collection_events ce USING(batch_id)
            """,
            ["batches", "collection_events"],
            "ce.timestamp",
        )
    if metric == "anomalies":
        return (
            """
            SELECT pe.batch_id, pe.event_type, pe.anomaly_reason,
                   pe.input_weight, pe.output_weight, pe.loss_pct
                 FROM process_events pe
            """,
            ["process_events"],
            None,
        )
    if metric == "batch_count":
        return (
            """
            SELECT b.status, b.material_type, COUNT(*) AS count
            FROM batches b
            """,
            ["batches"],
            None,
        )
    if metric == "vendor_score":
        return (
            """
            SELECT ce.vendor_id,
                   AVG((pe.output_weight / pe.input_weight) * 100) AS avg_yield_pct,
                   AVG(pe.loss_pct) AS avg_loss_pct,
                   COUNT(*) AS batch_count
                 FROM process_events pe
                 JOIN collection_events ce USING(batch_id)
            """,
            ["process_events", "collection_events"],
            "ce.timestamp",
        )
    if metric == "weight":
        return (
            """
            SELECT b.material_type, ce.vendor_id,
                   SUM(COALESCE(pe.input_weight, ce.estimated_weight)) AS total_weight
                 FROM batches b
                 LEFT JOIN process_events pe USING(batch_id)
                 LEFT JOIN collection_events ce USING(batch_id)
            """,
            ["batches", "process_events", "collection_events"],
            "ce.timestamp",
        )
    if metric == "loss":
        return (
            """
            SELECT pe.batch_id, pe.event_type, pe.loss_pct, pe.input_weight, pe.output_weight
            FROM process_events pe
            """,
            ["process_events"],
            None,
        )
    return _base_query("yield")


def _order_or_group(group_by: str | None, metric: str) -> tuple[str, str]:
    group_sql = ""
    if group_by in {"material_type", "vendor_id", "event_type"}:
        group_sql = f" GROUP BY {group_by}"
    if group_by == "date":
        group_sql = " GROUP BY DATE(ce.timestamp)"
    if metric in {"batch_count", "carbon", "weight", "vendor_score"} and not group_sql:
        group_sql = ""
    return group_sql, " ORDER BY 1 DESC"


async def build_sql_node(state: CirkulensState) -> CirkulensState:
    if state.get("error"):
        return state

    role = state.get("role", "")
    filter_json = state.get("filter_json", {})
    metric = (filter_json.get("metric") or "yield").lower()

    sql, tables, date_col = _base_query(metric)
    for table in tables:
        if not role_can_access_table(role, table):
            state["error"] = f"Role {role} cannot access table {table}"
            return state

    where_parts: list[str] = []
    params: list[dict] = []

    if metric == "yield":
        _extend_where(where_parts, "pe.event_type = 'PROCESSING'")
    if metric == "anomalies":
        _extend_where(where_parts, "pe.anomaly_flag = TRUE")

    material = filter_json.get("material_type")
    if material:
        _extend_where(where_parts, "b.material_type = :material_type" if "batches" in tables else "material_type = :material_type")
        params.append({"name": "material_type", "value": material, "type": "STRING"})

    vendor_id = filter_json.get("vendor_id")
    if vendor_id:
        _extend_where(where_parts, "ce.vendor_id = :vendor_id")
        params.append({"name": "vendor_id", "value": vendor_id, "type": "STRING"})

    date_from = filter_json.get("date_from")
    if date_from and date_col:
        _extend_where(where_parts, f"{date_col} >= CAST(:date_from AS TIMESTAMP)")
        params.append({"name": "date_from", "value": date_from, "type": "STRING"})

    date_to = filter_json.get("date_to")
    if date_to and date_col:
        _extend_where(where_parts, f"{date_col} <= CAST(:date_to AS TIMESTAMP)")
        params.append({"name": "date_to", "value": date_to, "type": "STRING"})

    if where_parts:
        sql += " WHERE " + " AND ".join(where_parts)

    group_sql, order_sql = _order_or_group(filter_json.get("group_by"), metric)
    sql += group_sql
    sql += order_sql

    limit_value = int(filter_json.get("limit") or 10)
    sql += " LIMIT :limit"
    params.append({"name": "limit", "value": limit_value, "type": "INT64"})

    state["generated_sql"] = " ".join(sql.split())
    state["query_params"] = params
    return state
