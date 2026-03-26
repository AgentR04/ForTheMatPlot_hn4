def compute_loss_pct(input_kg: float, output_kg: float) -> float:
    """Calculate weight loss percentage"""
    if input_kg == 0:
        return 0.0
    return ((input_kg - output_kg) / input_kg) * 100

def check_weight_anomaly(loss_pct: float, event_type: str, input_kg: float, output_kg: float) -> tuple[bool, str | None]:
    """
    Check if weight loss is anomalous for the given event type
    Returns (is_anomaly, reason)
    """
    # Weight cannot increase
    if output_kg > input_kg:
        return (True, f"Weight increased from {input_kg}kg to {output_kg}kg")
    
    # Thresholds by stage
    thresholds = {
        "SEGREGATION_COMPLETE": 15.0,
        "PROCESSING": 20.0,
        "QC": 5.0
    }
    
    threshold = thresholds.get(event_type, 10.0)
    
    if loss_pct > threshold:
        return (True, f"Loss of {loss_pct:.1f}% exceeds {threshold}% threshold for {event_type}")
    
    return (False, None)
