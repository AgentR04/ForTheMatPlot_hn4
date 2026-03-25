import { motion } from 'framer-motion'
import { Shield, CheckCircle, Download, ExternalLink } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { dispatchedBatches, materialColors } from '../data/batches.js'
import { totalCarbonSavedKg } from '../data/carbon.js'
import { fmtKg, fmtDate, fmtNumber } from '../utils/formatters.js'

const TOTAL_KG = dispatchedBatches.reduce((a, b) => a + b.current_weight, 0)
const AVG_TRUST = Math.round(dispatchedBatches.reduce((a, b) => a + b.trust_score, 0) / dispatchedBatches.length)

export default function Verify() {
  const navigate = useNavigate()

  return (
    <PageWrapper title="Brand Verification Portal" subtitle="Verified EPR tonnage — read-only certified view">
      {/* Trust banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-6 p-6 rounded-2xl text-center"
        style={{ background: 'linear-gradient(135deg, rgba(10,126,110,0.2), rgba(34,197,94,0.08))', border: '2px solid var(--teal)' }}
      >
        <div className="inline-flex p-4 rounded-2xl mb-4" style={{ background: 'var(--teal-dim)' }}>
          <Shield size={36} style={{ color: 'var(--teal-light)' }} />
        </div>
        <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 24, fontWeight: 900, color: 'var(--teal-light)', margin: '0 0 8px' }}>
          Chain of Custody — Verified
        </h2>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, maxWidth: 480, margin: '0 auto 16px' }}>
          All recycled material claimed in this report has complete, unbroken digital custody records
          from collection point to dispatch. No gaps. No estimates.
        </p>
        <Badge variant="success" dot>CIRCULENS CERTIFIED · March 2025</Badge>
      </motion.div>

      {/* Summary numbers — brand-safe (no vendor names, no prices) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        {[
          { label: 'Verified Tonnage',    value: `${(TOTAL_KG / 1000).toFixed(3)} t`,              color: 'var(--teal-light)' },
          { label: 'CO₂ Avoided',         value: `${(totalCarbonSavedKg / 1000).toFixed(2)} t CO₂e`, color: 'var(--success)' },
          { label: 'Avg Trust Score',     value: `${AVG_TRUST}/100`,                               color: 'var(--amber)' },
          { label: 'Batches Dispatched',  value: dispatchedBatches.length,                          color: 'var(--text-primary)' },
        ].map((s) => (
          <Card key={s.label} className="p-4 text-center">
            <p style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{s.label}</p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: 26, fontWeight: 900, color: s.color, letterSpacing: '-0.5px' }}>{s.value}</p>
          </Card>
        ))}
      </div>

      {/* Material breakdown (no vendor detail) */}
      <Card className="p-5 mb-6">
        <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 16 }}>
          Verified Recycled Material by Type
        </h3>
        <div className="flex flex-col gap-3">
          {['PET', 'HDPE', 'EWASTE', 'CARDBOARD', 'MIXED'].map((mat) => {
            const total = dispatchedBatches.filter((b) => b.material_type === mat).reduce((a, b) => a + b.current_weight, 0)
            if (!total) return null
            const pct = ((total / TOTAL_KG) * 100).toFixed(0)
            return (
              <div key={mat}>
                <div className="flex justify-between mb-1.5">
                  <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{mat}</span>
                  <div className="flex items-center gap-3">
                    <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{pct}%</span>
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: materialColors[mat], fontWeight: 600 }}>
                      {fmtKg(total)}
                    </span>
                    <Badge variant="success">Verified</Badge>
                  </div>
                </div>
                <div className="h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--surface)' }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${pct}%` }}
                    transition={{ duration: 0.8, delay: 0.2 }}
                    className="h-full rounded-full"
                    style={{ background: materialColors[mat] }}
                  />
                </div>
              </div>
            )
          })}
        </div>
      </Card>

      {/* Passport links */}
      <Card className="p-5 mb-6">
        <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
          Material Passports (Public, Shareable)
        </h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-2">
          {dispatchedBatches.slice(0, 8).map((b) => (
            <button
              key={b.batch_id}
              onClick={() => navigate(`/passport/${b.batch_id}`)}
              className="flex items-center justify-between px-3 py-2.5 rounded-lg text-xs transition-all hover:opacity-80"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--teal-light)', fontFamily: 'var(--font-mono)', cursor: 'pointer' }}
            >
              {b.batch_id.replace('BCH-2025-', '')}
              <ExternalLink size={10} />
            </button>
          ))}
        </div>
      </Card>

      {/* EPR export */}
      <Card className="p-5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl" style={{ background: 'var(--teal-dim)' }}>
            <CheckCircle size={18} style={{ color: 'var(--teal-light)' }} />
          </div>
          <div>
            <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>Download Full EPR Report</p>
            <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Certified PDF for PWM Rules 2022 submission</p>
          </div>
        </div>
        <Button onClick={() => navigate('/epr')}>
          <Download size={14} /> EPR Report
        </Button>
      </Card>
    </PageWrapper>
  )
}
