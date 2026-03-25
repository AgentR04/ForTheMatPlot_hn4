import { useParams, Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Shield, CheckCircle, Package, Calendar, Leaf, AlertTriangle } from 'lucide-react'
import { getBatchById, materialColors, statusColors } from '../data/batches.js'
import { getVendorById } from '../data/vendors.js'
import { getEventsByBatch, eventTypeLabel } from '../data/processEvents.js'
import { fmtKg, fmtDate, fmtDateTime } from '../utils/formatters.js'
import { trustColor, trustLabel } from '../utils/trustScore.js'

export default function Passport() {
  const { id } = useParams()
  const batch = getBatchById(id)

  if (!batch) {
    return (
      <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="text-center">
          <Package size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 12px' }} />
          <h2 style={{ color: 'var(--text-primary)', fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Passport not found</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 16 }}>No batch found for ID: <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal-light)' }}>{id}</code></p>
          <Link to="/" style={{ color: 'var(--teal-light)', fontSize: 13 }}>← Back to CIRCULENS</Link>
        </div>
      </div>
    )
  }

  const vendor = getVendorById(batch.vendor_id)
  const events = getEventsByBatch(batch.batch_id)

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
      {/* Top bar */}
      <div className="px-6 py-4 flex items-center justify-between" style={{ borderBottom: '1px solid var(--border-dim)' }}>
        <Link to="/" style={{ fontFamily: 'var(--font-serif)', color: 'var(--teal-light)', fontSize: 18, fontWeight: 900, textDecoration: 'none' }}>
          CIRCULENS
        </Link>
        <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
          MATERIAL PASSPORT
        </span>
      </div>

      <div className="max-w-2xl mx-auto px-6 py-8">
        {/* Header */}
        <motion.div initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.4 }}>
          <div className="flex items-start justify-between gap-4 mb-6">
            <div>
              <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)', marginBottom: 4 }}>BATCH ID</p>
              <h1 style={{ fontFamily: 'var(--font-mono)', fontSize: 22, fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>{batch.batch_id}</h1>
            </div>
            {!batch.anomaly_flag && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl" style={{ background: 'var(--teal-dim)', border: '1px solid var(--teal)' }}>
                <Shield size={16} style={{ color: 'var(--teal-light)' }} />
                <span style={{ color: 'var(--teal-light)', fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>VERIFIED</span>
              </div>
            )}
            {batch.anomaly_flag && (
              <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl" style={{ background: 'var(--amber-dim)', border: '1px solid var(--amber)' }}>
                <AlertTriangle size={16} style={{ color: 'var(--amber)' }} />
                <span style={{ color: 'var(--amber)', fontSize: 12, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>FLAGGED</span>
              </div>
            )}
          </div>

          {/* Key stats grid */}
          <div className="grid grid-cols-2 gap-3 mb-6">
            {[
              { icon: Package,  label: 'Material',       value: batch.material_type,          color: materialColors[batch.material_type] },
              { icon: Shield,   label: 'Trust Score',    value: `${batch.trust_score} — ${trustLabel(batch.trust_score)}`, color: trustColor(batch.trust_score) },
              { icon: Package,  label: 'Intake Weight',  value: fmtKg(batch.intake_weight),   color: 'var(--text-primary)' },
              { icon: Leaf,     label: 'CO₂ Saved',      value: fmtKg(batch.carbon_saved_kg), color: 'var(--success)' },
              { icon: Calendar, label: 'Created',        value: fmtDate(batch.created_at),    color: 'var(--text-secondary)' },
              { icon: Calendar, label: 'Last Updated',   value: fmtDate(batch.updated_at),    color: 'var(--text-secondary)' },
            ].map((s) => (
              <div key={s.label} className="p-4 rounded-xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <p style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>{s.label}</p>
                <p style={{ color: s.color, fontSize: 15, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{s.value}</p>
              </div>
            ))}
          </div>

          {/* Status */}
          <div className="flex items-center gap-2 mb-6 p-4 rounded-xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
            <div className="flex-1">
              <p style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>STATUS</p>
              <p style={{ color: statusColors[batch.status]?.text ?? 'var(--text-primary)', fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{batch.status}</p>
            </div>
            {batch.yield_actual && (
              <div className="text-right">
                <p style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>ACTUAL YIELD</p>
                <p style={{ color: 'var(--success)', fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)' }}>{batch.yield_actual}%</p>
              </div>
            )}
          </div>

          {/* Custody chain */}
          {events.length > 0 && (
            <div className="mb-6">
              <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 16 }}>
                Chain of Custody
              </h2>
              <div className="relative pl-5">
                <div className="absolute left-2 top-0 bottom-0 w-px" style={{ background: 'var(--border)' }} />
                {events.map((ev, i) => (
                  <motion.div
                    key={ev.event_id}
                    initial={{ opacity: 0, x: -8 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.06 }}
                    className="relative mb-5"
                  >
                    <div
                      className="absolute -left-3 top-1 w-2.5 h-2.5 rounded-full"
                      style={{ background: ev.anomaly_flag ? 'var(--danger)' : 'var(--teal)' }}
                    />
                    <div className="p-3 rounded-lg" style={{ background: 'var(--card)', border: `1px solid ${ev.anomaly_flag ? 'var(--danger)' : 'var(--border)'}` }}>
                      <div className="flex items-center justify-between mb-1">
                        <p style={{ color: ev.anomaly_flag ? 'var(--danger)' : 'var(--text-primary)', fontSize: 13, fontWeight: 600 }}>
                          {eventTypeLabel[ev.event_type]}
                        </p>
                        <span style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)' }}>
                          {fmtDateTime(ev.timestamp)}
                        </span>
                      </div>
                      {ev.input_weight && ev.output_weight && (
                        <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                          {fmtKg(ev.input_weight)} → {fmtKg(ev.output_weight)}
                          {ev.loss_pct > 0 && (
                            <span style={{ color: ev.anomaly_flag ? 'var(--danger)' : 'var(--text-muted)', marginLeft: 8 }}>
                              ({ev.loss_pct.toFixed(1)}% loss)
                            </span>
                          )}
                        </p>
                      )}
                      {ev.anomaly_reason && (
                        <p style={{ color: 'var(--danger)', fontSize: 11, marginTop: 4, fontFamily: 'var(--font-mono)' }}>
                          {ev.anomaly_reason.replace(/_/g, ' ')}
                        </p>
                      )}
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          )}

          {/* Footer */}
          <div className="pt-4" style={{ borderTop: '1px solid var(--border-dim)' }}>
            <div className="flex items-center gap-2">
              <CheckCircle size={12} style={{ color: 'var(--success)' }} />
              <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                This passport is issued by CIRCULENS and valid under PWM Rules 2022 (India). Generated {fmtDate(new Date().toISOString())}.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </div>
  )
}
