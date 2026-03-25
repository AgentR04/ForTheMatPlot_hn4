import { motion } from 'framer-motion'
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts'
import { Leaf, TreePine, Car, Smartphone } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import { useCarbon } from '../hooks/useCarbon.js'
import { fmtNumber } from '../utils/formatters.js'

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null
  return (
    <div style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8, padding: '8px 12px' }}>
      <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginBottom: 4 }}>{label}</p>
      <p style={{ color: 'var(--teal-light)', fontSize: 14, fontWeight: 700 }}>{payload[0].value.toLocaleString()} kg CO₂</p>
    </div>
  )
}

const icons = { trees: TreePine, km: Car, phones: Smartphone }
const iconColors = { trees: 'var(--success)', km: 'var(--amber)', phones: '#60A5FA' }
const equivLabels = {
  trees:  { label: 'Trees × 1 yr', sub: 'sequestering CO₂' },
  km:     { label: 'km not driven', sub: 'in a petrol car' },
  phones: { label: 'phones charged', sub: 'for a full year' },
}

export default function Carbon() {
  const { totalKg, totalTonnes, equivalents, monthTrend, byMaterial, ytd } = useCarbon()

  return (
    <PageWrapper title="Carbon Impact" subtitle="CO₂ avoided by recycling vs virgin material production">
      {/* Hero number */}
      <div className="mb-8 text-center py-10 rounded-2xl" style={{ background: 'linear-gradient(135deg, var(--teal-dim) 0%, transparent 60%)', border: '1px solid var(--border)' }}>
        <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.5 }}>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
            CO₂ Avoided This Month
          </p>
          <p style={{ fontFamily: 'var(--font-serif)', fontSize: 72, fontWeight: 900, color: 'var(--teal-light)', letterSpacing: '-3px', lineHeight: 1, margin: 0 }}>
            {fmtNumber(totalKg)}
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: 18, marginTop: 8 }}>kg CO₂e</p>
          <p style={{ color: 'var(--text-muted)', fontSize: 13, marginTop: 4 }}>
            {totalTonnes} tonnes — {ytd.vs_last_year_pct}% above same period last year
          </p>
        </motion.div>
      </div>

      {/* Equivalents */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {Object.entries(equivalents).map(([key, val], i) => {
          const Icon = icons[key]
          const color = iconColors[key]
          const meta = equivLabels[key]
          return (
            <motion.div key={key} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.1 }}>
              <Card className="p-5 text-center">
                <div className="inline-flex p-3 rounded-xl mb-3" style={{ background: `${color}22` }}>
                  <Icon size={20} style={{ color }} />
                </div>
                <p style={{ fontFamily: 'var(--font-serif)', fontSize: 36, fontWeight: 900, color, letterSpacing: '-1px', margin: '0 0 4px' }}>
                  {fmtNumber(val)}
                </p>
                <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>{meta.label}</p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{meta.sub}</p>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {/* Monthly trend chart */}
      <div className="grid lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2">
          <Card className="p-5">
            <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 16 }}>Monthly CO₂ Avoided (kg)</h3>
            <ResponsiveContainer width="100%" height={240}>
              <AreaChart data={monthTrend} margin={{ top: 4, right: 4, bottom: 0, left: -16 }}>
                <defs>
                  <linearGradient id="carbonGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="var(--teal)" stopOpacity={0.4} />
                    <stop offset="100%" stopColor="var(--teal)" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border-dim)" />
                <XAxis dataKey="month" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                <Tooltip content={<CustomTooltip />} />
                <Area
                  type="monotone"
                  dataKey="kg_saved"
                  stroke="var(--teal-light)"
                  strokeWidth={2}
                  fill="url(#carbonGrad)"
                  dot={{ fill: 'var(--teal-light)', r: 3, strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: 'var(--teal-light)' }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </Card>
        </div>

        {/* Material breakdown */}
        <div>
          <Card className="p-5">
            <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 16 }}>By Material (kg CO₂)</h3>
            <div className="flex flex-col gap-3">
              {byMaterial.sort((a, b) => b.carbon_saved_kg - a.carbon_saved_kg).map((m) => {
                const pct = ((m.carbon_saved_kg / byMaterial.reduce((a, x) => a + x.carbon_saved_kg, 0)) * 100).toFixed(0)
                return (
                  <div key={m.material}>
                    <div className="flex items-center justify-between mb-1.5">
                      <span style={{ color: 'var(--text-secondary)', fontSize: 12 }}>{m.material}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--teal-light)' }}>
                        {fmtNumber(Math.round(m.carbon_saved_kg))} kg
                      </span>
                    </div>
                    <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface)' }}>
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${pct}%` }}
                        transition={{ duration: 0.8, delay: 0.2 }}
                        className="h-full rounded-full"
                        style={{ background: 'var(--teal)' }}
                      />
                    </div>
                  </div>
                )
              })}
            </div>
          </Card>

          {/* YTD progress */}
          <Card className="p-5 mt-4">
            <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>YTD Progress</h3>
            <div className="flex items-end gap-2 mb-3">
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 28, fontWeight: 900, color: 'var(--teal-light)' }}>
                {fmtNumber(ytd.total_kg)}
              </span>
              <span style={{ color: 'var(--text-muted)', fontSize: 12, paddingBottom: 4 }}>/ {fmtNumber(ytd.target_kg)} kg</span>
            </div>
            <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface)' }}>
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${(ytd.total_kg / ytd.target_kg * 100).toFixed(0)}%` }}
                transition={{ duration: 1 }}
                className="h-full rounded-full"
                style={{ background: ytd.on_track ? 'var(--success)' : 'var(--amber)' }}
              />
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 6 }}>
              {((ytd.total_kg / ytd.target_kg) * 100).toFixed(0)}% of annual target — {ytd.on_track ? 'On track ✓' : 'Behind target'}
            </p>
          </Card>
        </div>
      </div>
    </PageWrapper>
  )
}
