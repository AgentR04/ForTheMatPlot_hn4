import { motion } from 'framer-motion'
import { TrendingUp, TrendingDown, Minus } from 'lucide-react'
import Card from '../ui/Card.jsx'

/**
 * @param {string}   label         - Metric name
 * @param {string}   value         - Primary value to display
 * @param {string}   [unit]        - Optional unit suffix
 * @param {number}   [delta]       - % change vs prior period
 * @param {string}   [sub]         - Secondary descriptor line
 * @param {React.ElementType} [icon]
 * @param {string}   [iconColor]
 */
export default function KPICard({ label, value, unit, delta, sub, icon: Icon, iconColor }) {
  const up = delta > 0
  const neutral = delta === 0 || delta == null
  const TrendIcon = neutral ? Minus : up ? TrendingUp : TrendingDown
  const trendColor = neutral ? 'var(--text-muted)' : up ? 'var(--success)' : 'var(--danger)'

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
    >
      <Card className="p-5">
        <div className="flex items-start justify-between mb-3">
          <span style={{ color: 'var(--text-secondary)', fontSize: 12, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em' }}>
            {label}
          </span>
          {Icon && (
            <div className="p-2 rounded-lg" style={{ background: 'var(--teal-dim)' }}>
              <Icon size={14} style={{ color: iconColor ?? 'var(--teal-light)' }} />
            </div>
          )}
        </div>

        <div className="flex items-baseline gap-1.5 mb-2">
          <span style={{ fontFamily: 'var(--font-serif)', fontSize: 32, fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-1px', lineHeight: 1 }}>
            {value}
          </span>
          {unit && (
            <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{unit}</span>
          )}
        </div>

        <div className="flex items-center gap-2">
          {delta != null && (
            <span className="flex items-center gap-1 text-xs" style={{ color: trendColor }}>
              <TrendIcon size={11} />
              {Math.abs(delta)}%
            </span>
          )}
          {sub && (
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{sub}</span>
          )}
        </div>
      </Card>
    </motion.div>
  )
}
