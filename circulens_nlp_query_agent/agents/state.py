from typing import Any, TypedDict


class CirkulensState(TypedDict, total=False):
    # Input
    raw_input: str
    user_id: str
    session_id: str
    role: str
    channel: str

    # Intent classification
    intent: str

    # Feature 2 fields
    extracted_entity_json: dict[str, Any]
    validation_errors: list[str]
    retry_count: int
    confirmation_pending: bool
    confirmed: bool
    cancellation_requested: bool
    confidence_score: float

    # Feature 3 fields
    filter_json: dict[str, Any]
    generated_sql: str
    query_results: list[dict[str, Any]]
    query_params: list[dict[str, Any]]
    narrative: str
    serve_from_context: bool

    # Anomaly detection fields
    approval_pending: bool
    pending_operation_id: str
    anomalies: list[dict[str, Any]]
    xai_explanation: dict[str, Any]
    user_email: str
    validated_data: dict[str, Any]
    prior_messages: list[dict[str, Any]]
    context_window_used: int

    # Shared
    response_to_user: str
    error: str
    trace_id: str
    batch_id: str
