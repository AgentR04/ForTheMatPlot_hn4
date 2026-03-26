"""
Anomaly detection node for safeguarding database operations.
Integrates multi-factor anomaly detection before query execution or data writes.
"""

import logging
import os
from datetime import datetime

from circulens_nlp_query_agent.agents.state import CirkulensState
from circulens_nlp_query_agent.safeguards.anomaly_models import (
    OperationMetadata,
    OperationType,
)
from circulens_nlp_query_agent.safeguards.approval_manager import ApprovalManager
from circulens_nlp_query_agent.safeguards.baseline_calculator import BaselineCalculator
from circulens_nlp_query_agent.safeguards.domain_rules import DomainRuleEngine
from circulens_nlp_query_agent.safeguards.email_service import EmailService
from circulens_nlp_query_agent.safeguards.xai_explainer import XAIExplainer

logger = logging.getLogger("circulens.nodes.check_anomalies")

# Initialize safeguard components (singleton pattern)
_approval_manager = None
_baseline_calculator = None
_domain_rules_engine = None
_email_service = None
_xai_explainer = None


def _is_chat_history_query(raw_input: str) -> bool:
    text = (raw_input or "").lower()
    markers = [
        "last chat",
        "previous chat",
        "chat history",
        "conversation history",
        "what did we discuss",
        "what did we talk",
    ]
    return any(m in text for m in markers)


def _get_approval_manager() -> ApprovalManager:
    """Get or create approval manager instance"""
    global _approval_manager
    if _approval_manager is None:
        jwt_secret = os.getenv("ANOMALY_JWT_SECRET", "opaque-token-mode")
        _approval_manager = ApprovalManager(jwt_secret)
    return _approval_manager


def _get_baseline_calculator(db_connection: str) -> BaselineCalculator:
    """Get or create baseline calculator instance"""
    global _baseline_calculator
    if _baseline_calculator is None:
        if not db_connection:
            logger.warning("Database connection not available for baseline calculator")
            return None
        _baseline_calculator = BaselineCalculator(db_connection)
    return _baseline_calculator


def _get_domain_rules_engine(db_connection: str) -> DomainRuleEngine:
    """Get or create domain rules engine instance"""
    global _domain_rules_engine
    if _domain_rules_engine is None:
        _domain_rules_engine = DomainRuleEngine(db_connection)
    return _domain_rules_engine


def _get_email_service() -> EmailService:
    """Get or create email service instance"""
    global _email_service
    if _email_service is None:
        smtp_host = os.getenv("SMTP_HOST", "")
        smtp_port = os.getenv("SMTP_PORT", "")
        sender_email = os.getenv("SMTP_SENDER_EMAIL", "")
        smtp_password = os.getenv("SMTP_PASSWORD", "")

        if not (smtp_host and smtp_port and sender_email and smtp_password):
            logger.warning("[CHECK_ANOMALIES] SMTP not configured; approval emails disabled")
            return None

        try:
            _email_service = EmailService(
                smtp_host=smtp_host,
                smtp_port=int(smtp_port),
                sender_email=sender_email,
                smtp_password=smtp_password,
            )
        except Exception as exc:
            logger.warning(f"[CHECK_ANOMALIES] Failed to initialize EmailService: {exc}")
            return None
    return _email_service


def _get_xai_explainer(db_connection: str) -> XAIExplainer:
    """Get or create XAI explainer instance"""
    global _xai_explainer
    if _xai_explainer is None:
        if not db_connection:
            logger.warning("Database connection not available for XAI explainer")
            return None
        _xai_explainer = XAIExplainer(db_connection)
    return _xai_explainer


async def check_anomalies_node(state: CirkulensState) -> CirkulensState:
    """
    Check for anomalies in the operation before execution.

    For QUERY operations: validates the query against baselines and domain rules
    For WRITE operations: validates data against domain constraints

    If anomalies detected with HIGH/CRITICAL risk, sets approval_pending=True
    and stores pending operation for admin approval.

    Args:
        state: CirkulensState containing operation details

    Returns:
        Updated CirkulensState with anomaly detection results
    """
    if state.get("error"):
        return state

    # Skip if anomaly detection is disabled
    if not _get_approval_manager():
        logger.debug("[CHECK_ANOMALIES] Anomaly detection disabled")
        return state

    intent = state.get("intent", "OTHER")
    operation_type = None
    table = None
    data = {}

    try:
        if intent == "QUERY":
            # Skip anomaly gate for read-only queries (approval only applies to writes)
            logger.debug("[CHECK_ANOMALIES] Skipping anomaly checks for read-only QUERY")
            return state

        # Determine operation type and extract data based on intent
        if False:
            # QUERY block removed; all reads skip anomaly gate
            operation_type = OperationType.SELECT.value
            # Extract table from generated SQL
            sql = state.get("generated_sql", "")
            if "FROM" in sql:
                parts = sql.split("FROM")
                if len(parts) > 1:
                    table = parts[1].strip().split()[0]
            data = {
                "sql": sql,
                "role": state.get("role", ""),
            }

        elif intent in {"PURCHASE", "PROCESSING", "DISPATCH"}:
            # Determine write operation type from intent
            operation_type = OperationType.INSERT.value
            table = intent.lower()  # Normalize intent to table name

            entity = state.get("extracted_entity_json", {}) or {}
            quantity = entity.get("quantity_kg")
            try:
                input_weight = float(quantity) if quantity is not None else None
            except (TypeError, ValueError):
                input_weight = None

            # Use extracted entity data as anomaly input for write intents.
            # validated_data is not always populated in the API flow.
            data = {
                "batch_id": entity.get("batch_id") or state.get("batch_id"),
                "parent_batch_id": entity.get("parent_batch_id"),
                "event_type": entity.get("event_type")
                or ("DISPATCH" if intent == "DISPATCH" else ("RECYCLING" if intent == "PROCESSING" else None)),
                "material_type": entity.get("material_type"),
                "input_weight": input_weight,
                "output_weight": entity.get("output_weight"),
                "loss_pct": entity.get("loss_pct"),
                "vendor_id": entity.get("vendor_id"),
                "buyer_id": entity.get("buyer_id"),
                "channel": state.get("channel", ""),
            }

            validated_data = state.get("validated_data", {})
            if isinstance(validated_data, dict):
                data.update({k: v for k, v in validated_data.items() if v is not None})

        else:
            logger.debug(f"[CHECK_ANOMALIES] Skipping unsupported intent: {intent}")
            return state

        if not table:
            logger.debug("[CHECK_ANOMALIES] Could not determine table name")
            return state

        # Create operation metadata
        operation_metadata = OperationMetadata(
            operation_id=f"{intent}_{datetime.utcnow().timestamp()}",
            operation_type=operation_type,
            table=table,
            user_id=state.get("user_id", "unknown"),
            timestamp=datetime.utcnow(),
            source_service="circulens_agent",
            data=data,
        )

        # Check for anomalies
        anomalies = []

        # Check domain rules
        db_connection = os.getenv("NEON_DB_CONNECTION_STRING")
        if db_connection:
            domain_engine = _get_domain_rules_engine(db_connection)
            domain_anomaly = domain_engine.check_domain_rules(operation_metadata)
            if domain_anomaly:
                anomalies.append(domain_anomaly)
                logger.warning(
                    f"[CHECK_ANOMALIES] Domain rule violation: {domain_anomaly.description}"
                )

        # Check baseline statistics
        baseline_calc = _get_baseline_calculator(db_connection)
        if baseline_calc and operation_type == OperationType.SELECT.value:
            baseline_anomaly = baseline_calc.check_query_baseline(
                table, operation_metadata
            )
            if baseline_anomaly:
                anomalies.append(baseline_anomaly)
                logger.warning(
                    f"[CHECK_ANOMALIES] Baseline anomaly: {baseline_anomaly.description}"
                )

        # If anomalies detected, generate explanation and create approval request
        if anomalies:
            xai_explainer = _get_xai_explainer(db_connection)
            if not xai_explainer:
                logger.error("XAI explainer unavailable - cannot generate explanation")
                state["error"] = "Anomaly detection failed: XAI service unavailable"
                return state
            xai_explanation = xai_explainer.explain_anomalies(anomalies, operation_metadata, {})

            logger.warning(
                f"[CHECK_ANOMALIES] Detected {len(anomalies)} anomalies - "
                f"Risk: {xai_explanation.risk_level}"
            )

            # Create approval token
            approval_manager = _get_approval_manager()
            admin_email = os.getenv("ADMIN_EMAIL", "")
            token = approval_manager.create_token(
                operation_metadata.operation_id, admin_email
            )

            # Store pending operation
            approval_manager.store_pending_operation(
                operation_metadata.operation_id,
                token,
                operation_metadata,
                xai_explanation,
                admin_email,
            )

            # Send approval request email
            email_service = _get_email_service()
            if email_service:
                try:
                    approval_link = f"approve://{token}"
                    rejection_link = f"reject://{token}"
                    email_service.send_approval_request(
                        admin_email,
                        operation_metadata,
                        xai_explanation,
                        approval_link,
                        rejection_link,
                    )
                except Exception as exc:
                    logger.warning(f"[CHECK_ANOMALIES] Failed to send approval email: {exc}")

            # Set state to pending approval
            state["approval_pending"] = True
            state["pending_operation_id"] = operation_metadata.operation_id
            state["anomalies"] = [
                {
                    "type": a.type,
                    "description": a.description,
                    "severity": "high" if float(getattr(a, "deviation_score", 0.0)) >= 70 else ("medium" if float(getattr(a, "deviation_score", 0.0)) >= 40 else "low"),
                }
                for a in anomalies
            ]
            state["xai_explanation"] = {
                "risk_level": xai_explanation.risk_level,
                "summary": xai_explanation.summary,
                "anomaly_count": len(xai_explanation.anomalies),
            }
            state["confirmation_pending"] = False
            state["confirmed"] = False
            top_issue = anomalies[0].description if anomalies else "Potential risk detected"
            state["response_to_user"] = (
                "Request paused for safety review. "
                f"Reason: {top_issue}. "
                f"Risk level: {xai_explanation.risk_level.upper()}. "
                "An admin approval is required before this operation can continue."
            )

            logger.info(
                f"[CHECK_ANOMALIES] Approval request created: {operation_metadata.operation_id}"
            )

        else:
            logger.info("[CHECK_ANOMALIES] No anomalies detected - proceeding")

    except Exception as exc:
        logger.error(f"[CHECK_ANOMALIES] Error during anomaly check: {exc}", exc_info=True)
        state["error"] = f"Anomaly detection failed: {str(exc)}"

    return state
