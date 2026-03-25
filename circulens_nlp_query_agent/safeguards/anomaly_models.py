"""
Data models and enums for Anomaly Detection Service
Defines the core data structures and type contracts
"""

from dataclasses import dataclass, field
from datetime import datetime
from typing import Dict, List, Any, Optional
from enum import Enum
import uuid


class OperationType(Enum):
    """Database operation types"""
    INSERT = "insert"
    UPDATE = "update"
    DELETE = "delete"
    SELECT = "select"


class RiskLevel(Enum):
    """Risk severity levels"""
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class AnomalyType(Enum):
    """Types of anomalies detected"""
    STATISTICAL = "statistical"
    DOMAIN = "domain"
    BEHAVIORAL = "behavioral"
    INTEGRITY = "integrity"


class ApprovalStatus(Enum):
    """Approval workflow status"""
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    EXPIRED = "expired"


@dataclass
class Anomaly:
    """Single detected anomaly"""
    type: str  # AnomalyType value
    table: str
    description: str
    deviation_score: float  # 0-100
    confidence: float  # 0-100 (statistical confidence)
    metric_name: str
    baseline_value: float
    observed_value: float
    threshold: float
    z_score: Optional[float] = None
    explanation: str = ""

    def to_dict(self) -> dict:
        """Convert to dictionary for JSON serialization"""
        return {
            'type': self.type,
            'table': self.table,
            'description': self.description,
            'deviation_score': round(self.deviation_score, 2),
            'confidence': round(self.confidence, 2),
            'metric_name': self.metric_name,
            'baseline_value': self.baseline_value,
            'observed_value': self.observed_value,
            'threshold': self.threshold,
            'z_score': round(self.z_score, 2) if self.z_score else None,
            'explanation': self.explanation
        }


@dataclass
class XAIExplanation:
    """Explainable AI explanation for anomalies"""
    operation_id: str
    risk_level: str  # RiskLevel value
    anomalies: List[Anomaly]
    top_factors: List[Dict[str, Any]] = field(default_factory=list)
    historical_context: str = ""
    recommendation: str = ""  # BLOCK, APPROVE_AFTER_REVIEW, AUTO_APPROVE
    generated_at: datetime = field(default_factory=datetime.utcnow)
    summary: str = ""

    def to_dict(self) -> dict:
        """Convert to dictionary for JSON serialization"""
        return {
            'operation_id': self.operation_id,
            'risk_level': self.risk_level,
            'recommendation': self.recommendation,
            'summary': self.summary,
            'anomalies': [a.to_dict() for a in self.anomalies],
            'top_factors': self.top_factors,
            'historical_context': self.historical_context,
            'generated_at': self.generated_at.isoformat()
        }

    def to_html_summary(self) -> str:
        """Convert to HTML for email display"""
        risk_colors = {
            'critical': '#dc3545',
            'high': '#fd7e14',
            'medium': '#ffc107',
            'low': '#28a745'
        }
        risk_color = risk_colors.get(self.risk_level, '#6c757d')

        html = f"""
        <div style="border: 2px solid {risk_color}; padding: 15px; border-radius: 5px; margin: 10px 0;">
            <h3 style="color: {risk_color}; margin-top: 0;">Risk Level: {self.risk_level.upper()}</h3>
            <p><strong>Summary:</strong> {self.summary}</p>
            <p><strong>Recommendation:</strong> {self.recommendation}</p>

            <h4>Anomalies Detected ({len(self.anomalies)}):</h4>
            <ul>
        """

        for anomaly in self.anomalies:
            html += f"""
                <li>
                    <strong>{anomaly.type.upper()}:</strong> {anomaly.description}<br/>
                    <small>
                        Baseline: {anomaly.baseline_value} |
                        Observed: {anomaly.observed_value} |
                        Deviation: {anomaly.deviation_score}% |
                        Confidence: {anomaly.confidence}%
                    </small>
                </li>
            """

        html += """
            </ul>

            <h4>Top Contributing Factors:</h4>
            <ol>
        """

        for factor in self.top_factors:
            html += f"""
                <li>
                    <strong>{factor.get('factor', 'Unknown')}:</strong>
                    {factor.get('contribution', '0%')} contribution<br/>
                    <small>{factor.get('explanation', '')}</small>
                </li>
            """

        html += f"""
            </ol>

            <p><small><em>Historical Context:</em> {self.historical_context}</small></p>
        </div>
        """

        return html


@dataclass
class OperationMetadata:
    """Metadata for database operation being checked"""
    operation_id: str
    operation_type: str  # OperationType value
    table: str
    data: Dict[str, Any]  # The data being inserted/updated
    user_id: str
    timestamp: datetime
    source_service: str  # "whatsapp_service", "call_service", "main", etc.
    affected_columns: Optional[List[str]] = None  # Specific columns being modified

    def __post_init__(self):
        if self.affected_columns is None:
            self.affected_columns = list(self.data.keys()) if isinstance(self.data, dict) else []


@dataclass
class ApprovalToken:
    """JWT approval token for email links"""
    token: str
    operation_id: str
    admin_email: str
    created_at: datetime
    expires_at: datetime
    status: str  # ApprovalStatus value
    xai_explanation: Optional[XAIExplanation] = None
    decision_time: Optional[datetime] = None
    decision_reason: Optional[str] = None

    def is_valid(self) -> bool:
        """Check if token is still valid"""
        return (
            self.status == ApprovalStatus.PENDING.value and
            datetime.utcnow() < self.expires_at
        )


@dataclass
class OperationResult:
    """Result of checking or executing an operation"""
    success: bool
    operation_id: str
    decision: str  # "approved", "rejected", "pending", "blocked"
    message: str
    check_id: Optional[str] = None
    execution_time: Optional[float] = None
    error: Optional[str] = None
    xai_explanation: Optional[XAIExplanation] = None
    anomalies: List[Anomaly] = field(default_factory=list)

    def to_dict(self) -> dict:
        """Convert to dictionary for JSON response"""
        result = {
            'success': self.success,
            'operation_id': self.operation_id,
            'decision': self.decision,
            'message': self.message,
            'check_id': self.check_id,
            'execution_time': self.execution_time,
            'error': self.error
        }

        if self.xai_explanation:
            result['xai_explanation'] = self.xai_explanation.to_dict()

        if self.anomalies:
            result['anomalies'] = [a.to_dict() for a in self.anomalies]

        return result


@dataclass
class BaselineStats:
    """Statistical baseline for a metric"""
    table: str
    column: str
    mean: float
    std: float
    p50: float  # Median
    p95: float  # 95th percentile
    p99: float  # 99th percentile
    min_value: float
    max_value: float
    count: int
    calculated_at: datetime = field(default_factory=datetime.utcnow)

    def to_dict(self) -> dict:
        """Convert to dictionary"""
        return {
            'table': self.table,
            'column': self.column,
            'mean': round(self.mean, 4),
            'std': round(self.std, 4),
            'p50': round(self.p50, 4),
            'p95': round(self.p95, 4),
            'p99': round(self.p99, 4),
            'min_value': round(self.min_value, 4),
            'max_value': round(self.max_value, 4),
            'count': self.count,
            'calculated_at': self.calculated_at.isoformat()
        }


@dataclass
class PendingOperation:
    """Pending approval operation stored in memory"""
    operation_id: str
    token: str
    operation_metadata: OperationMetadata
    xai_explanation: XAIExplanation
    admin_email: str
    created_at: datetime
    expires_at: datetime
    status: str  # ApprovalStatus value

    def is_expired(self) -> bool:
        """Check if approval request has expired"""
        return datetime.utcnow() > self.expires_at
