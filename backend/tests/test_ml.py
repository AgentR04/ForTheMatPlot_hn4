import numpy as np

from app import ml, simulator
from app.models import Material


def test_model_beats_the_material_average():
    y = ml.info()["yield"]
    assert y["mae_model"] < y["mae_material_average"] * 0.85
    assert 0.7 <= y["interval_coverage"] <= 0.9


def test_dirtier_loads_are_expected_to_yield_less():
    clean = ml.predict_yield("PET", 300, 2, 4, 6)
    dirty = ml.predict_yield("PET", 300, 15, 4, 6)
    assert dirty.mid < clean.mid
    for p in (clean, dirty):
        assert 0 <= p.low <= p.mid <= p.high <= 100


def test_missing_and_extreme_inputs_still_answer():
    for weight in (0.3, 50_000):
        assert ml.predict_yield("EWASTE", weight, None, None, 1) is not None


def test_odd_run_scores_higher_than_a_normal_one():
    normal = ml.unusual_score("PET", 300, 12, 60, 5)
    odd = ml.unusual_score("PET", 300, 45, 5, 1)
    assert normal < 0 < odd


def test_simulator_is_repeatable():
    a = simulator.processing(np.random.default_rng(1), Material.PET, 300, 5, 6)
    b = simulator.processing(np.random.default_rng(1), Material.PET, 300, 5, 6)
    assert a == b


def test_untrained_plant_still_works(monkeypatch):
    monkeypatch.setattr(ml, "_models", lambda: None)
    assert ml.predict_yield("PET", 300, 5, 5, 1) is None
    assert ml.unusual_score("PET", 300, 12, 60, 5) is None
