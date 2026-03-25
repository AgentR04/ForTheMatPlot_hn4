import { useState, useMemo } from 'react'
import { TrendingUp, TrendingDown, Minus, ChevronUp, ChevronDown, AlertTriangle, CheckCircle2 } from 'lucide-react'
import { batches } from '../../data/batches.js'
import { vendors, vendorTrustColor } from '../../data/vendors.js'

/**
 * Derive this month's per-vendor stats entirely from the dummy data files.
 * No external data source — all computed from batches + vendors arrays.
 */
function buildVendorStats() {
  return vendors.map((v) => {
    const vBatches = batches.filter((b) => b.vendor_id === v.vendor_id)

    // Total volume = all intake_weight recorded this vendor (active + dispatched)
    const totalVolume = vBatches.reduce((acc, b) => acc + b.intake_weight, 0)

    // Average yield: prefer completed (yield_actual), fall back to predicted
    const withActual = vBatches.filter((b) => b.yield_actual != null)
    const withPredicted = vBatches.filter((b) => b.yield_predicted != null)
    let avgYield = null
    if (withActual.length > 0) {
      avgYield = withActual.reduce((acc, b) => acc + b.yield_actual, 0) / withActual.length
    } else if (withPredicted.length > 0) {
      avgYield = withPredicted.reduce((acc, b) => acc + b.yield_predicted, 0) / withPredicted.length
    }

    // Anomaly count for this vendor's batches
    const anomalyCount = vBatches.filter((b) => b.anomaly_flag).length

    // Trend heuristic: compare on_time_pct and contamination_pct against thresholds
    // High on_time (≥90%) + low contamination (<4%) = up; low on_time (<75%) OR high contam (>10%) = down
    const trend =
      v.on_time_pct >= 90 && v.avg_contamination_pct < 4
        ? 'up'
        : v.on_time_pct < 75 || v.avg_contamination_pct > 10
        ? 'down'
        : 'neutral'

    return {
      vendor_id: v.vendor_id,
      name: v.name,
      totalVolume,
      avgYield: avgYield != null ? parseFloat(avgYield.toFixed(1)) : null,
      trust: v.trust_score,
      anomalyCount,
      trend,
    }
  })
}

const VENDOR_STATS = buildVendorStats()

const COLUMNS = [
  { key: 'name',        label: 'Vendor',    align: 'left' },
  { key: 'totalVolume', label: 'Volume',    align: 'right' },
  { key: 'avgYield',    label: 'Avg Yield', align: 'right' },
  { key: 'trust',       label: 'Trust',     align: 'right' },
  { key: 'anomalyCount',label: 'Anomalies', align: 'center' },
  { key: 'trend',       label: 'Trend',     align: 'center' },
]

function TrustDot({ score }) {
  return (
    <span className="inline-flex items-center gap-1.5" style={{ fontFamily: 'var(--font-mono)' }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: vendorTrustColor(score), display: 'inline-block', flexShrink: 0 }} />
      <span style={{ color: vendorTrustColor(score), fontSize: 12 }}>{score}</span>
    </span>
  )
}

function TrendIcon({ trend }) {
  if (trend === 'up')      return <TrendingUp  size={13} style={{ color: 'var(--success)' }} />
  if (trend === 'down')    return <TrendingDown size={13} style={{ color: 'var(--danger)'  }} />
  return <Minus size={13} style={{ color: 'var(--text-muted)' }} />
}

function SortIndicator({ col, sortBy, sortDir }) {
  if (sortBy !== col) return <span style={{ color: 'var(--text-muted)', fontSize: 9, marginLeft: 2 }}>⇅</span>
  return sortDir === 'desc'
    ? <ChevronDown size={11} style={{ marginLeft: 2 }} />
    : <ChevronUp   size={11} style={{ marginLeft: 2 }} />
}

/**
 * VendorScorecard — custom styled sortable table, no external table library.
 * Click any column header to sort; click again to reverse direction.
 * Occupies the right 6 of 12 grid columns on the Dashboard.
 */
export default function VendorScorecard() {
  const [sortBy,  setSortBy]  = useState('totalVolume')
  const [sortDir, setSortDir] = useState('desc')

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'))
    } else {
      setSortBy(col)
      setSortDir('desc')
    }
  }

  const sortedRows = useMemo(() => {
    return [...VENDOR_STATS].sort((a, b) => {
      const av = a[sortBy]
      const bv = b[sortBy]
      // Handle string sort (vendor name)
      if (typeof av === 'string') {
        const cmp = av.localeCompare(bv)
        return sortDir === 'desc' ? -cmp : cmp
      }
      // Handle null values — push to bottom
      if (av == null) return 1
      if (bv == null) return -1
      // Handle trend — custom order: up > neutral > down
      if (sortBy === 'trend') {
        const order = { up: 2, neutral: 1, down: 0 }
        const cmp = order[av] - order[bv]
        return sortDir === 'desc' ? -cmp : cmp
      }
      const cmp = av - bv
      return sortDir === 'desc' ? -cmp : cmp
    })
  }, [sortBy, sortDir])

  return (
    <div
      className="rounded-2xl flex flex-col"
      style={{ background: 'var(--card)', border: '1px solid var(--border)', height: '100%', overflow: 'hidden' }}
    >
      {/* Header */}
      <div className="px-4 pt-4 pb-3" style={{ borderBottom: '1px solid var(--border-dim)' }}>
        <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
          Vendor Performance · This Month
        </h3>
        <p style={{ color: 'var(--text-muted)', fontSize: 11, margin: '3px 0 0' }}>
          Click column headers to sort
        </p>
      </div>

      {/* Table */}
      <div style={{ overflowX: 'auto', flex: 1 }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  onClick={() => handleSort(col.key)}
                  style={{
                    padding: '9px 12px',
                    textAlign: col.align,
                    color: sortBy === col.key ? 'var(--teal-light)' : 'var(--text-muted)',
                    fontFamily: 'var(--font-mono)',
                    fontSize: 10,
                    fontWeight: 500,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    cursor: 'pointer',
                    userSelect: 'none',
                    whiteSpace: 'nowrap',
                    transition: 'color 0.15s',
                  }}
                >
                  <span className="inline-flex items-center">
                    {col.label}
                    <SortIndicator col={col.key} sortBy={sortBy} sortDir={sortDir} />
                  </span>
                </th>
              ))}
            </tr>
          </thead>

          <tbody>
            {sortedRows.map((row, i) => {
              const isEven = i % 2 === 0
              return (
                <tr
                  key={row.vendor_id}
                  style={{
                    background: isEven ? 'transparent' : 'rgba(255,255,255,0.018)',
                    borderBottom: '1px solid var(--border-dim)',
                    transition: 'background 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.background = 'rgba(10,126,110,0.07)'
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.background = isEven ? 'transparent' : 'rgba(255,255,255,0.018)'
                  }}
                >
                  {/* Vendor name */}
                  <td style={{ padding: '9px 12px', color: 'var(--text-primary)', fontWeight: 500 }}>
                    {row.name}
                  </td>

                  {/* Volume */}
                  <td style={{ padding: '9px 12px', textAlign: 'right', fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)' }}>
                    {row.totalVolume.toLocaleString('en-IN')} kg
                  </td>

                  {/* Avg Yield */}
                  <td style={{ padding: '9px 12px', textAlign: 'right', fontFamily: 'var(--font-mono)' }}>
                    {row.avgYield != null ? (
                      <span style={{ color: row.avgYield >= 82 ? 'var(--success)' : row.avgYield >= 70 ? 'var(--amber)' : 'var(--danger)' }}>
                        {row.avgYield.toFixed(1)}%
                      </span>
                    ) : (
                      <span style={{ color: 'var(--text-muted)' }}>—</span>
                    )}
                  </td>

                  {/* Trust */}
                  <td style={{ padding: '9px 12px', textAlign: 'right' }}>
                    <TrustDot score={row.trust} />
                  </td>

                  {/* Anomalies */}
                  <td style={{ padding: '9px 12px', textAlign: 'center' }}>
                    {row.anomalyCount > 0 ? (
                      <span
                        className="inline-flex items-center gap-1 rounded px-1.5 py-0.5 text-xs"
                        style={{ background: 'var(--danger-dim)', color: 'var(--danger)', fontFamily: 'var(--font-mono)' }}
                      >
                        <AlertTriangle size={9} />
                        {row.anomalyCount}
                      </span>
                    ) : (
                      <span
                        className="inline-flex items-center gap-1 text-xs"
                        style={{ color: 'var(--success)', fontFamily: 'var(--font-mono)' }}
                      >
                        <CheckCircle2 size={10} /> Clean
                      </span>
                    )}
                  </td>

                  {/* Trend */}
                  <td style={{ padding: '9px 12px', textAlign: 'center' }}>
                    <TrendIcon trend={row.trend} />
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}
