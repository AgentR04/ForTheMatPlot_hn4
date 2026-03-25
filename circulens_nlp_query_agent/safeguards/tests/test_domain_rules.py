"""Unit tests for domain rules engine"""

import os
from circulens_nlp_query_agent.safeguards.domain_rules import DomainRuleEngine
from circulens_nlp_query_agent.safeguards.anomaly_models import AnomalyType


# Skip actual database tests if connection string is not available
DB_CONNECTION = os.getenv('NEON_DB_CONNECTION_STRING')


def test_haversine_distance():
    """Test GPS distance calculation"""
    # Distance from New York to Los Angeles (approximately 3944 km)
    ny_lat, ny_lng = 40.7128, -74.0060
    la_lat, la_lng = 34.0522, -118.2437

    distance = DomainRuleEngine._haversine_distance(ny_lat, ny_lng, la_lat, la_lng)

    # Should be approximately 3944 km
    assert 3900 < distance < 4000


def test_haversine_distance_same_location():
    """Test GPS distance for same location"""
    lat, lng = 40.7128, -74.0060
    distance = DomainRuleEngine._haversine_distance(lat, lng, lat, lng)

    assert distance < 0.1  # Should be essentially 0


def test_gps_coordinate_validation_local():
    """Test GPS coordinate validation without DB"""
    engine = DomainRuleEngine("fake_connection")

    # Test small distance (should be valid)
    is_valid, anomaly = engine.validate_gps_coordinates(
        prev_lat=40.7128,
        prev_lng=-74.0060,
        new_lat=40.7150,  # ~2.5 km away
        new_lng=-74.0070,
        time_delta_minutes=60
    )

    assert is_valid is True
    assert anomaly is None


def test_gps_coordinate_validation_large_jump():
    """Test GPS large jump detection"""
    engine = DomainRuleEngine("fake_connection")

    # Test large jump (should detect anomaly)
    is_valid, anomaly = engine.validate_gps_coordinates(
        prev_lat=40.7128,
        prev_lng=-74.0060,
        new_lat=34.0522,  # Los Angeles (3944 km away)
        new_lng=-118.2437,
        time_delta_minutes=60  # 60 minutes
    )

    assert is_valid is False
    assert anomaly is not None
    assert anomaly.type == AnomalyType.DOMAIN.value
    assert 'Geographic' in anomaly.description


def test_valid_status_transitions():
    """Test valid batch status transitions"""
    engine = DomainRuleEngine("fake_connection")

    # Valid transitions
    valid_transitions = [
        ('pending', 'processing'),
        ('processing', 'completed'),
        ('failed', 'processing'),
        ('pending', 'cancelled'),
    ]

    for current, new in valid_transitions:
        is_valid = new in engine.VALID_STATUS_TRANSITIONS.get(current, [])
        assert is_valid is True


def test_invalid_status_transitions():
    """Test invalid batch status transitions"""
    engine = DomainRuleEngine("fake_connection")

    # Invalid transitions
    invalid_transitions = [
        ('completed', 'processing'),  # Can't go backwards
        ('completed', 'pending'),      # Can't go backwards
        ('archived', 'completed'),     # Archived is final
        ('cancelled', 'processing'),   # Cancelled is final
    ]

    for current, new in invalid_transitions:
        is_valid = new in engine.VALID_STATUS_TRANSITIONS.get(current, [])
        assert is_valid is False


def test_weight_conservation_valid():
    """Test valid weight conservation"""
    engine = DomainRuleEngine("fake_connection")

    # Valid: 100kg input, 10% loss = 90kg output
    is_valid, anomaly = engine.validate_weight_conservation(
        input_weight=100.0,
        output_weight=90.0,
        loss_percentage=10.0
    )

    assert is_valid is True
    assert anomaly is None


def test_weight_conservation_invalid_loss_range():
    """Test invalid loss percentage"""
    engine = DomainRuleEngine("fake_connection")

    # Invalid: loss > 100%
    is_valid, anomaly = engine.validate_weight_conservation(
        input_weight=100.0,
        output_weight=50.0,
        loss_percentage=150.0  # Invalid
    )

    assert is_valid is False
    assert anomaly is not None
    assert 'Loss percentage out of valid range' in anomaly.description


def test_weight_conservation_invalid_balance():
    """Test invalid weight balance"""
    engine = DomainRuleEngine("fake_connection")

    # Invalid: output doesn't match input - loss
    # 100kg input, 10% loss should give 90kg, not 50kg
    is_valid, anomaly = engine.validate_weight_conservation(
        input_weight=100.0,
        output_weight=50.0,  # Should be ~90kg
        loss_percentage=10.0
    )

    assert is_valid is False
    assert anomaly is not None
    assert 'Weight conservation violation' in anomaly.description


def test_enum_validation():
    """Test enum value validation"""
    engine = DomainRuleEngine("fake_connection")

    # Valid material type
    is_valid, anomaly = engine.validate_enum_values(
        table='batches',
        field='material_type',
        value='PET'
    )

    assert is_valid is True
    assert anomaly is None

    # Invalid material type
    is_valid, anomaly = engine.validate_enum_values(
        table='batches',
        field='material_type',
        value='INVALID_TYPE'
    )

    assert is_valid is False
    assert anomaly is not None
    assert 'Invalid enum value' in anomaly.description


def test_valid_event_type():
    """Test valid event type"""
    engine = DomainRuleEngine("fake_connection")

    valid_types = ['SEGREGATION', 'PROCESSING', 'QC', 'DISPATCH']

    for event_type in valid_types:
        is_valid, anomaly = engine.validate_enum_values(
            table='process_events',
            field='event_type',
            value=event_type
        )

        assert is_valid is True
        assert anomaly is None


def test_invalid_event_type():
    """Test invalid event type"""
    engine = DomainRuleEngine("fake_connection")

    is_valid, anomaly = engine.validate_enum_values(
        table='process_events',
        field='event_type',
        value='INVALID_TYPE'
    )

    assert is_valid is False
    assert anomaly is not None


def test_gps_none_previous_location():
    """Test GPS validation with no previous location"""
    engine = DomainRuleEngine("fake_connection")

    # Should be valid if no previous location
    is_valid, anomaly = engine.validate_gps_coordinates(
        prev_lat=None,
        prev_lng=None,
        new_lat=40.7128,
        new_lng=-74.0060
    )

    assert is_valid is True
    assert anomaly is None


if __name__ == '__main__':
    test_haversine_distance()
    test_haversine_distance_same_location()
    test_gps_coordinate_validation_local()
    test_gps_coordinate_validation_large_jump()
    test_valid_status_transitions()
    test_invalid_status_transitions()
    test_weight_conservation_valid()
    test_weight_conservation_invalid_loss_range()
    test_weight_conservation_invalid_balance()
    test_enum_validation()
    test_valid_event_type()
    test_invalid_event_type()
    test_gps_none_previous_location()
    print("✓ All domain rules tests passed")
