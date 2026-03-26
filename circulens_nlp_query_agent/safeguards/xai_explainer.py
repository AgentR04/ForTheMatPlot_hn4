"""
Explainable AI (XAI) explanation generation
Creates human-readable explanations for detected anomalies
"""

import logging
from typing import List, Dict, Any
from datetime import datetime
from .anomaly_models import (
    Anomaly,
    XAIExplanation,
    BaselineStats,
    OperationMetadata,
    RiskLevel
)

logger = logging.getLogger(__name__)


class XAIExplainer:
    """Generates explainable AI explanations for anomalies"""

    def __init__(self, db_connection_string: str):
        """Initialize XAI explainer with database connection"""
        self.db_connection_string = db_connection_string

    def explain_anomalies(
        self,
        anomalies: List[Anomaly],
        operation: OperationMetadata,
        baselines: Dict[str, BaselineStats]
    ) -> XAIExplanation:
        """
        Generate comprehensive XAI explanation for detected anomalies

        Args:
            anomalies: List of detected anomalies
            operation: Operation metadata
            baselines: Dictionary of baseline statistics

        Returns:
            XAIExplanation object
        """
        if not anomalies:
            return None

        # Calculate overall risk level
        risk_level = self._calculate_risk_level(anomalies)

        # Extract top contributing factors
        top_factors = self._extract_top_factors(anomalies)

        # Generate historical context
        historical_context = self._generate_historical_context(operation, anomalies)

        # Generate recommendation
        recommendation = self._generate_recommendation(risk_level, anomalies)

        # Generate summary
        summary = self._generate_summary(anomalies, risk_level)

        explanation = XAIExplanation(
            operation_id=operation.operation_id,
            risk_level=risk_level,
            anomalies=anomalies,
            top_factors=top_factors,
            historical_context=historical_context,
            recommendation=recommendation,
            summary=summary,
            generated_at=datetime.utcnow()
        )

        logger.info(f"Generated XAI explanation for {operation.operation_id}: {risk_level}")
        return explanation

    def _calculate_risk_level(self, anomalies: List[Anomaly]) -> str:
        """
        Calculate overall risk level from anomalies

        Args:
            anomalies: List of anomalies

        Returns:
            Risk level: "low", "medium", "high", or "critical"
        """
        if not anomalies:
            return RiskLevel.LOW.value

        # Calculate weighted risk score
        risk_scores = []

        for anomaly in anomalies:
            # Deviation score (0-100) + Confidence (0-100) = max 200
            # Normalize to 0-100
            combined_score = (anomaly.deviation_score * anomaly.confidence) / 100

            # Weight by type (domain/integrity anomalies are more serious)
            type_weight = {
                'integrity': 1.5,
                'domain': 1.3,
                'statistical': 1.0,
                'behavioral': 0.8
            }
            weight = type_weight.get(anomaly.type, 1.0)

            risk_scores.append(combined_score * weight)

        avg_risk = sum(risk_scores) / len(risk_scores) if risk_scores else 0

        # Map to risk levels
        if avg_risk >= 75:
            return RiskLevel.CRITICAL.value
        elif avg_risk >= 55:
            return RiskLevel.HIGH.value
        elif avg_risk >= 35:
            return RiskLevel.MEDIUM.value
        else:
            return RiskLevel.LOW.value

    def _extract_top_factors(self, anomalies: List[Anomaly]) -> List[Dict[str, Any]]:
        """
        Extract top contributing factors from anomalies

        Args:
            anomalies: List of anomalies

        Returns:
            List of top factors sorted by contribution
        """
        factors = []

        for anomaly in anomalies:
            # Calculate contribution score
            contribution_score = (anomaly.deviation_score * anomaly.confidence) / 100

            factor = {
                'factor': anomaly.metric_name,
                'anomaly_type': anomaly.type,
                'contribution': f"{contribution_score:.1f}%",
                'contribution_score': contribution_score,
                'baseline': self._safe_round(anomaly.baseline_value),
                'observed': self._safe_round(anomaly.observed_value),
                'explanation': self._explain_anomaly_details(anomaly),
                'z_score': anomaly.z_score,
                'severity': self._rate_severity(anomaly)
            }
            factors.append(factor)

        # Sort by contribution score
        factors.sort(key=lambda x: x['contribution_score'], reverse=True)

        # Return top 3-5 factors
        return [
            {
                'factor': f['factor'],
                'contribution': f['contribution'],
                'explanation': f['explanation']
            }
            for f in factors[:5]
        ]

    @staticmethod
    def _safe_round(value: Any) -> Any:
        """Round numeric values for display, pass through non-numeric values unchanged."""
        if isinstance(value, bool):
            return value
        if isinstance(value, (int, float)):
            return round(float(value), 4)
        return value

    def _explain_anomaly_details(self, anomaly: Anomaly) -> str:
        """Generate detailed explanation for an anomaly"""
        baseline = anomaly.baseline_value
        observed = anomaly.observed_value
        deviation = anomaly.deviation_score

        if anomaly.type == 'statistical':
            direction = "above" if observed > baseline else "below"
            return (
                f"{anomaly.metric_name} is {direction} baseline. "
                f"Baseline: {baseline:.2f}, Observed: {observed:.2f}. "
                f"Deviation: {deviation:.1f}%. "
                f"{anomaly.explanation}"
            )
        elif anomaly.type == 'domain':
            return (
                f"Domain rule violation: {anomaly.description}. "
                f"Expected: {baseline}, Got: {observed}. "
                f"{anomaly.explanation}"
            )
        elif anomaly.type == 'integrity':
            return (
                f"Data integrity issue: {anomaly.description}. "
                f"Expected: {baseline}, Got: {observed}. "
                f"{anomaly.explanation}"
            )
        elif anomaly.type == 'behavioral':
            return (
                f"Behavioral anomaly: {anomaly.description}. "
                f"{anomaly.explanation}"
            )
        else:
            return anomaly.explanation

    def _rate_severity(self, anomaly: Anomaly) -> str:
        """Rate severity of an anomaly"""
        combined_score = (anomaly.deviation_score * anomaly.confidence) / 100

        if combined_score >= 80:
            return "critical"
        elif combined_score >= 60:
            return "high"
        elif combined_score >= 40:
            return "medium"
        else:
            return "low"

    def _generate_historical_context(
        self,
        operation: OperationMetadata,
        anomalies: List[Anomaly]
    ) -> str:
        """
        Generate historical context for the anomalies

        Args:
            operation: Operation metadata
            anomalies: List of anomalies

        Returns:
            Human-readable historical context
        """
        # Count anomaly types
        type_counts = {}
        for anomaly in anomalies:
            type_counts[anomaly.type] = type_counts.get(anomaly.type, 0) + 1

        context_parts = []

        # Table-specific context
        table = operation.table
        if table == 'batches':
            context_parts.append(f"Operation on '{table}' table")
        elif table == 'process_events':
            context_parts.append(f"Processing event detected")
        elif table == 'collection_events':
            context_parts.append(f"Collection event detected")

        # Anomaly type context
        if 'integrity' in type_counts:
            context_parts.append(
                f"Data integrity issues found ({type_counts['integrity']})"
            )
        if 'domain' in type_counts:
            context_parts.append(
                f"Business rule violations found ({type_counts['domain']})"
            )
        if 'statistical' in type_counts:
            context_parts.append(
                f"Statistical outliers found ({type_counts['statistical']})"
            )

        # Default message
        if not context_parts:
            context_parts.append("Anomaly detected in database operation")

        return " | ".join(context_parts)

    def _generate_recommendation(
        self,
        risk_level: str,
        anomalies: List[Anomaly]
    ) -> str:
        """
        Generate recommendation based on risk level and anomalies

        Args:
            risk_level: Overall risk level
            anomalies: List of anomalies

        Returns:
            Recommendation text
        """
        # Check for critical integrity issues
        has_integrity_issues = any(a.type == 'integrity' for a in anomalies)

        if risk_level == RiskLevel.CRITICAL.value:
            if has_integrity_issues:
                return "BLOCK - Critical data integrity issue. Requires immediate investigation."
            else:
                return "APPROVE_AFTER_REVIEW - High risk. Review anomalies carefully before approving."

        elif risk_level == RiskLevel.HIGH.value:
            return "APPROVE_AFTER_REVIEW - Notable anomalies detected. Review before proceeding."

        elif risk_level == RiskLevel.MEDIUM.value:
            return "APPROVE_AFTER_REVIEW - Minor anomalies detected. Safe to approve with caution."

        else:
            return "AUTO_APPROVE - No significant anomalies. Safe to proceed."

    def _generate_summary(
        self,
        anomalies: List[Anomaly],
        risk_level: str
    ) -> str:
        """
        Generate brief summary of anomalies

        Args:
            anomalies: List of anomalies
            risk_level: Overall risk level

        Returns:
            Summary text
        """
        if not anomalies:
            return "No anomalies detected. Operation appears safe."

        type_count = {}
        for anomaly in anomalies:
            type_count[anomaly.type] = type_count.get(anomaly.type, 0) + 1

        summary_parts = [f"Detected {len(anomalies)} anomaly(ies):"]

        for anomaly_type, count in sorted(type_count.items()):
            summary_parts.append(f"  • {count} {anomaly_type.capitalize()}")

        summary_parts.append(f"Overall Risk Level: {risk_level.upper()}")

        return "\n".join(summary_parts)
