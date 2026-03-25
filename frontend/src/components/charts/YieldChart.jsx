import { useMemo } from 'react'
import { AlertTriangle, CheckCircle2 } from 'lucide-react'
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts'

/**
 * 14-day yield data — expected (forecast) vs what the plant actually recovered.
 * Mar 22 is an outlier for demo storytelling (large gap).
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
  { date: 'Mar 22', predicted: 86.0, actual: 68.2 },
  { date: 'Mar 23', predicted: 84.0, actual: 83.8 },
  { date: 'Mar 24', predicted: 85.0, actual: 84.6 },
]

/** Treat within 5 points as “close to forecast” for a simple headline */
const CLOSE_THRESHOLD = 5
/** Days this far apart get called out in copy */
const ATTENTION_THRESHOLD = 15

function YieldTooltip({ active, payload, label }) {
  if (!active || !payload || !payload.length) return null

  const pred = payload.find((p) => p.dataKey === 'predicted')?.value
  const actual = payload.find((p) => p.dataKey === 'actual')?.value
  const gap = pred != null && actual != null ? Math.abs(pred - actual) : null
  const needsAttention = gap != null && gap > ATTENTION_THRESHOLD

  return (
    <div
      style={{
        background: 'var(--card)',
        border: `1px solid ${needsAttention ? 'var(--amber)' : 'var(--border)'}`,
        borderRadius: 8,
        padding: '10px 14px',
        minWidth: 168,
      }}
    >
      <p style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)', fontSize: 11, margin: '0 0 8px' }}>
        {label}
      </p>
      {pred != null && (
        <p style={{ color: 'var(--teal-light)', fontSize: 12, margin: '2px 0', fontFamily: 'var(--font-mono)' }}>
          Expected: {pred.toFixed(1)}%
        </p>
      )}
      {actual != null && (
        <p style={{ color: 'var(--text-primary)', fontSize: 12, margin: '2px 0', fontFamily: 'var(--font-mono)' }}>
          Actual: {actual.toFixed(1)}%
        </p>
      )}
      {gap != null && (
        <p
          style={{
            color: needsAttention ? 'var(--amber)' : 'var(--text-muted)',
            fontSize: 11,
            margin: '8px 0 0',
            lineHeight: 1.45,
          }}
        >
          {needsAttention
            ? `Unusually far apart (${gap.toFixed(1)} points on the scale). Worth a quick look at that day.`
            : `Within a normal range (${gap.toFixed(1)} points difference).`}
        </p>
      )}
    </div>
  )
}

function YieldLegend() {
  return (
    <div className="flex items-center gap-5 text-xs" style={{ fontFamily: 'var(--font-mono)' }}>
      <span className="flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
        <span
          style={{
            display: 'inline-block',
            width: 20,
            height: 2,
            opacity: 0.75,
            borderTop: '2px dashed var(--teal-light)',
            verticalAlign: 'middle',
          }}
        />
        Expected
      </span>
      <span className="flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
        <span style={{ display: 'inline-block', width: 20, height: 3, background: 'var(--text-primary)', verticalAlign: 'middle', borderRadius: 1 }} />
        Actual
      </span>
    </div>
  )
}

/**
 * YieldChart — compares daily “what we thought we’d get” vs “what we got”.
 * Copy avoids ML jargon; chart stays a simple two-line read.
 */
export default function YieldChart() {
  const summary = useMemo(() => {
    let closeDays = 0
    let worst = null
    for (const d of YIELD_DATA) {
      if (d.actual == null) continue
      const gap = Math.abs(d.predicted - d.actual)
      if (gap <= CLOSE_THRESHOLD) closeDays += 1
      if (!worst || gap > worst.gap) worst = { date: d.date, gap, predicted: d.predicted, actual: d.actual }
    }
    const attentionDays = YIELD_DATA.filter(
      (d) => d.actual != null && Math.abs(d.predicted - d.actual) > ATTENTION_THRESHOLD
    )
    return {
      closeDays,
      total: YIELD_DATA.length,
      worst,
      attentionDays,
    }
  }, [])

  const hasAttention = summary.attentionDays.length > 0

  return (
    <div
      className="rounded-2xl p-4"
      style={{ background: 'var(--card)', border: '1px solid var(--border)', height: '100%' }}
    >
      <div className="flex items-start justify-between gap-3 mb-2 flex-wrap">
        <div style={{ minWidth: 200, flex: '1 1 220px' }}>
          <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
            Recovery: expected vs actual · last 14 days
          </h3>
          <p style={{ color: 'var(--text-muted)', fontSize: 11, margin: '6px 0 0', lineHeight: 1.5 }}>
            The dashed line is what we planned to recover from incoming material; the solid line and shaded area show what the plant really achieved. When the two hug each other, operations are running as expected.
          </p>
        </div>
        <YieldLegend />
      </div>

      {/* Plain-language headline */}
      <div
        className="flex items-start gap-2 rounded-xl px-3 py-2.5 mb-3"
        style={{
          background: hasAttention ? 'var(--amber-dim)' : 'var(--success-dim)',
          border: `1px solid ${hasAttention ? 'var(--amber)' : 'var(--success)'}`,
        }}
      >
        {hasAttention ? (
          <AlertTriangle size={16} style={{ color: 'var(--amber)', flexShrink: 0, marginTop: 1 }} />
        ) : (
          <CheckCircle2 size={16} style={{ color: 'var(--success)', flexShrink: 0, marginTop: 1 }} />
        )}
        <div>
          <p style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 600, margin: 0, lineHeight: 1.45 }}>
            {summary.closeDays} of {summary.total} days within about {CLOSE_THRESHOLD} percentage points of the daily forecast
            {!hasAttention && ' — overall, a steady two weeks.'}
          </p>
          {hasAttention && summary.worst && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 11, margin: '6px 0 0', lineHeight: 1.5 }}>
              The largest gap was on {summary.worst.date}: we expected about {summary.worst.predicted.toFixed(0)}% recovery but recorded about {summary.worst.actual.toFixed(0)}%.
              Check that day’s feed quality, downtime, or weighbridge readings — not a “model” issue, just operations data to verify.
            </p>
          )}
        </div>
      </div>

      <ResponsiveContainer width="100%" height={240}>
        <AreaChart data={YIELD_DATA} margin={{ top: 10, right: 10, bottom: 4, left: -8 }}>
          <defs>
            <linearGradient id="yieldActualFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--teal)" stopOpacity={0.2} />
              <stop offset="100%" stopColor="var(--teal)" stopOpacity={0.02} />
            </linearGradient>
          </defs>

          <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" vertical={false} />

          <XAxis
            dataKey="date"
            tick={{ fill: 'var(--text-muted)', fontSize: 10, fontFamily: 'DM Mono, monospace' }}
            tickLine={false}
            axisLine={false}
            interval={1}
          />

          <YAxis
            domain={[60, 92]}
            tick={{ fill: 'var(--text-muted)', fontSize: 10, fontFamily: 'DM Mono, monospace' }}
            tickLine={false}
            axisLine={false}
            tickFormatter={(v) => `${v}%`}
            width={36}
          />

          <Tooltip content={<YieldTooltip />} />

          <Area
            type="monotone"
            dataKey="predicted"
            stroke="var(--teal-light)"
            strokeWidth={1.5}
            strokeDasharray="6 4"
            strokeOpacity={0.85}
            fill="none"
            dot={false}
            activeDot={{ r: 4, fill: 'var(--teal-light)', stroke: 'var(--card)', strokeWidth: 2 }}
          />

          <Area
            type="monotone"
            dataKey="actual"
            stroke="var(--text-primary)"
            strokeWidth={2.2}
            fill="url(#yieldActualFill)"
            dot={(props) => {
              const { cx, cy, payload } = props
              if (payload?.actual == null) return null
              const gap = Math.abs(payload.predicted - payload.actual)
              if (gap <= ATTENTION_THRESHOLD) return null
              return (
                <circle
                  cx={cx}
                  cy={cy}
                  r={5}
                  fill="var(--amber)"
                  stroke="var(--card)"
                  strokeWidth={2}
                />
              )
            }}
            activeDot={{ r: 5, fill: 'var(--text-primary)', stroke: 'var(--card)', strokeWidth: 2 }}
          />
        </AreaChart>
      </ResponsiveContainer>

      <p style={{ color: 'var(--text-muted)', fontSize: 10, margin: '10px 0 0', lineHeight: 1.45, fontFamily: 'var(--font-mono)' }}>
        Orange dots mark days where actual recovery differed from the daily forecast by more than {ATTENTION_THRESHOLD} percentage points.
      </p>
    </div>
  )
}
