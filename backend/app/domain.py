"""Facts and small calculations about materials. No database access."""

import math
from dataclasses import dataclass
from datetime import datetime
from zoneinfo import ZoneInfo

from .models import Grade, Material


@dataclass(frozen=True)
class MaterialFacts:
    label: str
    co2e_per_kg: float  # avoided against virgin production; from the project specification
    loss_mean: float  # expected processing loss %, used until a plant has its own history
    loss_std: float
    max_kg_per_min: float  # faster than this is not physically plausible for a small line


# ponytail: one factor per material. Factors are indicative; a certified claim needs factors
# approved by the assessor, which is a change to this table.
MATERIALS: dict[Material, MaterialFacts] = {
    Material.PET: MaterialFacts("PET", 1.8, 12, 3.0, 12),
    Material.HDPE: MaterialFacts("HDPE", 1.65, 10, 2.5, 12),
    Material.ALUMINIUM: MaterialFacts("Aluminium", 9.5, 7, 2.0, 15),
    Material.CARDBOARD: MaterialFacts("Cardboard", 0.85, 8, 2.5, 25),
    Material.EWASTE: MaterialFacts("E-waste", 4.5, 18, 4.0, 6),
    Material.OIL: MaterialFacts("Used oil", 0.7, 9, 2.5, 20),
    Material.MIXED: MaterialFacts("Mixed", 1.2, 25, 6.0, 25),
}

GRADE_ORDER = {Grade.A: 3, Grade.B: 2, Grade.C: 1, Grade.REJECT: 0}


def co2e_avoided(material: str, kg: float) -> float:
    return round(MATERIALS[Material(material)].co2e_per_kg * kg, 1)


def loss_pct(input_kg: float, output_kg: float) -> float:
    return round((input_kg - output_kg) / input_kg * 100, 2) if input_kg else 0.0


def distance_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    p1, p2 = math.radians(lat1), math.radians(lat2)
    a = (
        math.sin((p2 - p1) / 2) ** 2
        + math.cos(p1) * math.cos(p2) * math.sin(math.radians(lng2 - lng1) / 2) ** 2
    )
    return 6371 * 2 * math.asin(math.sqrt(a))


# The plant this deployment serves.
# Days, months and batch numbers follow the plant's clock. Times are stored in UTC.
PLANT_TZ = ZoneInfo("Asia/Kolkata")


def local(at: datetime) -> datetime:
    return at.astimezone(PLANT_TZ)


PLANT = {"name": "Deonar Recovery Plant", "city": "Mumbai", "lat": 19.0607, "lng": 72.9250}


def kg(value: float) -> str:
    return f"{value:,.1f}".removesuffix(".0") + " kg"
