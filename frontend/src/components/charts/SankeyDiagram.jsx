import { useEffect, useRef, useState } from 'react'
import { plotlySankeyData } from '../../data/sankey.js'
import Skeleton from '../ui/Skeleton.jsx'
import { useTheme } from '../../context/ThemeContext.jsx'

/** Legend dot for a node group category */
function LegendDot({ color, label }) {
  return (
    <span className="inline-flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
      <span style={{ width: 8, height: 8, borderRadius: '50%', background: color, display: 'inline-block', flexShrink: 0 }} />
      {label}
    </span>
  )
}

/**
 * SankeyDiagram — Plotly.js sankey chart showing the full material flow.
 * This is the centrepiece visual of the Plant Manager Dashboard.
 *
 * Self-contained: includes its own title row, node-group legend, and subtitle.
 * Loaded dynamically to avoid blocking initial render.
 * Uses ResizeObserver so the chart fills its container on window resize.
 */
export default function SankeyDiagram() {
  const containerRef = useRef(null)
  const [loading, setLoading]  = useState(true)
  const [error, setError]      = useState(null)
  const { isDark } = useTheme()

  useEffect(() => {
    let cancelled = false
    let observer  = null

    const renderSankey = async () => {
      try {
        const Plotly = await import('plotly.js-dist-min')
        if (cancelled || !containerRef.current) return

        await Plotly.newPlot(
          containerRef.current,
          [plotlySankeyData],
          {
            paper_bgcolor: 'transparent',
            plot_bgcolor:  'transparent',
            margin: { t: 16, b: 8, l: 8, r: 8 },
            font: {
              family: 'DM Mono, ui-monospace, monospace',
              color: isDark ? '#94A3B8' : '#475569',
              size: 11,
            },
          },
          {
            responsive: true,
            displayModeBar: false,
            scrollZoom: false,
          }
        )

        // Keep chart sized to container whenever the element resizes
        observer = new ResizeObserver(() => {
          if (containerRef.current) {
            Plotly.Plots.resize(containerRef.current)
          }
        })
        observer.observe(containerRef.current)

        if (!cancelled) setLoading(false)
      } catch (err) {
        if (!cancelled) {
          setError('Could not load flow diagram.')
          setLoading(false)
        }
      }
    }

    renderSankey()

    return () => {
      cancelled = true
      if (observer) observer.disconnect()
    }
  }, [isDark])

  if (error) {
    return (
      <div
        className="flex items-center justify-center h-64 rounded-2xl"
        style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: 13 }}
      >
        {error}
        <button
          className="ml-3 text-xs underline"
          style={{ color: 'var(--teal-light)', background: 'none', border: 'none', cursor: 'pointer' }}
          onClick={() => { setError(null); setLoading(true) }}
        >
          Retry
        </button>
      </div>
    )
  }

  return (
    <div
      className="rounded-2xl flex flex-col"
      style={{ background: 'var(--card)', border: '1px solid var(--teal-dim)', height: '100%' }}
    >
      {/* Title row */}
      <div className="px-4 pt-4 pb-2" style={{ borderBottom: '1px solid var(--border-dim)' }}>
        <div className="flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-2">
              <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
                Material Flow · Live
              </h3>
              {/* Live indicator pulse */}
              <span className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--success)', fontFamily: 'var(--font-mono)' }}>
                <span className="animate-pulse" style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />
                LIVE
              </span>
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 11, margin: '2px 0 0' }}>
              Drag nodes to rearrange. Hover for weight details.
            </p>
          </div>

          {/* Node-group legend */}
          <div className="flex items-center gap-4 flex-wrap">
            <LegendDot color="var(--teal-light)"  label="Vendor" />
            <LegendDot color="var(--navy)"       label="Processing" />
            <LegendDot color="var(--success)"     label="Output" />
            <LegendDot color="var(--danger)"      label="Waste" />
          </div>
        </div>
      </div>

      {/* Plotly canvas area */}
      <div className="relative flex-1" style={{ minHeight: 360 }}>
        {loading && (
          <div className="absolute inset-0 flex flex-col gap-3 p-5">
            <Skeleton className="h-5 w-48" />
            <Skeleton style={{ height: '80%', width: '100%', opacity: 0.5 }} />
          </div>
        )}
        <div
          ref={containerRef}
          style={{ width: '100%', height: '100%', minHeight: 360, opacity: loading ? 0 : 1, transition: 'opacity 0.3s' }}
        />
      </div>
    </div>
  )
}
