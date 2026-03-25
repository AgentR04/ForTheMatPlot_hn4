EMISSION_FACTORS = {
    "PET": 1.8,
    "HDPE": 1.65,
    "MIXED": 1.2,
    "EWASTE": 4.5,
    "OIL": 0.7,
    "CARDBOARD": 0.85,
}


def compute_carbon_saved(material_type: str | None, output_weight: float) -> float:
    factor = EMISSION_FACTORS.get((material_type or "").upper(), 0.0)
    return round(output_weight * factor, 3)


def compute_output_and_loss(input_weight: float, default_yield_pct: float) -> tuple[float, float]:
    if input_weight <= 0:
        return 0.0, 0.0
    yield_ratio = max(0.0, min(default_yield_pct / 100.0, 1.0))
    output_weight = round(input_weight * yield_ratio, 3)
    loss_pct = round((1.0 - yield_ratio) * 100.0, 2)
    return output_weight, loss_pct
