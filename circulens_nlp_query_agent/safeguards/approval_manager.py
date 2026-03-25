"""
Approval token and workflow management
Handles JWT tokens, pending operations, and approval state transitions
"""

import jwt
import logging
import secrets
from typing import Dict, Optional, Tuple
from datetime import datetime, timedelta
from .anomaly_models import (
    ApprovalToken,
    ApprovalStatus,
    PendingOperation,
    OperationMetadata,
    XAIExplanation
)

logger = logging.getLogger(__name__)


class ApprovalManager:
    """Manages approval tokens and pending operations"""

    def __init__(self, jwt_secret: str, approval_timeout_hours: int = 24):
        """
        Initialize approval manager

        Args:
            jwt_secret: Secret key for JWT encoding/decoding
            approval_timeout_hours: Hours until approval tokens expire
        """
        if len(jwt_secret) < 32:
            raise ValueError("JWT secret must be at least 32 characters")

        self.jwt_secret = jwt_secret
        self.approval_timeout_hours = approval_timeout_hours

        # In-memory storage of pending operations
        self._pending_operations: Dict[str, PendingOperation] = {}
        self._operation_results: Dict[str, dict] = {}

    def create_token(
        self,
        operation_id: str,
        admin_email: str
    ) -> str:
        """
        Create JWT approval token

        Args:
            operation_id: Operation ID to approve
            admin_email: Admin email for verification

        Returns:
            JWT token string
        """
        now = datetime.utcnow()
        expires_at = now + timedelta(hours=self.approval_timeout_hours)

        payload = {
            'operation_id': operation_id,
            'admin_email': admin_email,
            'issued_at': now.isoformat(),
            'expires_at': expires_at.isoformat(),
            'type': 'anomaly_approval',
            'nonce': secrets.token_hex(16)  # Prevent replay attacks
        }

        try:
            token = jwt.encode(payload, self.jwt_secret, algorithm='HS256')
            logger.info(f"Created approval token for operation {operation_id}")
            return token
        except Exception as e:
            logger.error(f"Error creating token: {str(e)}")
            raise

    def validate_token(self, token: str) -> Tuple[Optional[str], bool]:
        """
        Validate JWT token and return operation_id

        Args:
            token: JWT token to validate

        Returns:
            Tuple of (operation_id, is_valid)
        """
        try:
            payload = jwt.decode(token, self.jwt_secret, algorithms=['HS256'])

            # Check expiration
            expires_at = datetime.fromisoformat(payload['expires_at'])
            if datetime.utcnow() > expires_at:
                logger.warning(f"Token expired: {payload.get('operation_id')}")
                return None, False

            # Verify type
            if payload.get('type') != 'anomaly_approval':
                logger.warning("Invalid token type")
                return None, False

            operation_id = payload.get('operation_id')
            return operation_id, True

        except jwt.ExpiredSignatureError:
            logger.warning("Token has expired")
            return None, False
        except jwt.InvalidTokenError as e:
            logger.warning(f"Invalid token: {str(e)}")
            return None, False
        except Exception as e:
            logger.error(f"Error validating token: {str(e)}")
            return None, False

    def store_pending_operation(
        self,
        operation_id: str,
        token: str,
        operation_metadata: OperationMetadata,
        xai_explanation: XAIExplanation,
        admin_email: str
    ) -> str:
        """
        Store a pending operation awaiting approval

        Args:
            operation_id: Operation ID
            token: Approval token
            operation_metadata: Original operation details
            xai_explanation: XAI explanation of anomalies
            admin_email: Admin email for notification

        Returns:
            Token (for convenience)
        """
        now = datetime.utcnow()
        expires_at = now + timedelta(hours=self.approval_timeout_hours)

        pending_op = PendingOperation(
            operation_id=operation_id,
            token=token,
            operation_metadata=operation_metadata,
            xai_explanation=xai_explanation,
            admin_email=admin_email,
            created_at=now,
            expires_at=expires_at,
            status=ApprovalStatus.PENDING.value
        )

        self._pending_operations[token] = pending_op
        logger.info(f"Stored pending operation: {operation_id} (expires at {expires_at})")
        return token

    def get_pending_operation(self, token: str) -> Optional[PendingOperation]:
        """
        Get pending operation by token

        Args:
            token: Approval token

        Returns:
            PendingOperation or None if not found/expired
        """
        pending_op = self._pending_operations.get(token)

        if not pending_op:
            return None

        if pending_op.is_expired():
            logger.warning(f"Pending operation expired: {pending_op.operation_id}")
            return None

        return pending_op

    def approve_operation(self, token: str) -> Tuple[bool, Optional[PendingOperation]]:
        """
        Mark operation as approved

        Args:
            token: Approval token

        Returns:
            Tuple of (success, pending_operation)
        """
        pending_op = self.get_pending_operation(token)

        if not pending_op:
            logger.error(f"Pending operation not found or expired: {token}")
            return False, None

        pending_op.status = ApprovalStatus.APPROVED.value

        # Store result
        self._operation_results[pending_op.operation_id] = {
            'decision': 'approved',
            'approved_at': datetime.utcnow().isoformat(),
            'admin_email': pending_op.admin_email
        }

        # Remove from pending after storing result
        if token in self._pending_operations:
            del self._pending_operations[token]

        logger.info(f"Operation approved: {pending_op.operation_id}")
        return True, pending_op

    def reject_operation(self, token: str) -> Tuple[bool, Optional[PendingOperation]]:
        """
        Mark operation as rejected

        Args:
            token: Approval token

        Returns:
            Tuple of (success, pending_operation)
        """
        pending_op = self.get_pending_operation(token)

        if not pending_op:
            logger.error(f"Pending operation not found or expired: {token}")
            return False, None

        pending_op.status = ApprovalStatus.REJECTED.value

        # Store result
        self._operation_results[pending_op.operation_id] = {
            'decision': 'rejected',
            'rejected_at': datetime.utcnow().isoformat(),
            'admin_email': pending_op.admin_email
        }

        # Remove from pending after storing result
        if token in self._pending_operations:
            del self._pending_operations[token]

        logger.info(f"Operation rejected: {pending_op.operation_id}")
        return True, pending_op

    def get_operation_status(self, operation_id: str) -> Optional[dict]:
        """
        Get status of operation (pending, approved, or rejected)

        Args:
            operation_id: Operation ID

        Returns:
            Status dict or None if not found
        """
        # Check if in pending
        for token, pending_op in self._pending_operations.items():
            if pending_op.operation_id == operation_id:
                return {
                    'operation_id': operation_id,
                    'status': pending_op.status,
                    'created_at': pending_op.created_at.isoformat(),
                    'expires_at': pending_op.expires_at.isoformat(),
                    'is_expired': pending_op.is_expired()
                }

        # Check if in results
        if operation_id in self._operation_results:
            return {
                'operation_id': operation_id,
                **self._operation_results[operation_id]
            }

        return None

    def get_pending_operations(self, admin_email: Optional[str] = None) -> list:
        """
        Get all pending operations (optionally filtered by admin email)

        Args:
            admin_email: Optional filter for specific admin

        Returns:
            List of pending operations
        """
        pending = []

        for token, pending_op in self._pending_operations.items():
            if pending_op.status == ApprovalStatus.PENDING.value:
                if admin_email is None or pending_op.admin_email == admin_email:
                    pending.append({
                        'operation_id': pending_op.operation_id,
                        'token': token,
                        'table': pending_op.operation_metadata.table,
                        'operation_type': pending_op.operation_metadata.operation_type,
                        'admin_email': pending_op.admin_email,
                        'created_at': pending_op.created_at.isoformat(),
                        'expires_at': pending_op.expires_at.isoformat(),
                        'risk_level': pending_op.xai_explanation.risk_level,
                        'anomaly_count': len(pending_op.xai_explanation.anomalies)
                    })

        return pending

    def cleanup_expired_approvals(self) -> int:
        """
        Remove expired approval tokens and pending operations

        Returns:
            Number of cleaned up tokens
        """
        now = datetime.utcnow()
        expired_tokens = []

        for token, pending_op in self._pending_operations.items():
            if pending_op.is_expired():
                expired_tokens.append(token)

        for token in expired_tokens:
            del self._pending_operations[token]
            logger.info(f"Cleaned up expired token: {token}")

        return len(expired_tokens)

    def get_stats(self) -> dict:
        """Get approval manager statistics"""
        pending_count = sum(
            1 for op in self._pending_operations.values()
            if op.status == ApprovalStatus.PENDING.value
        )

        approved_count = sum(
            1 for op in self._operation_results.values()
            if op.get('decision') == 'approved'
        )

        rejected_count = sum(
            1 for op in self._operation_results.values()
            if op.get('decision') == 'rejected'
        )

        return {
            'pending_operations': pending_count,
            'approved_operations': approved_count,
            'rejected_operations': rejected_count,
            'total_tokens_stored': len(self._pending_operations),
            'total_results_stored': len(self._operation_results)
        }

    def clear_all(self):
        """Clear all pending operations and results (for testing)"""
        self._pending_operations.clear()
        self._operation_results.clear()
        logger.warning("Cleared all pending operations and results")
