import { useEffect, useRef, useState } from 'react'
import { plotlySankeyData } from '../../data/sankey.js'
import Skeleton from '../ui/Skeleton.jsx'

/**
 * Plotly Sankey diagram — the centerpiece material flow visual.
 * Loaded dynamically to avoid blocking initial render.
 */
export default function SankeyDiagram() {
  const containerRef = useRef(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    let cancelled = false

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
            margin: { t: 20, b: 10, l: 10, r: 10 },
            font: {
              family: 'DM Sans, system-ui, sans-serif',
              color: '#8899AA',
              size: 11,
            },
          },
          {
            responsive: true,
            displayModeBar: false,
            scrollZoom: false,
          }
        )
        if (!cancelled) setLoading(false)
      } catch (err) {
        if (!cancelled) {
          setError('Could not load flow diagram.')
          setLoading(false)
        }
      }
    }

    renderSankey()
    return () => { cancelled = true }
  }, [])

  if (error) {
    return (
      <div className="flex items-center justify-center h-64 rounded-xl" style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text-muted)', fontSize: 13 }}>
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
    <div className="relative w-full rounded-xl overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)', minHeight: 380 }}>
      {loading && (
        <div className="absolute inset-0 flex flex-col gap-3 p-5">
          <Skeleton className="h-5 w-48" />
          <Skeleton style={{ height: '80%', width: '100%', opacity: 0.6 }} />
        </div>
      )}
      <div
        ref={containerRef}
        style={{ width: '100%', minHeight: 380, opacity: loading ? 0 : 1, transition: 'opacity 0.3s' }}
      />
    </div>
  )
}
