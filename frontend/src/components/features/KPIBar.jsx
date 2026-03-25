import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { TrendingUp, TrendingDown } from 'lucide-react'
import {
  BarChart, Bar,
  LineChart, Line,
  AreaChart, Area,
  ResponsiveContainer,
} from 'recharts'

/**
 * Weekly trailing sparkline data (last 7 days).
 * These represent the accumulating values leading up to the current day,
 * giving each KPI card a visual momentum/trend shape.
 */
const weeklyProcessed = [2450, 2680, 2820, 2730, 2950, 3010, 3080].map((v) => ({ v }))
const weeklyYield     = [85.8, 85.4, 84.9, 84.8, 84.5, 84.3, 84.3].map((v) => ({ v }))
const weeklyCarbon    = [1820, 1980, 2100, 2150, 2200, 2300, 2347].map((v) => ({ v }))
const weeklyEPR       = [1, 2, 3, 4, 5, 7, 8].map((v) => ({ v }))

/** Tiny inline sparkline — no axes, no labels, pure shape signal */
function Sparkline({ data, type, color, gradId }) {
  const common = { data, margin: { top: 4, right: 0, bottom: 0, left: 0 } }

  if (type === 'bar') {
    return (
      <ResponsiveContainer width="100%" height={40}>
        <BarChart {...common}>
          <Bar dataKey="v" fill={color} radius={[2, 2, 0, 0]} isAnimationActive={false} />
        </BarChart>
      </ResponsiveContainer>
    )
  }

  if (type === 'area') {
    return (
      <ResponsiveContainer width="100%" height={40}>
        <AreaChart {...common}>
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.45} />
              <stop offset="100%" stopColor={color} stopOpacity={0.04} />
            </linearGradient>
          </defs>
          <Area
            dataKey="v"
            stroke={color}
            strokeWidth={1.5}
            fill={`url(#${gradId})`}
            dot={false}
            isAnimationActive={false}
          />
        </AreaChart>
      </ResponsiveContainer>
    )
  }

  // line and step both use LineChart
  return (
    <ResponsiveContainer width="100%" height={40}>
      <LineChart {...common}>
        <Line
          dataKey="v"
          stroke={color}
          strokeWidth={1.5}
          dot={false}
          type={type === 'step' ? 'stepAfter' : 'monotone'}
          isAnimationActive={false}
        />
      </LineChart>
    </ResponsiveContainer>
  )
}

/**
 * Single KPI card with sparkline.
 * Flash animation is triggered when the parent Dashboard fires a live-data tick
 * for this card index, simulating real-time data refresh.
 */
function KPICardSpark({ card, cardIdx, flashIdx, flashKey }) {
  const [isFlashing, setIsFlashing] = useState(false)

  // Only respond when flashKey increments AND our index matches
  useEffect(() => {
    if (flashKey > 0 && flashIdx === cardIdx) {
      setIsFlashing(true)
      const t = setTimeout(() => setIsFlashing(false), 800)
      return () => clearTimeout(t)
    }
  }, [flashKey]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35, delay: cardIdx * 0.05 }}
      className="rounded-xl p-5 flex flex-col justify-between"
      style={{
        background: isFlashing ? 'var(--amber-dim)' : 'var(--card)',
        border: '1px solid var(--border)',
        borderLeft: '4px solid var(--teal)',
        transition: 'background 0.8s ease, box-shadow 0.2s ease',
        minHeight: 160,
      }}
      onMouseEnter={(e) => {
        e.currentTarget.style.boxShadow = 'var(--shadow-teal)'
      }}
      onMouseLeave={(e) => {
        e.currentTarget.style.boxShadow = ''
      }}
    >
      {/* Label + trend row */}
      <div className="flex items-start justify-between gap-2 mb-2">
        <p style={{
          color: 'var(--text-secondary)',
          fontSize: 11,
          fontFamily: 'var(--font-mono)',
          textTransform: 'uppercase',
          letterSpacing: '0.06em',
          margin: 0,
          lineHeight: 1.4,
          flex: 1,
        }}>
          {card.label}
        </p>

        {card.delta != null && (
          <span
            className="flex items-center gap-1 text-xs shrink-0"
            style={{ color: card.deltaPositive ? 'var(--success)' : 'var(--danger)', fontFamily: 'var(--font-mono)' }}
          >
            {card.deltaPositive ? <TrendingUp size={11} /> : <TrendingDown size={11} />}
            {card.delta}%
          </span>
        )}

        {card.deltaText && (
          <span
            className="text-xs shrink-0 rounded px-1.5 py-0.5"
            style={{ color: 'var(--success)', background: 'var(--success-dim)', fontFamily: 'var(--font-mono)' }}
          >
            {card.deltaText}
          </span>
        )}
      </div>

      {/* Primary value */}
      <div className="flex items-baseline gap-1.5">
        <span style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 30,
          fontWeight: 900,
          color: 'var(--text-primary)',
          letterSpacing: '-1px',
          lineHeight: 1,
        }}>
          {card.value}
        </span>
        <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{card.unit}</span>
      </div>

      {card.sub && (
        <p style={{ color: 'var(--text-muted)', fontSize: 11, margin: '4px 0 0' }}>{card.sub}</p>
      )}

      {/* Sparkline — gives each card its own shape */}
      <div style={{ marginTop: 8 }}>
        <Sparkline
          data={card.sparkData}
          type={card.sparkType}
          color={card.sparkColor}
          gradId={`kpi-grad-${cardIdx}`}
        />
      </div>
    </motion.div>
  )
}

/**
 * KPIBar — four metric cards in a responsive horizontal row.
 *
 * @param {number} flashIdx  Which card index (0–3) should flash
 * @param {number} flashKey  Increment this from parent to trigger a flash cycle
 */
export default function KPIBar({ flashIdx = -1, flashKey = 0 }) {
  const cards = [
    {
      label: 'Material Processed · This Month',
      value: '3,080',
      unit: 'kg',
      delta: 12,
      deltaPositive: true,
      sparkData: weeklyProcessed,
      sparkType: 'bar',
      sparkColor: 'var(--teal-light)',
    },
    {
      label: 'Overall Yield Rate',
      value: '84.3',
      unit: '%',
      delta: 1.2,
      // Lower yield is bad — deltaPositive false means red arrow
      deltaPositive: false,
      sparkData: weeklyYield,
      sparkType: 'line',
      sparkColor: 'var(--blue)',
    },
    {
      label: 'Carbon Avoided · This Month',
      value: '2,347',
      unit: 'kg CO₂',
      delta: 8,
      deltaPositive: true,
      sub: '≈ planting 117 trees',
      sparkData: weeklyCarbon,
      sparkType: 'area',
      sparkColor: 'var(--teal-light)',
    },
    {
      label: 'EPR Tonnage Verified',
      value: '8',
      unit: 'Passports',
      sub: '2,156 kg certified',
      deltaText: 'On track',
      sparkData: weeklyEPR,
      sparkType: 'step',
      sparkColor: 'var(--success)',
    },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card, i) => (
        <KPICardSpark
          key={card.label}
          card={card}
          cardIdx={i}
          flashIdx={flashIdx}
          flashKey={flashKey}
        />
      ))}
    </div>
  )
}
