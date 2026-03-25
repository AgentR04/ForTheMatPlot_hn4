/**
 * EPR reporting helpers — demo data derives from dispatched batches + deterministic extras
 * so ranges, charts, and projections react to the selected period.
 */
import { emissionFactors } from './carbon.js'
import { MATERIAL_TYPES_ORDER } from '../theme/materialTheme.js'

/** Facility-level monthly EPR target (kg verified dispatch) */
export const EPR_MONTHLY_TARGET_KG = 2400

/** Demo "as of" date for projections (ISO date) */
export const EPR_DEMO_AS_OF = '2026-03-18'

export function addMonths(ym, delta) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + delta, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

export function monthsBetweenInclusive(startYm, endYm) {
  const [sy, sm] = startYm.split('-').map(Number)
  const [ey, em] = endYm.split('-').map(Number)
  return (ey - sy) * 12 + (em - sm) + 1
}

export function eachMonthInRange(startYm, endYm) {
  const out = []
  let cur = startYm
  while (cur <= endYm) {
    out.push(cur)
    cur = addMonths(cur, 1)
  }
  return out
}

export function endOfMonthUtcIso(ym) {
  const [y, m] = ym.split('-').map(Number)
  const end = new Date(Date.UTC(y, m, 0, 23, 59, 59, 999))
  return end.toISOString()
}

/** Batches whose dispatch_date falls inside [startYm, endYm] (calendar months, UTC). */
export function filterBatchesByMonthRange(batches, startYm, endYm) {
  const t0 = new Date(`${startYm}-01T00:00:00.000Z`).getTime()
  const t1 = new Date(endOfMonthUtcIso(endYm)).getTime()
  return batches.filter((b) => {
    if (!b.dispatch_date) return false
    const t = new Date(b.dispatch_date).getTime()
    return t >= t0 && t <= t1
  })
}

export function carbonForWeightKg(material, weightKg) {
  const f = emissionFactors[material] ?? emissionFactors.MIXED
  return weightKg * f
}

export function materialSummaryFromBatches(batchList) {
  const grouped = {}
  batchList.forEach((b) => {
    const m = b.material_type
    if (!grouped[m]) grouped[m] = { batches: 0, total_kg: 0, yields: [] }
    grouped[m].batches += 1
    grouped[m].total_kg += b.current_weight
    if (b.yield_actual != null) grouped[m].yields.push(b.yield_actual)
  })
  return Object.entries(grouped).map(([material, data]) => ({
    material,
    batches: data.batches,
    total_kg: data.total_kg,
    avg_yield: data.yields.length
      ? (data.yields.reduce((a, v) => a + v, 0) / data.yields.length).toFixed(1)
      : '—',
    carbon: carbonForWeightKg(material, data.total_kg),
  }))
}

/** Stacked-series row per month (all dispatched batches), for trend charts */
export function monthlyStackedKgByMaterial(allDispatchedBatches, startYm, endYm) {
  const months = eachMonthInRange(startYm, endYm)
  return months.map((ym) => {
    const inMonth = filterBatchesByMonthRange(allDispatchedBatches, ym, ym)
    const row = {
      monthKey: ym,
      label: formatMonthShort(ym),
      total: 0,
    }
    MATERIAL_TYPES_ORDER.forEach((mat) => {
      row[mat] = 0
    })
    inMonth.forEach((b) => {
      const mat = b.material_type
      if (row[mat] === undefined) row[mat] = 0
      row[mat] += b.current_weight
      row.total += b.current_weight
    })
    return row
  })
}

export function formatMonthShort(ym) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1, 1))
  return d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit', timeZone: 'UTC' })
}

export function formatRangeLabel(startYm, endYm) {
  if (startYm === endYm) return formatMonthLong(startYm)
  return `${formatMonthLong(startYm)} – ${formatMonthLong(endYm)}`
}

function formatMonthLong(ym) {
  const [y, m] = ym.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1, 1))
  return d.toLocaleDateString('en-IN', { month: 'long', year: 'numeric', timeZone: 'UTC' })
}

/** Prorated target for the selected inclusive month span */
export function proratedTargetKg(startYm, endYm) {
  const n = monthsBetweenInclusive(startYm, endYm)
  return EPR_MONTHLY_TARGET_KG * n
}

/**
 * Trailing-month average kg (from stacked rows), last `lookback` months ending at endYm.
 */
export function trailingAverageKg(stackedRows, endYm, lookback) {
  const keys = stackedRows.map((r) => r.monthKey)
  const endIdx = keys.lastIndexOf(endYm)
  if (endIdx < 0) return 0
  const startIdx = Math.max(0, endIdx - lookback + 1)
  const slice = stackedRows.slice(startIdx, endIdx + 1)
  if (!slice.length) return 0
  const sum = slice.reduce((a, r) => a + r.total, 0)
  return sum / slice.length
}

/**
 * Build projection points: months after endYm (demo), linear run-rate from trailing 3-month average.
 */
export function projectionMonths(stackedRows, endYm, count) {
  const avg = trailingAverageKg(stackedRows, endYm, 3)
  const out = []
  let ym = addMonths(endYm, 1)
  for (let i = 0; i < count; i += 1) {
    out.push({
      monthKey: ym,
      label: formatMonthShort(ym),
      projected: Math.round(avg),
      isProjected: true,
    })
    ym = addMonths(ym, 1)
  }
  return out
}

/** Merge actual stacked rows with target line + optional projection overlay for composed charts */
export function composedTrendData(stackedRows, projectionSlice) {
  const base = stackedRows.map((r) => ({
    ...r,
    target: EPR_MONTHLY_TARGET_KG,
    projected: null,
  }))
  const proj = (projectionSlice || []).map((p) => ({
    monthKey: p.monthKey,
    label: p.label,
    total: null,
    PET: 0,
    HDPE: 0,
    MIXED: 0,
    EWASTE: 0,
    CARDBOARD: 0,
    target: EPR_MONTHLY_TARGET_KG,
    projected: p.projected,
    isProjected: true,
  }))
  return [...base, ...proj]
}
