/**
 * Carbon impact data
 * Emission factors (kg CO2e per kg recycled material, vs virgin production)
 * PET=1.8, HDPE=1.65, EWASTE=4.5, CARDBOARD=0.85
 */
export const emissionFactors = {
  PET:       1.80,
  HDPE:      1.65,
  MIXED:     1.40,
  EWASTE:    4.50,
  CARDBOARD: 0.85,
}

/** Monthly breakdown (March 2025) */
export const monthlyCarbon = [
  { month: 'Oct', kg_saved: 1420, batches_processed: 9 },
  { month: 'Nov', kg_saved: 1680, batches_processed: 11 },
  { month: 'Dec', kg_saved: 1540, batches_processed: 10 },
  { month: 'Jan', kg_saved: 1890, batches_processed: 14 },
  { month: 'Feb', kg_saved: 2100, batches_processed: 16 },
  { month: 'Mar', kg_saved: 2347, batches_processed: 20 },
]

/** Material breakdown for current month (March) */
export const carbonByMaterial = [
  { material: 'PET',       weight_kg: 2040, carbon_saved_kg: 2040 * 1.80 },  // 3672
  { material: 'HDPE',      weight_kg: 872,  carbon_saved_kg: 872  * 1.65 },  // 1439
  { material: 'EWASTE',    weight_kg: 162,  carbon_saved_kg: 162  * 4.50 },  // 729
  { material: 'CARDBOARD', weight_kg: 918,  carbon_saved_kg: 918  * 0.85 },  // 780
  { material: 'MIXED',     weight_kg: 890,  carbon_saved_kg: 890  * 1.40 },  // 1246
]

/** Total CO2 avoided this month */
export const totalCarbonSavedKg = 2347

/** Carbon equivalents (from Master Context) */
export const carbonEquivalents = [
  {
    id: 'trees',
    label: 'Trees planted for a year',
    icon: 'tree',
    factor: 50,        // 1 tonne CO2 = 50 trees for 1 year
    unit: 'trees',
    description: 'Equivalent trees sequestering CO₂ for one full year',
  },
  {
    id: 'car',
    label: 'km not driven',
    icon: 'car',
    factor: 4500,      // 1 tonne CO2 = 4,500 km in a petrol car
    unit: 'km',
    description: 'Kilometres a petrol car would travel emitting this CO₂',
  },
  {
    id: 'phone',
    label: 'Smartphones charged',
    icon: 'smartphone',
    factor: 500,       // 1 tonne CO2 = 500 smartphones for a year
    unit: 'phones/yr',
    description: 'Smartphones charged for an entire year',
  },
]

/** Weekly carbon trend for current month */
export const weeklyCarbonTrend = [
  { week: 'W1 Mar', kg_saved: 410, target: 450 },
  { week: 'W2 Mar', kg_saved: 580, target: 580 },
  { week: 'W3 Mar', kg_saved: 720, target: 700 },
  { week: 'W4 Mar', kg_saved: 637, target: 650 },
]

/** 30-day daily carbon trend (Feb 22 – Mar 23) */
export const dailyCarbonTrend = [
  { date: 'Feb 22', kg_saved: 62 },
  { date: 'Feb 23', kg_saved: 71 },
  { date: 'Feb 24', kg_saved: 55 },
  { date: 'Feb 25', kg_saved: 88 },
  { date: 'Feb 26', kg_saved: 94 },
  { date: 'Feb 27', kg_saved: 67 },
  { date: 'Feb 28', kg_saved: 45 },
  { date: 'Mar 01', kg_saved: 82 },
  { date: 'Mar 02', kg_saved: 73 },
  { date: 'Mar 03', kg_saved: 91 },
  { date: 'Mar 04', kg_saved: 68 },
  { date: 'Mar 05', kg_saved: 85 },
  { date: 'Mar 06', kg_saved: 77 },
  { date: 'Mar 07', kg_saved: 52 },
  { date: 'Mar 08', kg_saved: 96 },
  { date: 'Mar 09', kg_saved: 84 },
  { date: 'Mar 10', kg_saved: 72 },
  { date: 'Mar 11', kg_saved: 108 },
  { date: 'Mar 12', kg_saved: 63 },
  { date: 'Mar 13', kg_saved: 79 },
  { date: 'Mar 14', kg_saved: 41 },
  { date: 'Mar 15', kg_saved: 87 },
  { date: 'Mar 16', kg_saved: 92 },
  { date: 'Mar 17', kg_saved: 76 },
  { date: 'Mar 18', kg_saved: 64 },
  { date: 'Mar 19', kg_saved: 99 },
  { date: 'Mar 20', kg_saved: 81 },
  { date: 'Mar 21', kg_saved: 70 },
  { date: 'Mar 22', kg_saved: 88 },
  { date: 'Mar 23', kg_saved: 102 },
]

export const dailyAvgCarbon = Math.round(
  dailyCarbonTrend.reduce((a, d) => a + d.kg_saved, 0) / dailyCarbonTrend.length
)

/** Cumulative YTD */
export const ytdCarbon = {
  total_kg: 10977,
  total_tonnes: 10.977,
  vs_last_year_pct: 18.4,
  target_kg: 12000,
  on_track: true,
}
