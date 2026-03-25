import { useState, useMemo, useCallback } from 'react'
import {
  BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, Line, ComposedChart,
} from 'recharts'
import {
  FileCheck, Download, Shield, ExternalLink, Info,
  CalendarRange, TrendingUp, Target, Package,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Button from '../components/ui/Button.jsx'
import { dispatchedBatches } from '../data/batches.js'
import { fmtKg, fmtDate, fmtNumber } from '../utils/formatters.js'
import {
  addMonths,
  EPR_MONTHLY_TARGET_KG,
  EPR_DEMO_AS_OF,
  filterBatchesByMonthRange,
  formatMonthShort,
  formatRangeLabel,
  materialSummaryFromBatches,
  monthlyStackedKgByMaterial,
  monthsBetweenInclusive,
  proratedTargetKg,
  projectionMonths,
  trailingAverageKg,
} from '../data/eprReport.js'
import {
  MATERIAL_TYPES_ORDER,
  materialColors,
  getMaterialAccent,
  materialColorHex,
} from '../theme/materialTheme.js'

const DATA_FIRST_MONTH = '2025-10'
const DATA_LAST_MONTH = '2026-06'

function hexToRgbTuple(hex) {
  const h = hex.replace('#', '')
  return [parseInt(h.slice(0, 2), 16), parseInt(h.slice(2, 4), 16), parseInt(h.slice(4, 6), 16)]
}

function clampMonth(ym) {
  if (ym < DATA_FIRST_MONTH) return DATA_FIRST_MONTH
  if (ym > DATA_LAST_MONTH) return DATA_LAST_MONTH
  return ym
}

const ChartTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div
      className="rounded-md px-3 py-2 text-[11px]"
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-sm)',
      }}
    >
      <p className="mb-1.5 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>{label}</p>
      {payload.map((p) => (
        <p key={p.dataKey} className="my-0.5 font-medium" style={{ color: 'var(--text-primary)' }}>
          {p.name}: {typeof p.value === 'number' ? fmtNumber(Math.round(p.value)) : p.value}
          {p.unit ?? (p.dataKey === 'target' || p.dataKey === 'projected' ? ' kg' : '')}
        </p>
      ))}
    </div>
  )
}

function TargetProgress({ current, target, accentBar }) {
  const pct = target > 0 ? Math.min((current / target) * 100, 100) : 0
  const fill = accentBar ?? 'var(--text-primary)'
  return (
    <div className="mx-auto w-full max-w-[260px]">
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="font-mono text-[10px] uppercase tracking-wide" style={{ color: 'var(--text-muted)' }}>
          Attainment
        </span>
        <span className="font-mono text-lg font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
          {pct.toFixed(0)}%
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full" style={{ background: 'var(--border-dim)' }}>
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-out"
          style={{
            width: `${pct}%`,
            background: fill,
            opacity: accentBar ? 0.92 : 0.75,
          }}
        />
      </div>
      <p className="mt-3 text-center font-mono text-[10px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
        {fmtKg(current)} verified · {fmtKg(target)} prorated
      </p>
    </div>
  )
}

function buildExportPdf(
  rangeLabel,
  rangeStart,
  rangeEnd,
  filtered,
  summaryRows,
  totalKg,
  proratedTarget,
  totalCarbon,
  runRate,
  projectedNext,
) {
  return (async () => {
    const { jsPDF } = await import('jspdf')
    const doc = new jsPDF()
    const W = doc.internal.pageSize.getWidth()
    const safeName = `${rangeStart}_${rangeEnd}`.replace(/-/g, '')

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(22)
    doc.setTextColor(15, 23, 42)
    doc.text('CIRCULENS', 20, 22)
    doc.setFontSize(11)
    doc.setTextColor(15, 23, 42)
    doc.text('EPR Compliance Report', 20, 30)
    doc.setFontSize(10)
    doc.setTextColor(80, 90, 100)
    doc.text(`Reporting period: ${rangeLabel}`, 20, 37)
    doc.text(`Generated: ${new Date().toLocaleString('en-IN')}`, 20, 43)
    doc.text(`Data cut-off (demo): ${EPR_DEMO_AS_OF}`, 20, 49)

    doc.setDrawColor(200, 205, 212)
    doc.setLineWidth(0.5)
    doc.line(20, 54, W - 20, 54)

    let y = 64
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(40, 45, 55)
    doc.text('Executive summary', 20, y)
    y += 8
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(9)
    doc.setTextColor(50, 55, 65)
    const lines = [
      `Verified dispatch (range): ${fmtNumber(Math.round(totalKg))} kg`,
      `Prorated monthly target: ${fmtNumber(Math.round(proratedTarget))} kg (${monthsBetweenInclusive(rangeStart, rangeEnd)} mo × ${EPR_MONTHLY_TARGET_KG} kg)`,
      `Attainment: ${proratedTarget > 0 ? ((totalKg / proratedTarget) * 100).toFixed(1) : '—'}%`,
      `CO₂ avoided (indicative): ${fmtNumber(Math.round(totalCarbon))} kg`,
      `Trailing 3-mo run-rate: ${fmtNumber(Math.round(runRate))} kg / month`,
      `Projected next month (run-rate): ${fmtNumber(Math.round(projectedNext))} kg`,
    ]
    lines.forEach((ln) => {
      doc.text(ln, 20, y)
      y += 5
    })

    y += 6
    doc.setFont('helvetica', 'bold')
    doc.setTextColor(40, 45, 55)
    doc.text('Material summary', 20, y)
    y += 8

    const headers = ['Material', 'Batches', 'Total kg', 'Avg Yield', 'CO₂ Avoided']
    const colX = [20, 58, 88, 122, 152]
    doc.setFontSize(9)
    doc.setFillColor(241, 245, 249)
    doc.setTextColor(51, 65, 85)
    doc.rect(18, y - 4, W - 36, 7, 'F')
    headers.forEach((h, i) => doc.text(h, colX[i], y))
    y += 10

    doc.setFont('helvetica', 'normal')
    summaryRows.forEach((row) => {
      const [mr, mg, mb] = hexToRgbTuple(materialColorHex(row.material))
      doc.setTextColor(mr, mg, mb)
      doc.text(row.material, colX[0], y)
      doc.setTextColor(40, 50, 60)
      doc.text(String(row.batches), colX[1], y)
      doc.text(`${fmtNumber(Math.round(row.total_kg))} kg`, colX[2], y)
      doc.text(`${row.avg_yield}%`, colX[3], y)
      doc.text(`${fmtNumber(Math.round(row.carbon))} kg`, colX[4], y)
      y += 6
      if (y > 270) {
        doc.addPage()
        y = 20
      }
    })

    doc.addPage()
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(15, 23, 42)
    doc.text('Batch-level evidence', 20, 20)
    doc.setDrawColor(200, 205, 212)
    doc.line(20, 24, W - 20, 24)
    y = 34
    const bCols = [20, 54, 78, 98, 128, 158]
    const bHeaders = ['Batch ID', 'Material', 'kg', 'Yield%', 'Passport path', 'Dispatch']
    doc.setFontSize(8)
    doc.setFillColor(241, 245, 249)
    doc.setTextColor(51, 65, 85)
    doc.rect(18, y - 4, W - 36, 6, 'F')
    bHeaders.forEach((h, i) => doc.text(h, bCols[i], y))
    y += 8
    doc.setFont('helvetica', 'normal')
    doc.setTextColor(40, 50, 60)
    filtered.forEach((b) => {
      doc.text(b.batch_id, bCols[0], y)
      const [mr, mg, mb] = hexToRgbTuple(materialColorHex(b.material_type))
      doc.setTextColor(mr, mg, mb)
      doc.text(b.material_type, bCols[1], y)
      doc.setTextColor(40, 50, 60)
      doc.text(String(b.current_weight), bCols[2], y)
      doc.text(b.yield_actual != null ? `${b.yield_actual}%` : '—', bCols[3], y)
      doc.text(`/passport/${b.batch_id}`, bCols[4], y)
      doc.text(fmtDate(b.dispatch_date), bCols[5], y)
      y += 5.5
      if (y > 285) {
        doc.addPage()
        y = 20
      }
    })

    doc.addPage()
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    doc.setTextColor(15, 23, 42)
    doc.text('Declaration', 20, 20)
    doc.line(20, 24, W - 20, 24)
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(10)
    doc.setTextColor(40, 50, 60)
    const declaration =
      'This report was generated from verified traceability data recorded by CIRCULENS. Weights reflect calibrated weighbridge readings at dispatch. Each batch has a resolvable digital passport for auditor verification.\n\n' +
      'Charts cover the selected reporting months only. Projected values are illustrative run-rate estimates from the trailing 3-month average through the end of the selected period.\n\n' +
      'Facility: FAC-DELHI-004 · Verification: CIRCULENS Chain of Custody v1.2 · Intended for EPR evidence packs under PWM Rules 2022 (India).'
    doc.text(declaration, 20, 36, { maxWidth: W - 40 })

    doc.save(`CIRCULENS_EPR_${safeName}.pdf`)
  })()
}

export default function EPR() {
  const navigate = useNavigate()
  const defaultEnd = clampMonth('2026-03')
  const defaultStart = clampMonth(addMonths(defaultEnd, -5))

  const [rangeStart, setRangeStart] = useState(defaultStart)
  const [rangeEnd, setRangeEnd] = useState(defaultEnd)

  const rangeLabel = useMemo(() => formatRangeLabel(rangeStart, rangeEnd), [rangeStart, rangeEnd])

  const filtered = useMemo(
    () => filterBatchesByMonthRange(dispatchedBatches, rangeStart, rangeEnd),
    [rangeStart, rangeEnd],
  )

  const summary = useMemo(() => {
    const rows = materialSummaryFromBatches(filtered)
    return [...rows].sort((a, b) => b.total_kg - a.total_kg)
  }, [filtered])

  const totalKg = useMemo(() => filtered.reduce((a, b) => a + b.current_weight, 0), [filtered])
  const totalCarbon = useMemo(() => summary.reduce((a, s) => a + s.carbon, 0), [summary])
  const proratedTarget = useMemo(() => proratedTargetKg(rangeStart, rangeEnd), [rangeStart, rangeEnd])
  const monthSpan = monthsBetweenInclusive(rangeStart, rangeEnd)

  /** Chart + tables for the reporting window only — changes when From/Through change */
  const stackedChart = useMemo(
    () => monthlyStackedKgByMaterial(dispatchedBatches, rangeStart, rangeEnd),
    [rangeStart, rangeEnd],
  )

  /** Last 3 calendar months ending at rangeEnd — stable run-rate for KPI + projection line */
  const runRateRangeStart = useMemo(() => {
    const t = addMonths(rangeEnd, -2)
    return t < DATA_FIRST_MONTH ? DATA_FIRST_MONTH : t
  }, [rangeEnd])

  const stackedForRunRate = useMemo(
    () => monthlyStackedKgByMaterial(dispatchedBatches, runRateRangeStart, rangeEnd),
    [runRateRangeStart, rangeEnd],
  )

  const runRate = useMemo(() => trailingAverageKg(stackedForRunRate, rangeEnd, 3), [stackedForRunRate, rangeEnd])
  const projections = useMemo(() => projectionMonths(stackedForRunRate, rangeEnd, 2), [stackedForRunRate, rangeEnd])

  const trendComposed = useMemo(() => {
    const months = []
    let cur = rangeStart
    while (cur <= rangeEnd) {
      const row = stackedChart.find((r) => r.monthKey === cur)
      months.push({
        label: formatMonthShort(cur),
        monthKey: cur,
        actual: row?.total ?? 0,
        target: EPR_MONTHLY_TARGET_KG,
        projected: null,
      })
      cur = addMonths(cur, 1)
    }
    projections.forEach((p) => {
      months.push({
        label: `${p.label} (proj.)`,
        monthKey: p.monthKey,
        actual: null,
        target: EPR_MONTHLY_TARGET_KG,
        projected: p.projected,
      })
    })
    return months
  }, [rangeStart, rangeEnd, stackedChart, projections])

  const mixRows = useMemo(() => {
    if (!summary.length) return []
    return summary.map((s) => ({
      material: s.material,
      kg: Math.round(s.total_kg),
      sharePct: totalKg > 0 ? (s.total_kg / totalKg) * 100 : 0,
      fill: getMaterialAccent(s.material).bar,
    }))
  }, [summary, totalKg])

  const materialsInChart = useMemo(
    () => MATERIAL_TYPES_ORDER.filter((mat) => stackedChart.some((r) => (r[mat] ?? 0) > 0)),
    [stackedChart],
  )

  const chartRemountKey = `${rangeStart}:${rangeEnd}`

  const anomalyCount = useMemo(() => filtered.filter((b) => b.anomaly_flag).length, [filtered])
  const projectedNext = projections[0]?.projected ?? runRate

  const applyPreset = useCallback((key) => {
    const end = clampMonth('2026-03')
    if (key === '3m') {
      setRangeEnd(end)
      setRangeStart(clampMonth(addMonths(end, -2)))
    } else if (key === '6m') {
      setRangeEnd(end)
      setRangeStart(clampMonth(addMonths(end, -5)))
    } else if (key === '12m') {
      setRangeEnd(end)
      setRangeStart(clampMonth(addMonths(end, -11)))
    } else if (key === 'ytd26') {
      setRangeStart('2026-01')
      setRangeEnd(end)
    } else if (key === 'all') {
      setRangeStart(DATA_FIRST_MONTH)
      setRangeEnd(end)
    }
  }, [])

  const onExport = useCallback(() => {
    buildExportPdf(
      rangeLabel,
      rangeStart,
      rangeEnd,
      filtered,
      summary,
      totalKg,
      proratedTarget,
      totalCarbon,
      runRate,
      projectedNext,
    )
  }, [rangeLabel, rangeStart, rangeEnd, filtered, summary, totalKg, proratedTarget, totalCarbon, runRate, projectedNext])

  const kpiClass = 'text-[11px] font-mono uppercase tracking-wide'
  const kpiLabel = { color: 'var(--text-muted)' }
  const kpiValue = { color: 'var(--text-primary)' }

  return (
    <PageWrapper
      title="EPR report"
      subtitle="Verified dispatch tonnage, prorated targets, and batch register for the months you select (demo)."
    >
      <Card className="mb-6 border border-[var(--border)] p-4 shadow-none">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <CalendarRange size={16} style={{ color: 'var(--text-muted)' }} />
          <span className="text-sm font-medium" style={{ color: 'var(--text-primary)' }}>Reporting period</span>
        </div>
        <div className="flex flex-wrap items-end gap-4 gap-y-3">
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>From</span>
            <input
              type="month"
              min={DATA_FIRST_MONTH}
              max={rangeEnd}
              value={rangeStart}
              onChange={(e) => {
                const v = clampMonth(e.target.value)
                setRangeStart(v > rangeEnd ? rangeEnd : v)
              }}
              className="rounded-md px-3 py-2 text-sm"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
              }}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>Through</span>
            <input
              type="month"
              min={rangeStart}
              max={DATA_LAST_MONTH}
              value={rangeEnd}
              onChange={(e) => {
                const v = clampMonth(e.target.value)
                setRangeEnd(v < rangeStart ? rangeStart : v)
              }}
              className="rounded-md px-3 py-2 text-sm"
              style={{
                background: 'var(--surface)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
              }}
            />
          </label>
          <div className="flex flex-wrap gap-1.5">
            {[
              { key: '3m', label: 'Last 3 mo' },
              { key: '6m', label: 'Last 6 mo' },
              { key: '12m', label: 'Last 12 mo' },
              { key: 'ytd26', label: 'YTD 2026' },
              { key: 'all', label: 'All data' },
            ].map((p) => (
              <button
                key={p.key}
                type="button"
                onClick={() => applyPreset(p.key)}
                className="cursor-pointer rounded-md px-2.5 py-1 font-mono text-[11px] transition-opacity hover:opacity-80"
                style={{
                  background: 'transparent',
                  border: '1px solid var(--border)',
                  color: 'var(--text-secondary)',
                }}
              >
                {p.label}
              </button>
            ))}
          </div>
          <div className="ml-auto">
            <Button variant="secondary" onClick={onExport}>
              <Download size={14} /> Export PDF
            </Button>
          </div>
        </div>
        <p className="mt-3 font-mono text-[11px]" style={{ color: 'var(--text-muted)' }}>
          {rangeLabel} · {filtered.length} batch{filtered.length !== 1 ? 'es' : ''} · Prorated target {fmtNumber(Math.round(proratedTarget))} kg ({fmtNumber(EPR_MONTHLY_TARGET_KG)} kg/mo × {monthSpan} mo)
        </p>
      </Card>

      <Card className="mb-6 border border-[var(--border)] p-0 shadow-none">
        <div className="grid divide-y divide-[var(--border-dim)] sm:grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-y-0">
          {[
            {
              icon: Package,
              label: 'Verified dispatch',
              value: `${fmtNumber(Math.round(totalKg))} kg`,
              sub: 'Sealed weights in window',
            },
            {
              icon: Target,
              label: 'Target attainment',
              value: proratedTarget > 0 ? `${((totalKg / proratedTarget) * 100).toFixed(1)}%` : '—',
              sub: `vs ${fmtNumber(Math.round(proratedTarget))} kg prorated`,
            },
            {
              icon: FileCheck,
              label: 'Batches',
              value: String(filtered.length),
              sub: anomalyCount ? `${anomalyCount} flagged` : 'No flags in window',
            },
            {
              icon: TrendingUp,
              label: 'Run-rate',
              value: `${fmtNumber(Math.round(runRate))} kg/mo`,
              sub: `Next mo ~${fmtNumber(Math.round(projectedNext))} kg (demo)`,
            },
          ].map((k) => (
            <div key={k.label} className="flex gap-3 p-4">
              <k.icon size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} />
              <div>
                <p className={kpiClass} style={kpiLabel}>{k.label}</p>
                <p className="mt-1 font-mono text-lg font-semibold tabular-nums" style={kpiValue}>{k.value}</p>
                <p className="mt-0.5 text-xs" style={{ color: 'var(--text-secondary)' }}>{k.sub}</p>
              </div>
            </div>
          ))}
        </div>
      </Card>

      <div className="mb-6 grid gap-6 lg:grid-cols-5">
        <Card className="border border-[var(--border)] p-5 shadow-none lg:col-span-3">
          <h3 className="mb-1 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Monthly verified dispatch
          </h3>
          <p className="mb-4 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            {formatMonthShort(rangeStart)}–{formatMonthShort(rangeEnd)} · stacked by material (site palette) · months match reporting period
          </p>
          <ResponsiveContainer key={`epr-bar-${chartRemountKey}`} width="100%" height={280}>
            <BarChart data={stackedChart} margin={{ top: 8, right: 8, left: -12, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" vertical={false} />
              <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
              <Tooltip content={<ChartTooltip />} />
              {materialsInChart.map((mat) => (
                <Bar
                  key={mat}
                  dataKey={mat}
                  stackId="epr-mix"
                  name={mat}
                  fill={materialColors[mat]}
                  radius={[0, 0, 0, 0]}
                />
              ))}
            </BarChart>
          </ResponsiveContainer>
          {materialsInChart.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5">
              {materialsInChart.map((mat) => (
                <span key={mat} className="inline-flex items-center gap-1.5 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
                  <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: materialColors[mat] }} aria-hidden />
                  {mat}
                </span>
              ))}
            </div>
          )}
        </Card>

        <Card className="border border-[var(--border)] p-5 shadow-none lg:col-span-2">
          <h3 className="mb-1 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Material mix
          </h3>
          <p className="mb-4 text-[11px]" style={{ color: 'var(--text-muted)' }}>
            Share of verified kg in this window — material colors match the rest of the app
          </p>
          {mixRows.length > 0 ? (
            <ul className="m-0 list-none space-y-3 p-0">
              {mixRows.map((row) => (
                <li key={row.material}>
                  <div className="mb-1 flex items-baseline justify-between gap-2">
                    <span className="inline-flex items-center gap-2 font-mono text-xs" style={{ color: 'var(--text-primary)' }}>
                      <span className="h-2 w-2 shrink-0 rounded-sm" style={{ background: row.fill }} aria-hidden />
                      {row.material}
                    </span>
                    <span className="font-mono text-xs tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                      {fmtNumber(row.kg)} kg · {row.sharePct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="h-1 overflow-hidden rounded-full" style={{ background: 'var(--border-dim)' }}>
                    <div
                      className="h-full rounded-full"
                      style={{ width: `${row.sharePct}%`, background: row.fill, opacity: 0.88 }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-12 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No material data in this range
            </p>
          )}
        </Card>
      </div>

      <Card className="mb-6 border border-[var(--border)] p-5 shadow-none">
        <h3 className="mb-1 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
          Actual vs monthly target & projection
        </h3>
        <p className="mb-4 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          Solid points = actual kg in selected months · dashed = {fmtNumber(EPR_MONTHLY_TARGET_KG)} kg/mo target · dotted = projected from trailing 3-mo average (through {formatMonthShort(rangeEnd)})
        </p>
        <ResponsiveContainer key={`epr-trend-${chartRemountKey}`} width="100%" height={260}>
          <ComposedChart data={trendComposed} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" vertical={false} />
            <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 9 }} axisLine={false} tickLine={false} interval={0} angle={-16} textAnchor="end" height={48} />
            <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
            <Tooltip content={<ChartTooltip />} />
            <Line type="linear" dataKey="target" stroke="var(--border)" strokeWidth={1} strokeDasharray="4 4" dot={false} name="Target (kg/mo)" connectNulls />
            <Line type="monotone" dataKey="actual" stroke="var(--text-primary)" strokeWidth={2} dot={{ r: 2, fill: 'var(--text-primary)' }} name="Actual kg" connectNulls />
            <Line
              type="monotone"
              dataKey="projected"
              stroke="var(--text-muted)"
              strokeWidth={1.5}
              strokeDasharray="2 4"
              dot={{ r: 2, fill: 'var(--text-muted)' }}
              name="Projected kg"
              connectNulls
            />
          </ComposedChart>
        </ResponsiveContainer>
        <p className="mt-3 font-mono text-[10px]" style={{ color: 'var(--text-muted)' }}>
          — Target (kg/mo) · — Actual kg · ··· Projected kg
        </p>
      </Card>

      <div className="mb-6 grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <Card className="overflow-hidden border border-[var(--border)] shadow-none">
            <div className="border-b px-5 py-3" style={{ borderColor: 'var(--border-dim)', background: 'var(--surface)' }}>
              <h3 className="m-0 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                Material summary · {rangeLabel}
              </h3>
              <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
                Batches, tonnage, yields, indicative CO₂ (recycling vs virgin factors)
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b" style={{ borderColor: 'var(--border-dim)' }}>
                    {['Material', 'Batches', 'Total kg', 'Avg yield', 'CO₂ avoided'].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-wide"
                        style={{ color: 'var(--text-muted)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {summary.map((row) => (
                    <tr key={row.material} className="border-b" style={{ borderColor: 'var(--border-dim)' }}>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2 font-mono text-xs" style={{ color: 'var(--text-primary)' }}>
                          <span
                            className="h-2 w-2 shrink-0 rounded-sm"
                            style={{ background: getMaterialAccent(row.material).bar }}
                            aria-hidden
                          />
                          {row.material}
                        </span>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>{row.batches}</td>
                      <td className="px-4 py-3 font-mono text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{fmtKg(row.total_kg)}</td>
                      <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>{row.avg_yield}%</td>
                      <td className="px-4 py-3 font-mono text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
                        {fmtNumber(Math.round(row.carbon))} kg
                      </td>
                    </tr>
                  ))}
                  <tr style={{ background: 'var(--surface)' }}>
                    <td className="px-4 py-3 font-mono text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>Total</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>{filtered.length}</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>{fmtKg(totalKg)}</td>
                    <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-muted)' }}>—</td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                      {fmtNumber(Math.round(totalCarbon))} kg
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        <Card className="flex h-full flex-col border border-[var(--border)] p-5 shadow-none">
          <h3 className="mb-0.5 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Prorated target
          </h3>
          <p className="mb-5 text-[11px]" style={{ color: 'var(--text-muted)' }}>{rangeLabel}</p>
          <div className="flex flex-1 flex-col justify-center py-1">
            <TargetProgress
              current={totalKg}
              target={proratedTarget}
              accentBar={summary[0] ? materialColorHex(summary[0].material) : undefined}
            />
          </div>
          <p className="mt-5 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Indicative CO₂ avoided:{' '}
            <span className="font-mono font-medium" style={{ color: 'var(--text-primary)' }}>{fmtNumber(Math.round(totalCarbon))} kg</span>
          </p>

          <div className="mt-5 border-t pt-4" style={{ borderColor: 'var(--border-dim)' }}>
            <Button variant="secondary" size="sm" disabled className="w-full justify-center opacity-60">
              MoEFCC portal (planned)
            </Button>
            <p className="mt-2 flex items-start gap-1.5 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
              <Info size={12} className="mt-0.5 shrink-0" strokeWidth={1.75} />
              Export PDF for auditors until live submission is available.
            </p>
          </div>
        </Card>
      </div>

      <Card className="mb-6 overflow-hidden border border-[var(--border)] shadow-none">
        <div className="border-b px-5 py-3" style={{ borderColor: 'var(--border-dim)', background: 'var(--surface)' }}>
          <h3 className="m-0 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
            Batch register
          </h3>
          <p className="mt-1 text-[11px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
            Each row opens the batch passport for audit drill-down
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b" style={{ borderColor: 'var(--border-dim)' }}>
                {['Batch ID', 'Material', 'Verified weight', 'Yield', 'Dispatch', 'Recipient', 'Passport', 'Flag'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left font-mono text-[10px] font-semibold uppercase tracking-wide"
                    style={{ color: 'var(--text-muted)' }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {[...filtered]
                .sort((a, b) => new Date(b.dispatch_date) - new Date(a.dispatch_date))
                .map((b) => (
                  <tr
                    key={b.batch_id}
                    className="border-b"
                    style={{
                      borderColor: 'var(--border-dim)',
                      boxShadow: b.anomaly_flag ? 'inset 3px 0 0 var(--text-muted)' : undefined,
                    }}
                  >
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-primary)' }}>{b.batch_id}</td>
                    <td className="px-4 py-3">
                      <span className="inline-flex items-center gap-2 font-mono text-xs" style={{ color: 'var(--text-primary)' }}>
                        <span
                          className="h-1.5 w-1.5 shrink-0 rounded-full"
                          style={{ background: getMaterialAccent(b.material_type).bar }}
                          aria-hidden
                        />
                        {b.material_type}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-medium" style={{ color: 'var(--text-primary)' }}>{fmtKg(b.current_weight)}</td>
                    <td className="px-4 py-3 font-mono text-xs" style={{ color: 'var(--text-secondary)' }}>
                      {b.yield_actual != null ? `${b.yield_actual}%` : '—'}
                    </td>
                    <td className="px-4 py-3 text-xs" style={{ color: 'var(--text-secondary)' }}>{fmtDate(b.dispatch_date)}</td>
                    <td className="px-4 py-3 max-w-[140px] truncate text-xs" style={{ color: 'var(--text-secondary)' }} title={b.dispatch_to}>
                      {b.dispatch_to}
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => navigate(`/passport/${b.batch_id}`)}
                        className="flex items-center gap-1 font-mono text-[11px] underline-offset-2 transition-opacity hover:opacity-70"
                        style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer' }}
                      >
                        Open <ExternalLink size={10} />
                      </button>
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px]" style={{ color: b.anomaly_flag ? 'var(--text-secondary)' : 'var(--text-muted)' }}>
                      {b.anomaly_flag ? 'Yes' : '—'}
                    </td>
                  </tr>
                ))}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="px-5 py-8 text-center text-sm" style={{ color: 'var(--text-muted)' }}>
              No dispatched batches in this range. Widen the period or choose a preset.
            </p>
          )}
        </div>
      </Card>

      <div
        className="flex gap-3 rounded-lg border px-4 py-3"
        style={{ borderColor: 'var(--border)', background: 'var(--surface)' }}
      >
        <Shield size={18} className="mt-0.5 shrink-0" style={{ color: 'var(--text-muted)' }} strokeWidth={1.5} />
        <div className="min-w-0 flex-1">
          <p className="mb-1 text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            Scope
          </p>
          <p className="m-0 text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
            {dispatchedBatches.length} dispatched batches on file; this window shows {filtered.length} with weighbridge-backed weights and passports.
            Projections are illustrative only.
          </p>
        </div>
      </div>
    </PageWrapper>
  )
}
