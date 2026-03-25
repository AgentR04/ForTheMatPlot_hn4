from langgraph.graph import END, START, StateGraph

from circulens_nlp_query_agent.agents.nodes import (
    build_sql_node,
    check_anomalies_node,
    check_role_permission_node,
    classify_intent_node,
    confirmation_gate_node,
    error_node,
    execute_query_node,
    extract_entities_node,
    extract_query_filter_node,
    log_trace_node,
    narrate_results_node,
    load_chat_context_node,
    self_correct_node,
    validate_entities_node,
    validate_sql_guardrails_node,
    write_to_bigquery_node,
)
from circulens_nlp_query_agent.agents.permissions import role_can_write
from circulens_nlp_query_agent.agents.state import CirkulensState

_graph = None


def _route_start(state: CirkulensState) -> str:
    if state.get("confirmation_pending"):
        return "confirmation_gate_node"
    return "load_chat_context_node"


def _route_after_permissions(state: CirkulensState) -> str:
    if state.get("error"):
        return "error_node"

    intent = state.get("intent", "OTHER")
    if intent in {"PURCHASE", "PROCESSING", "DISPATCH"}:
        return "extract_entities_node"
    if intent == "QUERY":
        return "extract_query_filter_node"

    state["error"] = f"Intent '{intent}' is not implemented yet."
    return "error_node"


def _route_after_validate_entities(state: CirkulensState) -> str:
    if state.get("error"):
        return "error_node"

    has_errors = bool(state.get("validation_errors"))
    if not has_errors:
        if role_can_write(state.get("role", "")):
            return "confirmation_gate_node"
        state["error"] = "Your role is read-only and cannot write entries."
        return "error_node"

    if int(state.get("retry_count", 0)) < 2:
        return "self_correct_node"

    state["error"] = "Validation failed after retries. Please provide complete and valid details."
    return "error_node"


def _route_after_confirmation(state: CirkulensState) -> str:
    if state.get("confirmation_pending"):
        return END
    if state.get("confirmed"):
        return "check_anomalies_node"
    if state.get("error"):
        return "log_trace_node"
    return END


def _route_after_sql_validation(state: CirkulensState) -> str:
    if state.get("error"):
        return "error_node"
    return "check_anomalies_node"


def _route_after_build_sql(state: CirkulensState) -> str:
    if state.get("error"):
        return "error_node"
    if state.get("serve_from_context"):
        return "log_trace_node"
    return "validate_sql_guardrails_node"


def _route_after_anomaly_check(state: CirkulensState) -> str:
    """Route after anomaly check - handles both QUERY and WRITE paths"""
    if state.get("error"):
        return "error_node"

    # If anomalies detected and approval is pending
    if state.get("approval_pending"):
        return "confirmation_gate_node"

    # Route based on intent/operation context
    intent = state.get("intent", "OTHER")

    # QUERY path: go to execute_query
    if intent == "QUERY":
        return "execute_query_node"

    # WRITE path: go to write_to_bigquery
    if intent in {"PURCHASE", "PROCESSING", "DISPATCH"}:
        return "write_to_bigquery_node"

    return "error_node"


def build_graph():
    graph = StateGraph(CirkulensState)

    graph.add_node("classify_intent_node", classify_intent_node)
    graph.add_node("load_chat_context_node", load_chat_context_node)
    graph.add_node("check_role_permission_node", check_role_permission_node)
    graph.add_node("extract_entities_node", extract_entities_node)
    graph.add_node("validate_entities_node", validate_entities_node)
    graph.add_node("self_correct_node", self_correct_node)
    graph.add_node("confirmation_gate_node", confirmation_gate_node)
    graph.add_node("write_to_bigquery_node", write_to_bigquery_node)
    graph.add_node("extract_query_filter_node", extract_query_filter_node)
    graph.add_node("build_sql_node", build_sql_node)
    graph.add_node("validate_sql_guardrails_node", validate_sql_guardrails_node)
    graph.add_node("check_anomalies_node", check_anomalies_node)
    graph.add_node("execute_query_node", execute_query_node)
    graph.add_node("narrate_results_node", narrate_results_node)
    graph.add_node("log_trace_node", log_trace_node)
    graph.add_node("error_node", error_node)

    graph.add_conditional_edges(START, _route_start, {
        "load_chat_context_node": "load_chat_context_node",
        "confirmation_gate_node": "confirmation_gate_node",
    })
    graph.add_edge("load_chat_context_node", "classify_intent_node")
    graph.add_edge("classify_intent_node", "check_role_permission_node")
    graph.add_conditional_edges(
        "check_role_permission_node",
        _route_after_permissions,
        {
            "error_node": "error_node",
            "extract_entities_node": "extract_entities_node",
            "extract_query_filter_node": "extract_query_filter_node",
        },
    )

    graph.add_edge("extract_entities_node", "validate_entities_node")
    graph.add_conditional_edges(
        "validate_entities_node",
        _route_after_validate_entities,
        {
            "confirmation_gate_node": "confirmation_gate_node",
            "self_correct_node": "self_correct_node",
            "error_node": "error_node",
        },
    )
    graph.add_edge("self_correct_node", "validate_entities_node")

    graph.add_conditional_edges(
        "confirmation_gate_node",
        _route_after_confirmation,
        {
            "check_anomalies_node": "check_anomalies_node",
            "log_trace_node": "log_trace_node",
            END: END,
        },
    )

    graph.add_edge("extract_query_filter_node", "build_sql_node")
    graph.add_conditional_edges(
        "build_sql_node",
        _route_after_build_sql,
        {
            "validate_sql_guardrails_node": "validate_sql_guardrails_node",
            "log_trace_node": "log_trace_node",
            "error_node": "error_node",
        },
    )
    graph.add_conditional_edges(
        "validate_sql_guardrails_node",
        _route_after_sql_validation,
        {
            "check_anomalies_node": "check_anomalies_node",
            "error_node": "error_node",
        },
    )

    # Single routing for check_anomalies_node - handles both QUERY and WRITE paths
    graph.add_conditional_edges(
        "check_anomalies_node",
        _route_after_anomaly_check,
        {
            "execute_query_node": "execute_query_node",
            "write_to_bigquery_node": "write_to_bigquery_node",
            "confirmation_gate_node": "confirmation_gate_node",
            "error_node": "error_node",
        },
    )
    graph.add_edge("execute_query_node", "narrate_results_node")
    graph.add_edge("narrate_results_node", "log_trace_node")
    graph.add_edge("write_to_bigquery_node", "log_trace_node")

    graph.add_edge("error_node", "log_trace_node")
    graph.add_edge("log_trace_node", END)

    return graph.compile()


def get_graph():
    global _graph
    if _graph is None:
        _graph = build_graph()
    return _graph


async def run_graph(state: CirkulensState) -> CirkulensState:
    graph = get_graph()
    return await graph.ainvoke(state)
