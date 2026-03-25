"""Unit tests for approval manager"""

import time
from datetime import datetime, timedelta
from circulens_nlp_query_agent.safeguards.approval_manager import ApprovalManager
from circulens_nlp_query_agent.safeguards.anomaly_models import (
    OperationMetadata,
    XAIExplanation,
    Anomaly,
    RiskLevel,
    AnomalyType,
    ApprovalStatus
)


def test_approval_token_creation_and_validation():
    """Test creating and validating approval tokens"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret)

    # Create token
    token = manager.create_token('op_123', 'admin@test.com')
    assert isinstance(token, str)
    assert len(token) > 0

    # Validate token
    op_id, is_valid = manager.validate_token(token)
    assert is_valid is True
    assert op_id == 'op_123'


def test_approval_token_expiration():
    """Test token expiration"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret, approval_timeout_hours=0)

    # Create token that expires immediately
    token = manager.create_token('op_456', 'admin@test.com')

    # Wait for expiration
    time.sleep(1)

    # Validate token (should be expired)
    op_id, is_valid = manager.validate_token(token)
    assert is_valid is False
    assert op_id is None


def test_invalid_token_validation():
    """Test validating invalid tokens"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret)

    # Invalid token
    op_id, is_valid = manager.validate_token("invalid_token_xyz")
    assert is_valid is False
    assert op_id is None


def test_store_and_retrieve_pending_operation():
    """Test storing and retrieving pending operations"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret)

    # Create token
    token = manager.create_token('op_789', 'admin@test.com')

    # Create operation metadata
    operation = OperationMetadata(
        operation_id='op_789',
        operation_type='update',
        table='batches',
        data={'batch_id': 'b1', 'status': 'processing'},
        user_id='user123',
        timestamp=datetime.utcnow(),
        source_service='test'
    )

    # Create XAI explanation
    explanation = XAIExplanation(
        operation_id='op_789',
        risk_level=RiskLevel.MEDIUM.value,
        anomalies=[],
        summary='Test anomaly'
    )

    # Store pending operation
    stored_token = manager.store_pending_operation(
        operation_id='op_789',
        token=token,
        operation_metadata=operation,
        xai_explanation=explanation,
        admin_email='admin@test.com'
    )

    assert stored_token == token

    # Retrieve pending operation
    pending = manager.get_pending_operation(token)
    assert pending is not None
    assert pending.operation_id == 'op_789'
    assert pending.admin_email == 'admin@test.com'


def test_approve_operation():
    """Test approving an operation"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret)

    # Create and store operation
    token = manager.create_token('op_approve', 'admin@test.com')

    operation = OperationMetadata(
        operation_id='op_approve',
        operation_type='insert',
        table='batches',
        data={'batch_id': 'b2'},
        user_id='user456',
        timestamp=datetime.utcnow(),
        source_service='test'
    )

    explanation = XAIExplanation(
        operation_id='op_approve',
        risk_level=RiskLevel.HIGH.value,
        anomalies=[]
    )

    manager.store_pending_operation(
        operation_id='op_approve',
        token=token,
        operation_metadata=operation,
        xai_explanation=explanation,
        admin_email='admin@test.com'
    )

    # Approve operation
    success, pending_op = manager.approve_operation(token)

    assert success is True
    assert pending_op.operation_id == 'op_approve'
    assert pending_op.status == ApprovalStatus.APPROVED.value

    # Check status
    status = manager.get_operation_status('op_approve')
    assert status is not None
    assert status['decision'] == 'approved'


def test_reject_operation():
    """Test rejecting an operation"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret)

    # Create and store operation
    token = manager.create_token('op_reject', 'admin@test.com')

    operation = OperationMetadata(
        operation_id='op_reject',
        operation_type='delete',
        table='batches',
        data={'batch_id': 'b3'},
        user_id='user789',
        timestamp=datetime.utcnow(),
        source_service='test'
    )

    explanation = XAIExplanation(
        operation_id='op_reject',
        risk_level=RiskLevel.CRITICAL.value,
        anomalies=[]
    )

    manager.store_pending_operation(
        operation_id='op_reject',
        token=token,
        operation_metadata=operation,
        xai_explanation=explanation,
        admin_email='admin@test.com'
    )

    # Reject operation
    success, pending_op = manager.reject_operation(token)

    assert success is True
    assert pending_op.operation_id == 'op_reject'
    assert pending_op.status == ApprovalStatus.REJECTED.value

    # Check status
    status = manager.get_operation_status('op_reject')
    assert status is not None
    assert status['decision'] == 'rejected'


def test_get_pending_operations():
    """Test listing pending operations"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret)

    # Create multiple operations
    for i in range(3):
        token = manager.create_token(f'op_{i}', 'admin@test.com')
        operation = OperationMetadata(
            operation_id=f'op_{i}',
            operation_type='update',
            table='batches',
            data={},
            user_id='user',
            timestamp=datetime.utcnow(),
            source_service='test'
        )
        explanation = XAIExplanation(
            operation_id=f'op_{i}',
            risk_level=RiskLevel.MEDIUM.value,
            anomalies=[]
        )
        manager.store_pending_operation(
            operation_id=f'op_{i}',
            token=token,
            operation_metadata=operation,
            xai_explanation=explanation,
            admin_email='admin@test.com'
        )

    # Get pending operations
    pending = manager.get_pending_operations()
    assert len(pending) == 3

    # Get pending for specific admin
    pending_admin = manager.get_pending_operations(admin_email='admin@test.com')
    assert len(pending_admin) == 3


def test_cleanup_expired_approvals():
    """Test cleaning up expired approvals"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret, approval_timeout_hours=0)

    # Create token that expires immediately
    token = manager.create_token('op_cleanup', 'admin@test.com')

    operation = OperationMetadata(
        operation_id='op_cleanup',
        operation_type='update',
        table='batches',
        data={},
        user_id='user',
        timestamp=datetime.utcnow(),
        source_service='test'
    )

    explanation = XAIExplanation(
        operation_id='op_cleanup',
        risk_level=RiskLevel.LOW.value,
        anomalies=[]
    )

    manager.store_pending_operation(
        operation_id='op_cleanup',
        token=token,
        operation_metadata=operation,
        xai_explanation=explanation,
        admin_email='admin@test.com'
    )

    # Wait for expiration
    time.sleep(1)

    # Cleanup
    cleaned = manager.cleanup_expired_approvals()
    assert cleaned > 0

    # Verify operation is gone
    pending = manager.get_pending_operations()
    assert len(pending) == 0


def test_manager_stats():
    """Test manager statistics"""
    jwt_secret = "test-secret-key-at-least-32-chars-long-for-jwt"
    manager = ApprovalManager(jwt_secret)

    # Initial stats
    stats = manager.get_stats()
    assert stats['pending_operations'] == 0
    assert stats['approved_operations'] == 0
    assert stats['rejected_operations'] == 0

    # Create and approve operation
    token = manager.create_token('op_stat1', 'admin@test.com')
    operation = OperationMetadata(
        operation_id='op_stat1',
        operation_type='update',
        table='batches',
        data={},
        user_id='user',
        timestamp=datetime.utcnow(),
        source_service='test'
    )
    explanation = XAIExplanation(
        operation_id='op_stat1',
        risk_level=RiskLevel.LOW.value,
        anomalies=[]
    )
    manager.store_pending_operation(
        operation_id='op_stat1',
        token=token,
        operation_metadata=operation,
        xai_explanation=explanation,
        admin_email='admin@test.com'
    )

    # Approve
    manager.approve_operation(token)

    # Check stats
    stats = manager.get_stats()
    assert stats['approved_operations'] == 1


if __name__ == '__main__':
    test_approval_token_creation_and_validation()
    test_approval_token_expiration()
    test_invalid_token_validation()
    test_store_and_retrieve_pending_operation()
    test_approve_operation()
    test_reject_operation()
    test_get_pending_operations()
    test_cleanup_expired_approvals()
    test_manager_stats()
    print("✓ All approval manager tests passed")
