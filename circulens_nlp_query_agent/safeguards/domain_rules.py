"""
Domain-specific anomaly rules for ForTheMatPlot
Business logic and constraint validation for database operations
"""

import psycopg2
import logging
import math
from typing import Dict, Optional, Tuple, Any
from .anomaly_models import Anomaly, AnomalyType

logger = logging.getLogger(__name__)


class DomainRuleEngine:
    """Business logic rules for anomaly detection specific to ForTheMatPlot"""

    # Valid batch status transitions
    VALID_STATUS_TRANSITIONS = {
        'pending': ['processing', 'cancelled'],
        'processing': ['completed', 'failed', 'cancelled'],
        'completed': ['archived'],
        'failed': ['processing', 'cancelled'],
        'cancelled': [],
        'archived': []
    }

    # Valid event types
    VALID_EVENT_TYPES = ['SEGREGATION', 'PROCESSING', 'RECYCLING', 'QC', 'DISPATCH']

    # Valid material types
    VALID_MATERIAL_TYPES = ['PET', 'HDPE', 'MIXED', 'EWASTE', 'OIL', 'CARDBOARD']

    # Valid channels
    VALID_CHANNELS = ['WHATSAPP', 'WEBCHAT', 'QR_SCAN', 'VOICE', 'MANUAL']

    # Geographic bounds (in km) - flag if location changes by more than this in short time
    MAX_LOCATION_JUMP_KM = 500

    # Processing constraints
    MAX_LOSS_PERCENTAGE = 100.0
    MIN_LOSS_PERCENTAGE = 0.0
    MAX_PROCESSING_TIME_MINUTES = 10080  # 7 days in minutes

    def __init__(self, db_connection_string: str):
        """Initialize domain rule engine"""
        self.db_connection_string = db_connection_string

    def _get_connection(self):
        """Get database connection"""
        return psycopg2.connect(self.db_connection_string)

    def check_domain_rules(self, operation) -> Optional[Anomaly]:
        """
        Unified domain-rule entrypoint used by anomaly pipeline.

        Returns first detected anomaly or None.
        """
        try:
            operation_type = str(getattr(operation, 'operation_type', '') or '').lower()
            if operation_type == 'select':
                return None

            raw_table = str(getattr(operation, 'table', '') or '').lower()
            data = getattr(operation, 'data', {}) or {}
            if not isinstance(data, dict):
                return None

            # check_anomalies currently passes intent aliases for writes.
            table_aliases = {
                'purchase': 'collection_events',
                'processing': 'process_events',
                'dispatch': 'process_events',
            }
            table = table_aliases.get(raw_table, raw_table)

            # Enum validation: material_type for non-collection tables, channel for collection
            material_type = data.get('material_type')
            if table != 'collection_events' and material_type is not None:
                ok, anomaly = self.validate_enum_values(table, 'material_type', material_type)
                if not ok:
                    return anomaly

            if table == 'collection_events':
                channel = data.get('channel')
                if channel is not None:
                    ok, anomaly = self.validate_enum_values('collection_events', 'channel', channel)
                    if not ok:
                        return anomaly

            if table == 'process_events':
                event_type = data.get('event_type')
                if event_type is not None:
                    ok, anomaly = self.validate_enum_values('process_events', 'event_type', event_type)
                    if not ok:
                        return anomaly

                if event_type == 'DISPATCH':
                    ok, anomaly = self.validate_dispatch_prerequisites(
                        batch_id=data.get('batch_id'),
                        dispatch_weight=data.get('input_weight'),
                    )
                    if not ok:
                        return anomaly

                # Weight conservation check when sufficient values are present.
                input_weight = data.get('input_weight')
                output_weight = data.get('output_weight')
                loss_pct = data.get('loss_pct')

                if input_weight is not None and output_weight is not None:
                    try:
                        in_w = float(input_weight)
                        out_w = float(output_weight)
                        if loss_pct is None:
                            if in_w > 0:
                                loss_pct = (1 - (out_w / in_w)) * 100.0
                            else:
                                loss_pct = 0.0
                        l_pct = float(loss_pct)
                    except (TypeError, ValueError):
                        return None

                    ok, anomaly = self.validate_weight_conservation(in_w, out_w, l_pct)
                    if not ok:
                        return anomaly

            return None

        except Exception as e:
            logger.error(f"Error checking domain rules: {str(e)}")
            return None

    def validate_dispatch_prerequisites(
        self,
        batch_id: Optional[str],
        dispatch_weight: Optional[float] = None,
    ) -> Tuple[bool, Optional[Anomaly]]:
        """
        Validate that dispatch is allowed only after processing and with plausible quantity.

        Rules:
        - A batch must have at least one prior processing-like event before DISPATCH.
        - Dispatch quantity should not exceed available processed quantity (with small tolerance).
        """
        if not batch_id:
            return True, None

        try:
            conn = self._get_connection()
            cursor = conn.cursor()

            cursor.execute(
                """
                SELECT COUNT(*)
                FROM process_events
                WHERE batch_id = %s
                  AND event_type IN ('SEGREGATION', 'PROCESSING', 'RECYCLING', 'QC')
                """,
                (batch_id,),
            )
            processed_event_count = int(cursor.fetchone()[0] or 0)

            if processed_event_count == 0:
                anomaly = Anomaly(
                    type=AnomalyType.DOMAIN.value,
                    table='process_events',
                    description=f'Dispatch attempted before processing for batch {batch_id}',
                    deviation_score=100.0,
                    confidence=100.0,
                    metric_name='dispatch_prerequisite',
                    baseline_value='processing_required',
                    observed_value='dispatch_without_processing',
                    threshold='must_have_prior_processing',
                    explanation='A batch must be processed or segregated before it can be dispatched',
                )
                cursor.close()
                conn.close()
                return False, anomaly

            if dispatch_weight is not None:
                try:
                    requested_dispatch = float(dispatch_weight)
                except (TypeError, ValueError):
                    requested_dispatch = None

                if requested_dispatch is not None:
                    cursor.execute(
                        """
                        SELECT
                            COALESCE(SUM(output_weight), 0.0) AS total_output,
                            COALESCE(SUM(input_weight), 0.0) AS total_input
                        FROM process_events
                        WHERE batch_id = %s
                          AND event_type IN ('SEGREGATION', 'PROCESSING', 'RECYCLING', 'QC')
                        """,
                        (batch_id,),
                    )
                    totals = cursor.fetchone() or (0.0, 0.0)
                    total_output = float(totals[0] or 0.0)
                    total_input = float(totals[1] or 0.0)
                    available_weight = total_output if total_output > 0 else total_input

                    # Allow a 5% tolerance for rounding and delayed upstream updates.
                    if available_weight > 0 and requested_dispatch > (available_weight * 1.05):
                        anomaly = Anomaly(
                            type=AnomalyType.INTEGRITY.value,
                            table='process_events',
                            description=(
                                f'Dispatch weight exceeds available processed quantity for batch {batch_id}'
                            ),
                            deviation_score=min(100.0, (requested_dispatch / available_weight) * 100.0),
                            confidence=95.0,
                            metric_name='dispatch_weight',
                            baseline_value=available_weight,
                            observed_value=requested_dispatch,
                            threshold=available_weight,
                            explanation='Cannot dispatch more material than what is available after processing',
                        )
                        cursor.close()
                        conn.close()
                        return False, anomaly

            cursor.close()
            conn.close()
            return True, None

        except Exception as e:
            logger.error(f"Error validating dispatch prerequisites: {str(e)}")
            return True, None

    def validate_batch_status_transition(
        self,
        batch_id: str,
        new_status: str
    ) -> Tuple[bool, Optional[Anomaly]]:
        """
        Validate batch status transition follows state machine

        Args:
            batch_id: Batch ID
            new_status: New status being set

        Returns:
            Tuple of (is_valid, anomaly_or_none)
        """
        try:
            conn = self._get_connection()
            cursor = conn.cursor()

            # Get current status
            cursor.execute(
                "SELECT status FROM batches WHERE batch_id = %s",
                (batch_id,)
            )
            result = cursor.fetchone()
            cursor.close()
            conn.close()

            if not result:
                return True, None  # Batch doesn't exist yet (INSERT case)

            current_status = result[0]

            # Check if transition is valid
            if new_status not in self.VALID_STATUS_TRANSITIONS.get(current_status, []):
                anomaly = Anomaly(
                    type=AnomalyType.DOMAIN.value,
                    table='batches',
                    description=f'Invalid status transition: {current_status} → {new_status}',
                    deviation_score=100.0,
                    confidence=100.0,
                    metric_name='status_transition',
                    baseline_value=self.VALID_STATUS_TRANSITIONS.get(current_status, []),
                    observed_value=new_status,
                    threshold=new_status,
                    explanation='Batch status transitions must follow the defined state machine'
                )
                return False, anomaly

            return True, None

        except Exception as e:
            logger.error(f"Error validating status transition: {str(e)}")
            return True, None  # Allow on error (graceful degradation)

    def validate_gps_coordinates(
        self,
        prev_lat: Optional[float],
        prev_lng: Optional[float],
        new_lat: float,
        new_lng: float,
        time_delta_minutes: float = 60
    ) -> Tuple[bool, Optional[Anomaly]]:
        """
        Validate GPS coordinates don't jump impossibly far in given time

        Args:
            prev_lat, prev_lng: Previous location
            new_lat, new_lng: New location
            time_delta_minutes: Time elapsed between measurements

        Returns:
            Tuple of (is_valid, anomaly_or_none)
        """
        try:
            # Skip if no previous location
            if prev_lat is None or prev_lng is None:
                return True, None

            # Calculate distance using Haversine formula
            distance_km = self._haversine_distance(
                prev_lat, prev_lng, new_lat, new_lng
            )

            # Calculate max possible speed (assume vehicle or person)
            # Generous allowance: 1000 km/hour (faster than any vehicle)
            max_distance_km = (time_delta_minutes / 60) * 1000

            if distance_km > max(self.MAX_LOCATION_JUMP_KM, max_distance_km):
                deviation = min(100, distance_km / self.MAX_LOCATION_JUMP_KM * 100)
                anomaly = Anomaly(
                    type=AnomalyType.DOMAIN.value,
                    table='collection_events',
                    description=f'Geographic jump detected: {distance_km:.1f} km in {time_delta_minutes:.0f} min',
                    deviation_score=deviation,
                    confidence=95.0,
                    metric_name='gps_distance',
                    baseline_value=prev_lat,
                    observed_value=new_lat,
                    threshold=self.MAX_LOCATION_JUMP_KM,
                    explanation=f'Location changed by {distance_km:.1f} km, exceeding reasonable travel distance'
                )
                return False, anomaly

            return True, None

        except Exception as e:
            logger.error(f"Error validating GPS coordinates: {str(e)}")
            return True, None

    def validate_batch_lineage(
        self,
        parent_batch_id: str,
        child_batch_id: str
    ) -> Tuple[bool, Optional[Anomaly]]:
        """
        Validate batch lineage (prevent orphaned batches and circular references)

        Args:
            parent_batch_id: Parent batch ID
            child_batch_id: Child batch ID

        Returns:
            Tuple of (is_valid, anomaly_or_none)
        """
        try:
            conn = self._get_connection()
            cursor = conn.cursor()

            # Check if parent exists
            cursor.execute(
                "SELECT batch_id FROM batches WHERE batch_id = %s",
                (parent_batch_id,)
            )
            if not cursor.fetchone():
                anomaly = Anomaly(
                    type=AnomalyType.INTEGRITY.value,
                    table='batch_lineage',
                    description=f'Parent batch does not exist: {parent_batch_id}',
                    deviation_score=100.0,
                    confidence=100.0,
                    metric_name='foreign_key_parent',
                    baseline_value='exists',
                    observed_value='missing',
                    threshold='must_exist',
                    explanation='Foreign key constraint: parent batch must exist'
                )
                cursor.close()
                conn.close()
                return False, anomaly

            # Check for circular references (simple check: child should not be parent's ancestor)
            cursor.execute(
                """
                WITH RECURSIVE lineage AS (
                    SELECT parent_batch_id, child_batch_id, 1 as depth
                    FROM batch_lineage
                    WHERE parent_batch_id = %s
                    UNION ALL
                    SELECT bl.parent_batch_id, bl.child_batch_id, l.depth + 1
                    FROM batch_lineage bl
                    JOIN lineage l ON bl.parent_batch_id = l.child_batch_id
                    WHERE l.depth < 10
                )
                SELECT COUNT(*) FROM lineage WHERE child_batch_id = %s
                """,
                (child_batch_id, parent_batch_id)
            )

            if cursor.fetchone()[0] > 0:
                anomaly = Anomaly(
                    type=AnomalyType.DOMAIN.value,
                    table='batch_lineage',
                    description=f'Circular reference detected: {parent_batch_id} → {child_batch_id}',
                    deviation_score=100.0,
                    confidence=100.0,
                    metric_name='circular_reference',
                    baseline_value='no_circles',
                    observed_value='circle_found',
                    threshold='no_circles',
                    explanation='Batch lineage must be acyclic (no circular references)'
                )
                cursor.close()
                conn.close()
                return False, anomaly

            cursor.close()
            conn.close()
            return True, None

        except Exception as e:
            logger.error(f"Error validating batch lineage: {str(e)}")
            return True, None

    def validate_weight_conservation(
        self,
        input_weight: float,
        output_weight: float,
        loss_percentage: float
    ) -> Tuple[bool, Optional[Anomaly]]:
        """
        Validate weight conservation law in processing

        Args:
            input_weight: Input weight (kg)
            output_weight: Output weight (kg)
            loss_percentage: Expected loss percentage

        Returns:
            Tuple of (is_valid, anomaly_or_none)
        """
        try:
            # Validate loss percentage is in valid range
            if loss_percentage < self.MIN_LOSS_PERCENTAGE or loss_percentage > self.MAX_LOSS_PERCENTAGE:
                anomaly = Anomaly(
                    type=AnomalyType.INTEGRITY.value,
                    table='process_events',
                    description=f'Loss percentage out of valid range: {loss_percentage}%',
                    deviation_score=100.0,
                    confidence=100.0,
                    metric_name='loss_percentage',
                    baseline_value=self.MIN_LOSS_PERCENTAGE,
                    observed_value=loss_percentage,
                    threshold=self.MAX_LOSS_PERCENTAGE,
                    explanation=f'Loss percentage must be between {self.MIN_LOSS_PERCENTAGE} and {self.MAX_LOSS_PERCENTAGE}'
                )
                return False, anomaly

            # Validate weight conservation: output = input * (1 - loss/100)
            expected_output = input_weight * (1 - loss_percentage / 100)
            tolerance = input_weight * 0.05  # 5% tolerance for rounding/measurement error

            if abs(output_weight - expected_output) > tolerance:
                deviation = min(
                    100,
                    abs(output_weight - expected_output) / tolerance * 100
                )
                anomaly = Anomaly(
                    type=AnomalyType.INTEGRITY.value,
                    table='process_events',
                    description=f'Weight conservation violation: input={input_weight}, output={output_weight}, loss={loss_percentage}%',
                    deviation_score=deviation,
                    confidence=90.0,
                    metric_name='weight_balance',
                    baseline_value=expected_output,
                    observed_value=output_weight,
                    threshold=tolerance,
                    explanation='Output weight does not match input weight minus loss percentage'
                )
                return False, anomaly

            return True, None

        except Exception as e:
            logger.error(f"Error validating weight conservation: {str(e)}")
            return True, None

    def validate_enum_values(
        self,
        table: str,
        field: str,
        value: Any
    ) -> Tuple[bool, Optional[Anomaly]]:
        """
        Validate enum field values

        Args:
            table: Table name
            field: Field name
            value: Value to validate

        Returns:
            Tuple of (is_valid, anomaly_or_none)
        """
        enum_mappings = {
            'batches': {'material_type': self.VALID_MATERIAL_TYPES},
            'process_events': {'event_type': self.VALID_EVENT_TYPES},
            'collection_events': {'channel': self.VALID_CHANNELS},
        }

        valid_values = enum_mappings.get(table, {}).get(field)

        if valid_values and value not in valid_values:
            anomaly = Anomaly(
                type=AnomalyType.INTEGRITY.value,
                table=table,
                description=f'Invalid enum value for {field}: {value}',
                deviation_score=100.0,
                confidence=100.0,
                metric_name=f'{field}_enum',
                baseline_value=valid_values,
                observed_value=value,
                threshold=valid_values,
                explanation=f'{field} must be one of: {", ".join(str(v) for v in valid_values)}'
            )
            return False, anomaly

        return True, None

    def check_foreign_key_exists(
        self,
        reference_table: str,
        reference_column: str,
        reference_value: str
    ) -> Tuple[bool, Optional[Anomaly]]:
        """
        Check if referenced foreign key exists

        Args:
            reference_table: Table being referenced
            reference_column: Column being referenced
            reference_value: Value to look for

        Returns:
            Tuple of (exists, anomaly_or_none)
        """
        # Only allow known FK relationships
        known_fks = {
            'batches': ['batch_id'],
        }

        if reference_table not in known_fks:
            logger.warning(f"Unknown reference table: {reference_table}")
            return True, None  # Unknown table, allow on error

        if reference_column not in known_fks[reference_table]:
            logger.warning(f"Unknown reference column: {reference_table}.{reference_column}")
            return True, None

        try:
            conn = self._get_connection()
            try:
                cursor = conn.cursor()
                try:
                    query = f"SELECT COUNT(*) FROM {reference_table} WHERE {reference_column} = %s"
                    cursor.execute(query, (reference_value,))
                    exists = cursor.fetchone()[0] > 0

                    if not exists:
                        anomaly = Anomaly(
                            type=AnomalyType.INTEGRITY.value,
                            table=reference_table,
                            description=f'Foreign key not found: {reference_table}.{reference_column} = {reference_value}',
                            deviation_score=100.0,
                            confidence=100.0,
                            metric_name='foreign_key_constraint',
                            baseline_value='exists',
                            observed_value='missing',
                            threshold='must_exist',
                            explanation=f'Referenced {reference_table} record does not exist'
                        )
                        return False, anomaly

                    return True, None

                finally:
                    cursor.close()
            finally:
                conn.close()

        except Exception as e:
            logger.error(f"Error checking foreign key: {str(e)}")
            return True, None  # Allow on error

    @staticmethod
    def _haversine_distance(
        lat1: float,
        lon1: float,
        lat2: float,
        lon2: float
    ) -> float:
        """
        Calculate distance between two GPS coordinates using Haversine formula

        Args:
            lat1, lon1: First coordinate
            lat2, lon2: Second coordinate

        Returns:
            Distance in kilometers
        """
        R = 6371  # Earth's radius in kilometers

        lat1_rad = math.radians(lat1)
        lon1_rad = math.radians(lon1)
        lat2_rad = math.radians(lat2)
        lon2_rad = math.radians(lon2)

        dlat = lat2_rad - lat1_rad
        dlon = lon2_rad - lon1_rad

        a = math.sin(dlat/2)**2 + math.cos(lat1_rad) * math.cos(lat2_rad) * math.sin(dlon/2)**2
        c = 2 * math.asin(math.sqrt(a))

        return R * c
