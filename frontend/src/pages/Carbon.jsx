import { useState, useCallback } from 'react'
import { motion } from 'framer-motion'
import {
  AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer,
  CartesianGrid, ReferenceLine,
} from 'recharts'
import { Leaf, TreePine, Car, Smartphone, RefreshCw } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Button from '../components/ui/Button.jsx'
import { useCarbon } from '../hooks/useCarbon.js'
import { useCountUp } from '../hooks/useCountUp.js'
import { fmtNumber } from '../utils/formatters.js'
import { dailyCarbonTrend, dailyAvgCarbon } from '../data/carbon.js'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '8px 12px',
      }}
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginBottom: 4 }}>{label}</p>
      <p style={{ color: 'var(--teal-light)', fontSize: 14, fontWeight: 700 }}>
        {payload[0].value.toLocaleString()} kg CO₂
      </p>
    </div>
  )
}

const equivMeta = [
  { key: 'trees', icon: TreePine, color: 'var(--success)', emoji: '🌳', label: 'trees for a year', sub: 'sequestering CO₂' },
  { key: 'km', icon: Car, color: 'var(--amber)', emoji: '🚗', label: 'km not driven', sub: 'in a petrol car' },
  { key: 'phones', icon: Smartphone, color: '#60A5FA', emoji: '📱', label: 'phones charged', sub: 'for a full year' },
]

/** Distinct hues per material for scanability in the breakdown table */
const materialAccent = {
  PET: { bar: '#22C55E', soft: 'rgba(34, 197, 94, 0.12)', border: '#22C55E' },
  HDPE: { bar: '#3B82F6', soft: 'rgba(59, 130, 246, 0.12)', border: '#3B82F6' },
  EWASTE: { bar: '#A855F7', soft: 'rgba(168, 85, 247, 0.14)', border: '#A855F7' },
  CARDBOARD: { bar: '#D97706', soft: 'rgba(217, 119, 6, 0.12)', border: '#D97706' },
  MIXED: { bar: '#14B8A6', soft: 'rgba(20, 184, 166, 0.12)', border: '#14B8A6' },
}

function accentForMaterial(name) {
  return materialAccent[name] ?? {
    bar: 'var(--teal)',
    soft: 'var(--teal-dim)',
    border: 'var(--teal-light)',
  }
}

const NARRATIVE_VARIANTS = [
  'Today, CIRCULENS-tracked facilities processed 94 kg of PET and 67 kg of HDPE, avoiding an estimated 264 kg of CO₂ equivalent. This is 14% above the 30-day daily average, driven by a high-yield batch from Rajan Traders (91% yield). At this rate, the facility is on track to exceed its monthly carbon target by approximately 180 kg.',
  'Facility operations today focused on 82 kg of MIXED material and 45 kg of PET, avoiding 198 kg of CO₂ equivalent. While slightly below the daily average, the MIXED batch from Mehta Scrap achieved an unexpected 78% yield — 7 points above baseline. Overall monthly progress remains strong.',
  'A productive day — 112 kg of PET and 38 kg of EWASTE were processed, resulting in 372 kg of CO₂ avoidance. The EWASTE batch contributed disproportionately due to its 4.5× emission factor. Cumulative monthly avoidance is now 8% ahead of the same period last year.',
]

export default function Carbon() {
  const { totalKg, totalTonnes, equivalents, monthTrend, byMaterial, ytd } = useCarbon()
  const materialCarbonTotal = byMaterial.reduce((a, x) => a + x.carbon_saved_kg, 0)
  const [heroCountValue, heroRef] = useCountUp(totalKg, 2000, 0)
  const [narrativeIdx, setNarrativeIdx] = useState(0)
  const [regenerating, setRegenerating] = useState(false)

  const handleRegenerate = useCallback(() => {
    setRegenerating(true)
    setTimeout(() => {
      setNarrativeIdx((prev) => (prev + 1) % NARRATIVE_VARIANTS.length)
      setRegenerating(false)
    }, 1200)
  }, [])

  return (
    <PageWrapper
      title="Carbon Impact"
      subtitle="CO₂ avoided by recycling vs virgin material production"
    >
      {/* 30-Day Daily Trend (above hero — swapped with carbon impact summary) */}
      <Card className="p-5 mb-8">
        <h3
          style={{
            color: 'var(--text-primary)',
            fontSize: 13,
            fontWeight: 600,
            marginBottom: 16,
          }}
        >
          Daily Carbon Avoidance · Last 30 Days
        </h3>
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={dailyCarbonTrend} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
            <defs>
              <linearGradient id="dailyCarbonGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="var(--success)" stopOpacity={0.4} />
                <stop offset="100%" stopColor="var(--success)" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" />
            <XAxis
              dataKey="date"
              tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
              axisLine={false}
              tickLine={false}
              interval={4}
            />
            <YAxis
              tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<CustomTooltip />} />
            <ReferenceLine
              y={dailyAvgCarbon}
              stroke="var(--text-muted)"
              strokeDasharray="6 4"
              label={{
                value: `Avg: ${dailyAvgCarbon} kg/day`,
                position: 'right',
                fill: 'var(--text-muted)',
                fontSize: 10,
                fontFamily: 'var(--font-mono)',
              }}
            />
            <Area
              type="monotone"
              dataKey="kg_saved"
              stroke="var(--success)"
              strokeWidth={2}
              fill="url(#dailyCarbonGrad)"
              dot={{ fill: 'var(--success)', r: 2.5, strokeWidth: 0 }}
              activeDot={{ r: 5, fill: 'var(--success)' }}
            />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      {/* Hero stat — full-width green-tinted card */}
      <div
        ref={heroRef}
        className="mb-8 py-12 px-6 rounded-2xl text-center"
        style={{
          background: 'linear-gradient(135deg, var(--success-dim) 0%, var(--teal-dim) 50%, transparent 100%)',
          border: '1px solid var(--success)',
        }}
      >
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          transition={{ duration: 0.5 }}
        >
          <p
            style={{
              color: 'var(--text-muted)',
              fontSize: 12,
              fontFamily: 'var(--font-mono)',
              textTransform: 'uppercase',
              letterSpacing: '0.08em',
              marginBottom: 8,
            }}
          >
            Avoided this month by CIRCULENS-tracked batches
          </p>
          <p
            style={{
              fontFamily: 'var(--font-serif)',
              fontSize: 72,
              fontWeight: 900,
              color: 'var(--success)',
              letterSpacing: '-3px',
              lineHeight: 1,
              margin: 0,
            }}
          >
            {fmtNumber(heroCountValue)}
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: 18, marginTop: 8 }}>
            kg CO₂
          </p>

          {/* Equivalents inline */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 mt-8">
            {equivMeta.map((e) => (
              <div
                key={e.key}
                className="flex items-center gap-2"
                style={{ color: 'var(--text-secondary)', fontSize: 14 }}
              >
                <span style={{ fontSize: 18 }}>{e.emoji}</span>
                <span>
                  Equivalent to{' '}
                  <strong style={{ color: e.color }}>
                    {fmtNumber(equivalents[e.key])}
                  </strong>{' '}
                  {e.label}
                </span>
              </div>
            ))}
          </div>
        </motion.div>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6 lg:items-stretch">
        {/* Material breakdown — stretches to match monthly + YTD column height */}
        <div className="lg:col-span-2 flex min-h-0 h-full">
          <Card className="p-5 flex flex-col flex-1 min-h-0 w-full">
            <h3
              style={{
                color: 'var(--text-primary)',
                fontSize: 13,
                fontWeight: 600,
                marginBottom: 16,
                flexShrink: 0,
              }}
            >
              Material Breakdown
            </h3>
            <div className="overflow-x-auto flex-1 min-h-0">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                    {['Material', 'kg Processed', 'Emission Factor', 'CO₂ Avoided', 'Contribution'].map((h) => (
                      <th
                        key={h}
                        className="px-3 py-2.5 text-left text-xs"
                        style={{
                          color: 'var(--text-muted)',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 500,
                          textTransform: 'uppercase',
                          letterSpacing: '0.05em',
                        }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {[...byMaterial]
                    .sort((a, b) => b.carbon_saved_kg - a.carbon_saved_kg)
                    .map((m) => {
                      const pct = ((m.carbon_saved_kg / materialCarbonTotal) * 100).toFixed(0)
                      const factor = (m.carbon_saved_kg / m.weight_kg).toFixed(2)
                      const ac = accentForMaterial(m.material)
                      return (
                        <tr
                          key={m.material}
                          style={{
                            borderBottom: '1px solid var(--border-dim)',
                            background: ac.soft,
                            boxShadow: `inset 3px 0 0 0 ${ac.border}`,
                          }}
                        >
                          <td className="px-3 py-3" style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="inline-block rounded-full shrink-0"
                                style={{ width: 8, height: 8, background: ac.bar }}
                                aria-hidden
                              />
                              {m.material}
                            </span>
                          </td>
                          <td className="px-3 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                            {fmtNumber(m.weight_kg)}
                          </td>
                          <td className="px-3 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-muted)' }}>
                            {factor}×
                          </td>
                          <td className="px-3 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: ac.bar, fontWeight: 600 }}>
                            {fmtNumber(Math.round(m.carbon_saved_kg))} kg
                          </td>
                          <td className="px-3 py-3" style={{ minWidth: 120 }}>
                            <div className="flex items-center gap-2">
                              <div
                                className="h-2 rounded-full flex-1 overflow-hidden"
                                style={{ background: 'var(--surface)' }}
                              >
                                <motion.div
                                  initial={{ width: 0 }}
                                  animate={{ width: `${pct}%` }}
                                  transition={{ duration: 0.8, delay: 0.2 }}
                                  className="h-full rounded-full"
                                  style={{ background: ac.bar }}
                                />
                              </div>
                              <span style={{ fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', minWidth: 28 }}>
                                {pct}%
                              </span>
                            </div>
                          </td>
                        </tr>
                      )
                    })}
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* YTD + Monthly trend */}
        <div className="flex flex-col gap-4 min-h-0">
          <Card className="p-5">
            <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
              Monthly Trend (kg CO₂)
            </h3>
            <ResponsiveContainer width="100%" height={160}>
              <AreaChart data={monthTrend} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
                <defs>
                  <linearGradient id="carbonGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--teal)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--teal)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <XAxis
                  dataKey="month"
                  tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="kg_saved"
                  stroke="var(--teal-light)"
                  strokeWidth={2}
                  fill="url(#carbonGrad)"
                  dot={{ fill: 'var(--teal-light)', r: 3, strokeWidth: 0 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Card>

          <Card className="p-5">
            <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
              YTD Progress
            </h3>
            <div className="flex items-end gap-2 mb-3">
              <span
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 28,
                  fontWeight: 900,
                  color: 'var(--teal-light)',
                }}
              >
                {fmtNumber(ytd.total_kg)}
              </span>
              <span style={{ color: 'var(--text-muted)', fontSize: 12, paddingBottom: 4 }}>
                / {fmtNumber(ytd.target_kg)} kg
              </span>
            </div>
            <div
              className="h-2 rounded-full overflow-hidden"
              style={{ background: 'var(--surface)' }}
            >
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${((ytd.total_kg / ytd.target_kg) * 100).toFixed(0)}%` }}
                transition={{ duration: 1 }}
                className="h-full rounded-full"
                style={{ background: ytd.on_track ? 'var(--success)' : 'var(--amber)' }}
              />
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 6 }}>
              {((ytd.total_kg / ytd.target_kg) * 100).toFixed(0)}% of annual target —{' '}
              {ytd.on_track ? 'On track ✓' : 'Behind target'}
            </p>
          </Card>
        </div>
      </div>

      {/* Daily LLM Narrative */}
      <Card
        className="p-5"
        style={{
          background: 'var(--success-dim)',
          borderLeft: '3px solid var(--success)',
        }}
      >
        <div className="flex items-center justify-between mb-3">
          <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>
            Today's Carbon Report
          </h3>
          <Button
            variant="ghost"
            size="sm"
            onClick={handleRegenerate}
            disabled={regenerating}
          >
            <motion.div
              animate={regenerating ? { rotate: 360 } : { rotate: 0 }}
              transition={regenerating ? { duration: 1, repeat: Infinity, ease: 'linear' } : {}}
            >
              <RefreshCw size={13} />
            </motion.div>
            Regenerate
          </Button>
        </div>
        <motion.p
          key={narrativeIdx}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.4 }}
          style={{
            color: 'var(--text-secondary)',
            fontSize: 14,
            lineHeight: 1.8,
          }}
        >
          {NARRATIVE_VARIANTS[narrativeIdx]}
        </motion.p>
      </Card>
    </PageWrapper>
  )
}
