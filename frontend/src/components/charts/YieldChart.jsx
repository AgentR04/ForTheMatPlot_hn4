import { useMemo } from 'react'
import { AlertTriangle } from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
} from 'recharts'

/**
 * 14-day yield data from Mar 11 to Mar 24.
 * Each entry represents the average yield for all batches processed on that day.
 * Mar 22 has a large actual-vs-predicted divergence (17.8pp) — this triggers the drift alert.
 * In production, this data would come from the ml_predictions table aggregated by date.
 */
const YIELD_DATA = [
  { date: 'Mar 11', predicted: 86.0, actual: 85.9 },
  { date: 'Mar 12', predicted: 82.0, actual: 81.9 },
  { date: 'Mar 13', predicted: 85.5, actual: 85.2 },
  { date: 'Mar 14', predicted: 86.0, actual: 85.9 },
  { date: 'Mar 15', predicted: 84.8, actual: 84.1 },
  { date: 'Mar 16', predicted: 82.0, actual: 82.6 },
  { date: 'Mar 17', predicted: 86.0, actual: 85.8 },
  { date: 'Mar 18', predicted: 86.0, actual: 85.9 },
  { date: 'Mar 19', predicted: 82.0, actual: 82.1 },
  { date: 'Mar 20', predicted: 71.0, actual: 70.4 },
  { date: 'Mar 21', predicted: 86.0, actual: 85.5 },
  // Divergence = 86 - 68.2 = 17.8pp → exceeds 15pp threshold → drift alert fires
  { date: 'Mar 22', predicted: 86.0, actual: 68.2 },
  { date: 'Mar 23', predicted: 84.0, actual: 83.8 },
  { date: 'Mar 24', predicted: 85.0, actual: 84.6 },
]

/** The y-axis floor at which drift is defined: predicted − 15pp */
const DRIFT_THRESHOLD_Y = 71

/** Custom tooltip showing both values and divergence delta */
function YieldTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null

  const pred   = payload.find((p) => p.dataKey === 'predicted')?.value
  const actual = payload.find((p) => p.dataKey === 'actual')?.value
  const div    = pred != null && actual != null ? Math.abs(pred - actual).toFixed(1) : null
  const isDrifting = div != null && parseFloat(div) > 15

  return (
    <div style={{
      background: 'var(--card)',
      border: `1px solid ${isDrifting ? 'var(--danger)' : 'var(--border)'}`,
      borderRadius: 8,
      padding: '10px 14px',
      minWidth: 160,
    }}>
      <p style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: 11, margin: '0 0 8px' }}>
        {label}
      </p>
      {pred != null && (
        <p style={{ color: 'var(--teal-light)', fontSize: 12, margin: '2px 0', fontFamily: 'var(--font-mono)' }}>
          Predicted: {pred.toFixed(1)}%
        </p>
      )}
      {actual != null && (
        <p style={{ color: 'var(--text-primary)', fontSize: 12, margin: '2px 0', fontFamily: 'var(--font-mono)' }}>
          Actual: {actual.toFixed(1)}%
        </p>
      )}
      {div != null && (
        <p style={{
          color: isDrifting ? 'var(--danger)' : 'var(--text-muted)',
          fontSize: 11,
          margin: '6px 0 0',
          fontFamily: 'var(--font-mono)',
        }}>
          Δ {div}pp {isDrifting && '⚠ DRIFT'}
        </p>
      )}
    </div>
  )
}

/** Minimal custom legend */
function YieldLegend() {
  return (
    <div className="flex items-center gap-5 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
      <span className="flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-block', width: 20, height: 2, background: 'var(--teal-light)', opacity: 0.7, borderTop: '2px dashed var(--teal-light)', verticalAlign: 'middle' }} />
        Predicted
      </span>
      <span className="flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-block', width: 20, height: 2, background: 'var(--text-primary)', verticalAlign: 'middle' }} />
        Actual
      </span>
    </div>
  )
}

/**
 * YieldChart — dual-line AreaChart comparing ML predicted yield vs actual yield.
 * Detects model drift when predicted and actual diverge by more than 15 percentage points.
 * Designed to occupy 6 of 12 grid columns on the Dashboard.
 */
export default function YieldChart() {
  const hasDrift = useMemo(() => {
    return YIELD_DATA.some(
      (d) => d.actual != null && Math.abs(d.predicted - d.actual) > 15
    )
  }, [])

  const driftDate = useMemo(() => {
    const entry = YIELD_DATA.find(
      (d) => d.actual != null && Math.abs(d.predicted - d.actual) > 15
    )
    return entry?.date ?? null
  }, [])

  return (
    <div
      className="rounded-2xl p-4"
      style={{ background: 'var(--card)', border: '1px solid var(--border)', height: '100%' }}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-3 mb-2">
        <div>
          <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
            Yield Prediction Accuracy · Last 14 Days
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 11, margin: '3px 0 0' }}>
            Model drift alert when lines diverge by &gt;15pp
          </p>
        </div>
        <YieldLegend />
      </div>

      {/* Drift alert banner */}
      {hasDrift && (
        <div
          className="flex items-center gap-2 rounded-lg px-3 py-2 mb-3 text-xs"
          style={{
            background: 'var(--danger-dim)',
            border: '1px solid var(--danger)',
            color: 'var(--danger)',
            fontFamily: 'var(--font-mono)',
          }}
        >
          <AlertTriangle size={13} />
          Model drift detected on {driftDate} — actual yield fell 17.8pp below prediction.
        </div>
      )}

      {/* Chart */}
      <ResponsiveContainer width="100%" height={220}>
        <AreaChart data={YIELD_DATA} margin={{ top: 8, right: 8, bottom: 0, left: -10 }}>
          <defs>
            <linearGradient id="actualAreaFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--teal)" stopOpacity={0.18} />
              <stop offset="100%" stopColor="var(--teal)" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid
            strokeDasharray="3 3"
            stroke="var(--border-dim)"
            vertical={false}
          />

          <XAxis
            dataKey="date"
            tick={{ fill: 'var(--text-muted)', fontSize: 10, fontFamily: 'DM Mono, monospace' }}
            tickLine={false}
            axisLine={false}
            interval={1}
          />

          <YAxis
            domain={[62, 92]}
            tick={{ fill: 'var(--text-muted)', fontSize: 10, fontFamily: 'DM Mono, monospace' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}%`}
          />

          <Tooltip content={<YieldTooltip />} />

          {/* Drift threshold reference line — sits at predicted − 15pp (≈71%) */}
          <ReferenceLine
            y={DRIFT_THRESHOLD_Y}
            stroke="var(--amber)"
            strokeDasharray="5 3"
            strokeWidth={1}
            label={{
              value: 'Drift Threshold',
              fill: 'var(--amber)',
              fontSize: 10,
              fontFamily: 'DM Mono, monospace',
              position: 'insideTopRight',
            }}
          />

          {/* Predicted — dashed teal, slightly transparent */}
          <Area
            type="monotone"
            dataKey="predicted"
            stroke="var(--teal-light)"
            strokeWidth={1.5}
            strokeDasharray="5 3"
            strokeOpacity={0.7}
            fill="none"
            dot={false}
            activeDot={{ r: 3, fill: 'var(--teal-light)' }}
          />

          {/* Actual — solid white with teal area fill below */}
          <Area
            type="monotone"
            dataKey="actual"
            stroke="var(--text-primary)"
            strokeWidth={2}
            fill="url(#actualAreaFill)"
            dot={false}
            activeDot={{ r: 3, fill: 'var(--text-primary)' }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}
