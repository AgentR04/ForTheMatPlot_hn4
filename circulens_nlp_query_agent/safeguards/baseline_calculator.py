"""
Statistical baseline calculation and management
Computes 30-day rolling baselines for anomaly detection
"""

import psycopg2
import logging
from typing import Dict, Optional, List, Tuple
from datetime import datetime, timedelta
import re
from .anomaly_models import BaselineStats, Anomaly, AnomalyType

logger = logging.getLogger(__name__)


class BaselineCalculator:
    """Calculate and manage statistical baselines for anomaly detection"""

    def __init__(self, db_connection_string: str):
        """Initialize baseline calculator with database connection"""
        self.db_connection_string = db_connection_string
        self._cache: Dict[str, BaselineStats] = {}
        self._cache_age: Dict[str, datetime] = {}

    def _get_connection(self):
        """Get database connection"""
        return psycopg2.connect(self.db_connection_string)

    def _cache_key(self, table: str, column: str, days: int = 30) -> str:
        """Generate cache key"""
        return f"{table}:{column}:{days}d"

    # Allowlist of permitted tables and columns to prevent SQL injection
    PERMITTED_TABLES = {
        'batches', 'process_events', 'collection_events',
        'ml_predictions', 'batch_lineage', 'qr_registry', 'batch_events', 'qr_transitions'
    }

    PERMITTED_COLUMNS = {
        'intake_weight', 'trust_score', 'carbon_saved_kg',
        'input_weight', 'output_weight', 'loss_pct', 'processing_time_min', 'confidence_score',
        'predicted_value', 'actual_value',
        'split_weight_kg',
        'processing_time_min'
    }

    def get_baseline(
        self,
        table: str,
        column: str,
        days: int = 30,
        use_cache: bool = True,
        cache_ttl_minutes: int = 60
    ) -> Optional[BaselineStats]:
        """
        Get statistical baseline for a column

        Args:
            table: Table name
            column: Column name
            days: Number of days for rolling window
            use_cache: Use cached result if available
            cache_ttl_minutes: Cache time-to-live in minutes

        Returns:
            BaselineStats or None if column doesn't exist
        """
        # Validate inputs against allowlists
        if table not in self.PERMITTED_TABLES or column not in self.PERMITTED_COLUMNS:
            logger.warning(f"Invalid table or column: {table}.{column}")
            return None

        # Validate days is reasonable
        days = max(1, min(int(days), 365))  # 1-365 days

        cache_key = self._cache_key(table, column, days)

        # Check cache
        if use_cache and cache_key in self._cache:
            age = datetime.utcnow() - self._cache_age[cache_key]
            if age.total_seconds() < cache_ttl_minutes * 60:
                logger.debug(f"Using cached baseline for {table}.{column}")
                return self._cache[cache_key]

        try:
            baseline = self.calculate_metric_baseline(table, column, days)
            if baseline:
                self._cache[cache_key] = baseline
                self._cache_age[cache_key] = datetime.utcnow()
            return baseline
        except Exception as e:
            logger.error(f"Error calculating baseline for {table}.{column}: {str(e)}")
            return None

    def calculate_metric_baseline(
        self,
        table: str,
        column: str,
        days: int = 30
    ) -> Optional[BaselineStats]:
        """
        Calculate statistical baseline for a numeric column

        Args:
            table: Table name
            column: Column name
            days: Number of days for rolling window

        Returns:
            BaselineStats with mean, std, percentiles, or None if query fails
        """
        try:
            conn = self._get_connection()
            cursor = conn.cursor()

            # Build query for numeric column statistics
            query = f"""
            SELECT
                COUNT({column}) as count,
                AVG({column})::FLOAT as mean,
                STDDEV_POP({column})::FLOAT as std,
                MIN({column})::FLOAT as min_val,
                MAX({column})::FLOAT as max_val,
                PERCENTILE_CONT(0.50) WITHIN GROUP (ORDER BY {column})::FLOAT as p50,
                PERCENTILE_CONT(0.95) WITHIN GROUP (ORDER BY {column})::FLOAT as p95,
                PERCENTILE_CONT(0.99) WITHIN GROUP (ORDER BY {column})::FLOAT as p99
            FROM {table}
            WHERE created_at > NOW() - INTERVAL '{days} days'
            AND {column} IS NOT NULL
            """

            cursor.execute(query)
            result = cursor.fetchone()
            cursor.close()
            conn.close()

            if not result or result[0] == 0:
                logger.warning(f"No data found for baseline calculation: {table}.{column}")
                return None

            count, mean, std, min_val, max_val, p50, p95, p99 = result

            # Handle case where stddev is None (only 1 or 2 values)
            if std is None:
                std = 0.0

            baseline = BaselineStats(
                table=table,
                column=column,
                mean=float(mean or 0),
                std=float(std or 0),
                p50=float(p50 or mean or 0),
                p95=float(p95 or mean or 0),
                p99=float(p99 or mean or 0),
                min_value=float(min_val or 0),
                max_value=float(max_val or 0),
                count=int(count)
            )

            logger.debug(f"Calculated baseline for {table}.{column}: {baseline.to_dict()}")
            return baseline

        except Exception as e:
            logger.error(f"Error in calculate_metric_baseline: {str(e)}")
            return None

    def get_recent_values(
        self,
        table: str,
        column: str,
        limit: int = 100,
        hours: int = 24
    ) -> List[float]:
        """
        Get recent values for a column (for trend analysis)

        Args:
            table: Table name
            column: Column name
            limit: Maximum number of values to retrieve
            hours: Number of hours to look back

        Returns:
            List of recent numeric values
        """
        # Validate inputs against allowlists
        if table not in self.PERMITTED_TABLES or column not in self.PERMITTED_COLUMNS:
            logger.warning(f"Invalid table or column: {table}.{column}")
            return []

        # Validate numeric parameters
        limit = max(1, min(int(limit), 10000))  # 1-10000
        hours = max(1, min(int(hours), 8760))   # 1-365 days

        try:
            conn = self._get_connection()
            cursor = conn.cursor()

            query = f"""
            SELECT {column}
            FROM {table}
            WHERE created_at > NOW() - INTERVAL '{hours} hours'
            AND {column} IS NOT NULL
            ORDER BY created_at DESC
            LIMIT {limit}
            """

            cursor.execute(query)
            values = [row[0] for row in cursor.fetchall()]
            cursor.close()
            conn.close()

            return [float(v) for v in values if v is not None]

        except Exception as e:
            logger.error(f"Error getting recent values for {table}.{column}: {str(e)}")
            return []

    def calculate_zscore(
        self,
        value: float,
        baseline: BaselineStats
    ) -> float:
        """
        Calculate Z-score for a value

        Z = (value - mean) / std

        Args:
            value: The value to calculate Z-score for
            baseline: The baseline statistics

        Returns:
            Z-score (number of standard deviations from mean)
        """
        if baseline.std == 0:
            return 0.0

        zscore = (value - baseline.mean) / baseline.std
        return float(zscore)

    def get_percentile_rank(
        self,
        value: float,
        baseline: BaselineStats
    ) -> float:
        """
        Estimate percentile rank of value (0-100)

        Args:
            value: The value to rank
            baseline: The baseline statistics

        Returns:
            Estimated percentile (0-100)
        """
        if value < baseline.p50:
            # Below median: scale from 0-50
            if baseline.min_value == baseline.p50:
                return 25.0
            percent = 50.0 * (value - baseline.min_value) / (baseline.p50 - baseline.min_value)
            return max(0, min(50, percent))
        elif value < baseline.p95:
            # Between median and 95th: scale from 50-95
            if baseline.p95 == baseline.p50:
                return 72.5
            percent = 50 + 45.0 * (value - baseline.p50) / (baseline.p95 - baseline.p50)
            return max(50, min(95, percent))
        elif value < baseline.p99:
            # Between 95th and 99th: scale from 95-99
            if baseline.p99 == baseline.p95:
                return 97.0
            percent = 95 + 4.0 * (value - baseline.p95) / (baseline.p99 - baseline.p95)
            return max(95, min(99, percent))
        else:
            # Above 99th: 99-100
            return min(100, 99 + (value - baseline.p99) / max(1, baseline.p99) * 1.0)

    def detect_outlier(
        self,
        value: float,
        baseline: BaselineStats,
        zscore_threshold: float = 3.0,
        percentile_threshold: int = 95
    ) -> Tuple[bool, str, float]:
        """
        Detect if value is an outlier using Z-score or percentile

        Args:
            value: Value to check
            baseline: Baseline statistics
            zscore_threshold: Z-score threshold (e.g., 3.0 = 3σ)
            percentile_threshold: Percentile threshold (e.g., 95)

        Returns:
            Tuple of (is_outlier, reason, deviation_score)
        """
        zscore = self.calculate_zscore(value, baseline)
        percentile = self.get_percentile_rank(value, baseline)

        # Check Z-score threshold
        if abs(zscore) >= zscore_threshold:
            deviation = min(100, abs(zscore) / zscore_threshold * 100)
            reason = f"Z-score {zscore:.2f} exceeds threshold ±{zscore_threshold}"
            return True, reason, deviation

        # Check percentile threshold
        if percentile >= percentile_threshold or percentile <= (100 - percentile_threshold):
            deviation = max(percentile - percentile_threshold, (100 - percentile_threshold) - percentile)
            deviation = min(100, deviation / (100 - percentile_threshold) * 100)
            reason = f"Percentile {percentile:.1f} exceeds {percentile_threshold}th percentile"
            return True, reason, deviation

        return False, "Within normal range", 0.0

    def check_query_baseline(self, table: str, operation_metadata) -> Optional[Anomaly]:
        """
        Detect baseline anomaly for QUERY operations.

        Returns first anomaly or None.
        """
        try:
            if not table:
                return None

            raw_table = str(table).strip().lower()
            raw_table = re.split(r"[^a-z0-9_]+", raw_table)[0]
            table_aliases = {
                'purchase': 'collection_events',
                'processing': 'process_events',
                'dispatch': 'process_events',
            }
            norm_table = table_aliases.get(raw_table, raw_table)

            metric_by_table = {
                'process_events': 'loss_pct',
                'collection_events': 'intake_weight',
                'batches': 'trust_score',
                'ml_predictions': 'confidence_score',
            }
            metric = metric_by_table.get(norm_table)
            if not metric:
                return None

            baseline = self.get_baseline(norm_table, metric, days=30, use_cache=True)
            if not baseline:
                return None

            recent_values = self.get_recent_values(norm_table, metric, limit=1, hours=24)
            if not recent_values:
                return None

            observed = float(recent_values[0])
            is_outlier, reason, deviation = self.detect_outlier(
                observed,
                baseline,
                zscore_threshold=3.0,
                percentile_threshold=95,
            )
            if not is_outlier:
                return None

            z_score = self.calculate_zscore(observed, baseline)
            confidence = min(99.0, 70.0 + (deviation * 0.25))
            return Anomaly(
                type=AnomalyType.STATISTICAL.value,
                table=norm_table,
                description=f"Baseline anomaly detected for {metric} on {norm_table}",
                deviation_score=float(deviation),
                confidence=float(confidence),
                metric_name=metric,
                baseline_value=float(baseline.mean),
                observed_value=observed,
                threshold=float(baseline.p95),
                z_score=float(z_score),
                explanation=reason,
            )
        except Exception as e:
            logger.error(f"Error checking query baseline: {str(e)}")
            return None

    def clear_cache(self):
        """Clear cached baselines"""
        self._cache.clear()
        self._cache_age.clear()
        logger.info("Cleared baseline cache")

    def get_cache_stats(self) -> Dict[str, int]:
        """Get cache statistics"""
        return {
            'cached_metrics': len(self._cache),
            'cache_size_bytes': sum(
                len(str(baseline.to_dict())) for baseline in self._cache.values()
            )
        }
