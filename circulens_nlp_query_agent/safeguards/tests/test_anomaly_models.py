"""Unit tests for anomaly detection models"""

from datetime import datetime, timedelta
from circulens_nlp_query_agent.safeguards.anomaly_models import (
    Anomaly,
    AnomalyType,
    XAIExplanation,
    RiskLevel,
    OperationMetadata,
    OperationType,
    ApprovalToken,
    BaselineStats,
    PendingOperation,
    OperationResult
)


def test_anomaly_creation():
    """Test creating an anomaly"""
    anomaly = Anomaly(
        type=AnomalyType.STATISTICAL.value,
        table='process_events',
        description='Loss percentage unusually high',
        deviation_score=92.0,
        confidence=87.0,
        metric_name='loss_pct',
        baseline_value=8.5,
        observed_value=28.3,
        threshold=25.0,
        z_score=4.2,
        explanation='Loss_pct is 4.2σ above baseline'
    )

    assert anomaly.type == 'statistical'
    assert anomaly.deviation_score == 92.0
    assert anomaly.to_dict()['metric_name'] == 'loss_pct'


def test_xai_explanation_creation():
    """Test creating XAI explanation"""
    anomalies = [
        Anomaly(
            type=AnomalyType.STATISTICAL.value,
            table='process_events',
            description='High loss',
            deviation_score=90.0,
            confidence=85.0,
            metric_name='loss_pct',
            baseline_value=8.5,
            observed_value=28.3,
            threshold=25.0
        )
    ]

    explanation = XAIExplanation(
        operation_id='op_123',
        risk_level=RiskLevel.HIGH.value,
        anomalies=anomalies,
        top_factors=[{'factor': 'loss_pct', 'contribution': '100%', 'explanation': 'High'}],
        historical_context='First time in 90 days',
        recommendation='APPROVE_AFTER_REVIEW',
        summary='Detected 1 anomaly'
    )

    assert explanation.operation_id == 'op_123'
    assert explanation.risk_level == 'high'
    assert len(explanation.anomalies) == 1
    assert explanation.to_dict()['risk_level'] == 'high'


def test_operation_metadata_creation():
    """Test creating operation metadata"""
    operation = OperationMetadata(
        operation_id='op_456',
        operation_type=OperationType.UPDATE.value,
        table='batches',
        data={'batch_id': 'b1', 'status': 'processing'},
        user_id='user123',
        timestamp=datetime.utcnow(),
        source_service='whatsapp_service'
    )

    assert operation.operation_id == 'op_456'
    assert operation.operation_type == 'update'
    assert operation.table == 'batches'
    assert operation.affected_columns == ['batch_id', 'status']


def test_approval_token_creation():
    """Test creating approval token"""
    now = datetime.utcnow()
    expires = now + timedelta(hours=24)

    token = ApprovalToken(
        token='token_abc123',
        operation_id='op_789',
        admin_email='admin@test.com',
        created_at=now,
        expires_at=expires,
        status='pending'
    )

    assert token.is_valid() is True

    # Test expired token
    expired_token = ApprovalToken(
        token='token_expired',
        operation_id='op_000',
        admin_email='admin@test.com',
        created_at=now - timedelta(days=2),
        expires_at=now - timedelta(days=1),
        status='pending'
    )

    assert expired_token.is_valid() is False


def test_operation_result_creation():
    """Test creating operation result"""
    result = OperationResult(
        success=True,
        operation_id='op_result',
        decision='approved',
        message='Operation approved',
        check_id='check_123'
    )

    assert result.success is True
    assert result.decision == 'approved'
    assert result.to_dict()['operation_id'] == 'op_result'


def test_baseline_stats_creation():
    """Test creating baseline stats"""
    baseline = BaselineStats(
        table='process_events',
        column='loss_pct',
        mean=8.5,
        std=2.3,
        p50=7.5,
        p95=12.3,
        p99=15.0,
        min_value=0.0,
        max_value=25.0,
        count=1000
    )

    assert baseline.table == 'process_events'
    assert baseline.mean == 8.5
    stats_dict = baseline.to_dict()
    assert stats_dict['std'] == 2.3
    assert stats_dict['count'] == 1000


def test_pending_operation_expiration():
    """Test pending operation expiration check"""
    now = datetime.utcnow()

    # Valid pending operation
    valid_op = PendingOperation(
        operation_id='op_valid',
        token='token_valid',
        operation_metadata=OperationMetadata(
            operation_id='op_valid',
            operation_type='update',
            table='batches',
            data={},
            user_id='user',
            timestamp=now,
            source_service='test'
        ),
        xai_explanation=None,
        admin_email='admin@test.com',
        created_at=now,
        expires_at=now + timedelta(hours=24),
        status='pending'
    )

    assert valid_op.is_expired() is False

    # Expired pending operation
    expired_op = PendingOperation(
        operation_id='op_expired',
        token='token_expired',
        operation_metadata=OperationMetadata(
            operation_id='op_expired',
            operation_type='update',
            table='batches',
            data={},
            user_id='user',
            timestamp=now,
            source_service='test'
        ),
        xai_explanation=None,
        admin_email='admin@test.com',
        created_at=now - timedelta(days=2),
        expires_at=now - timedelta(days=1),
        status='pending'
    )

    assert expired_op.is_expired() is True


if __name__ == '__main__':
    test_anomaly_creation()
    test_xai_explanation_creation()
    test_operation_metadata_creation()
    test_approval_token_creation()
    test_operation_result_creation()
    test_baseline_stats_creation()
    test_pending_operation_expiration()
    print("✓ All model tests passed")
