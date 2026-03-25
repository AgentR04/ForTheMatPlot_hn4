import { useState, useEffect, useCallback, useRef } from 'react'
import { RefreshCw } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import KPIBar from '../components/features/KPIBar.jsx'
import SankeyDiagram from '../components/charts/SankeyDiagram.jsx'
import BatchList from '../components/features/BatchList.jsx'
import YieldChart from '../components/charts/YieldChart.jsx'
import VendorScorecard from '../components/features/VendorScorecard.jsx'

/**
 * Plant Manager Dashboard — the primary data-rich view.
 *
 * Layout (12-column CSS grid):
 *   Row 1: KPIBar (full 12 cols)
 *   Row 2: SankeyDiagram (8 cols) + BatchList (4 cols)
 *   Row 3: YieldChart (6 cols) + VendorScorecard (6 cols)
 *
 * Live simulation: every 30 seconds, a random KPI card flashes yellow→normal
 * (800ms transition) to signal a simulated real-time data refresh.
 */
export default function Dashboard() {
  const [lastUpdated, setLastUpdated] = useState(() => new Date())
  const [flashIdx,    setFlashIdx]    = useState(-1)
  const [flashKey,    setFlashKey]    = useState(0)
  const [isRefreshing, setIsRefreshing] = useState(false)
  const flashClearRef = useRef(null)

  // ─── Live simulation — fires every 30 seconds ─────────────────────────────
  useEffect(() => {
    const interval = setInterval(() => {
      const idx = Math.floor(Math.random() * 4)
      setFlashIdx(idx)
      setFlashKey((k) => k + 1)
      setLastUpdated(new Date())
    }, 30_000)
    return () => clearInterval(interval)
  }, [])

  // ─── Manual refresh button ─────────────────────────────────────────────────
  const handleRefresh = useCallback(() => {
    if (isRefreshing) return
    setIsRefreshing(true)
    const idx = Math.floor(Math.random() * 4)
    setFlashIdx(idx)
    setFlashKey((k) => k + 1)
    setLastUpdated(new Date())
    // Simulate a brief loading state
    clearTimeout(flashClearRef.current)
    flashClearRef.current = setTimeout(() => setIsRefreshing(false), 800)
  }, [isRefreshing])

  const formattedTime = lastUpdated.toLocaleTimeString('en-IN', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: true,
  })

  return (
    <PageWrapper>
      {/* ── Page header ──────────────────────────────────────────────────────── */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-primary)', fontSize: 22, fontWeight: 600, margin: 0, letterSpacing: '-0.3px' }}>
            Operations Overview
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)', margin: '4px 0 0' }}>
            Last updated: {formattedTime}
          </p>
        </div>
        <button
          onClick={handleRefresh}
          className="flex items-center gap-2 rounded-xl px-4 py-2 text-sm"
          style={{
            background: 'var(--teal-dim)',
            border: '1px solid rgba(10,126,110,0.3)',
            color: 'var(--teal-light)',
            cursor: 'pointer',
            fontFamily: 'var(--font-sans)',
          }}
        >
          <RefreshCw size={13} className={isRefreshing ? 'animate-spin' : ''} />
          Refresh
        </button>
      </div>

      {/* ── Row 1: KPI header bar ─────────────────────────────────────────────── */}
      <div className="mb-6">
        <KPIBar flashIdx={flashIdx} flashKey={flashKey} />
      </div>

      {/* ── Row 2: Sankey (8 cols) + BatchList (4 cols) ──────────────────────── */}
      <div className="grid lg:grid-cols-12 gap-5 mb-5" style={{ minHeight: 460 }}>
        <div className="lg:col-span-8">
          <SankeyDiagram />
        </div>
        <div className="lg:col-span-4">
          <BatchList />
        </div>
      </div>

      {/* ── Row 3: YieldChart (6 cols) + VendorScorecard (6 cols) ────────────── */}
      <div className="grid lg:grid-cols-2 gap-5" style={{ minHeight: 320 }}>
        <YieldChart />
        <VendorScorecard />
      </div>
    </PageWrapper>
  )
}
