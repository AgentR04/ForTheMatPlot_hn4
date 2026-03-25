import { useState } from 'react'
import { motion } from 'framer-motion'
import { AlertTriangle, CheckCircle, Clock, TrendingDown } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { flaggedBatches, materialColors } from '../data/batches.js'
import { vendors } from '../data/vendors.js'
import { fmtKg, fmtDate } from '../utils/formatters.js'
import { trustColor } from '../utils/trustScore.js'

const ANOMALY_META = {
  EXCESSIVE_LOSS:           { label: 'Excessive Loss',           severity: 'high',   desc: 'Weight loss exceeded baseline by more than 2σ. Possible theft or contamination.' },
  SEGREGATION_MISMATCH:     { label: 'Segregation Mismatch',     severity: 'medium', desc: 'Child batch weights were less than 90% of parent batch. Chain of custody gap.' },
  IMPOSSIBLE_WEIGHT_GAIN:   { label: 'Impossible Weight Gain',   severity: 'high',   desc: 'Output weight exceeded input weight — physically impossible without external input.' },
  PROCESSING_TOO_FAST:      { label: 'Processing Too Fast',       severity: 'medium', desc: 'Processing completed faster than the minimum baseline for this material type.' },
  VENDOR_QUALITY_ANOMALY:   { label: 'Vendor Quality Anomaly',   severity: 'medium', desc: 'Contamination level exceeded historical average by more than 2×.' },
}

const severityVariant = { high: 'danger', medium: 'warning', low: 'muted' }

export default function Anomalies() {
  const [resolved, setResolved] = useState([])

  const toggle = (id) =>
    setResolved((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])

  const open   = flaggedBatches.filter((b) => !resolved.includes(b.batch_id))
  const closed = flaggedBatches.filter((b) =>  resolved.includes(b.batch_id))

  return (
    <PageWrapper title="Anomaly Management" subtitle={`${open.length} open anomalies · ${closed.length} resolved`}>
      {/* Summary strip */}
      <div className="grid grid-cols-3 gap-4 mb-6">
        {[
          { icon: AlertTriangle, label: 'Open',     value: open.length,   color: 'var(--danger)' },
          { icon: Clock,         label: 'Under Review', value: open.length, color: 'var(--amber)' },
          { icon: CheckCircle,   label: 'Resolved', value: closed.length, color: 'var(--success)' },
        ].map((s) => (
          <Card key={s.label} className="px-5 py-4 flex items-center gap-4">
            <div className="p-2.5 rounded-xl" style={{ background: `${s.color}22` }}>
              <s.icon size={16} style={{ color: s.color }} />
            </div>
            <div>
              <p style={{ fontFamily: 'var(--font-serif)', fontSize: 26, fontWeight: 900, color: s.color, lineHeight: 1, margin: 0 }}>{s.value}</p>
              <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 2 }}>{s.label}</p>
            </div>
          </Card>
        ))}
      </div>

      {/* Open anomalies */}
      <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Open Anomalies</h2>
      <div className="flex flex-col gap-3 mb-8">
        {open.length === 0 && (
          <Card className="py-12 text-center">
            <CheckCircle size={32} className="mx-auto mb-3" style={{ color: 'var(--success)' }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>All anomalies resolved. Great work.</p>
          </Card>
        )}
        {open.map((b, i) => {
          const meta = ANOMALY_META[b.anomaly_reason] ?? { label: b.anomaly_reason, severity: 'medium', desc: '' }
          const vendor = vendors.find((v) => v.vendor_id === b.vendor_id)
          return (
            <motion.div key={b.batch_id} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Card className="p-5" style={{ borderLeft: '3px solid var(--danger)' }}>
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={severityVariant[meta.severity]}>{meta.severity.toUpperCase()}</Badge>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)', fontWeight: 600 }}>{b.batch_id}</span>
                      <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: `${materialColors[b.material_type]}22`, color: materialColors[b.material_type], fontFamily: 'var(--font-mono)' }}>
                        {b.material_type}
                      </span>
                    </div>
                    <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>{meta.label}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.6, marginBottom: 8 }}>{meta.desc}</p>
                    <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                      <span>Vendor: {vendor?.name ?? '—'}</span>
                      <span>Intake: {fmtKg(b.intake_weight)}</span>
                      <span>Trust: <span style={{ color: trustColor(b.trust_score) }}>{b.trust_score}</span></span>
                      <span>Updated: {fmtDate(b.updated_at)}</span>
                    </div>
                  </div>
                  <Button variant="secondary" size="sm" onClick={() => toggle(b.batch_id)}>
                    <CheckCircle size={13} /> Mark Resolved
                  </Button>
                </div>
              </Card>
            </motion.div>
          )
        })}
      </div>

      {/* Resolved */}
      {closed.length > 0 && (
        <>
          <h2 style={{ color: 'var(--text-muted)', fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Resolved</h2>
          <div className="flex flex-col gap-2">
            {closed.map((b) => {
              const meta = ANOMALY_META[b.anomaly_reason] ?? { label: b.anomaly_reason }
              return (
                <Card key={b.batch_id} className="px-5 py-3" style={{ opacity: 0.55 }}>
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <CheckCircle size={14} style={{ color: 'var(--success)' }} />
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>{b.batch_id}</span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 13 }}>{meta.label}</span>
                    </div>
                    <button
                      onClick={() => toggle(b.batch_id)}
                      style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', fontSize: 11 }}
                    >
                      Reopen
                    </button>
                  </div>
                </Card>
              )
            })}
          </div>
        </>
      )}
    </PageWrapper>
  )
}
