import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { Search, AlertTriangle, X, ChevronRight } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { batches, statusColors, materialColors } from '../data/batches.js'
import { vendors } from '../data/vendors.js'
import { getEventsByBatch, eventTypeLabel } from '../data/processEvents.js'
import { fmtKg, fmtDate, fmtDateTime } from '../utils/formatters.js'
import { trustColor, trustLabel } from '../utils/trustScore.js'
import clsx from 'clsx'

const STATUS_OPTIONS = ['ALL', 'INTAKE', 'SEGREGATED', 'PROCESSING', 'QC', 'DISPATCHED']
const MATERIAL_OPTIONS = ['ALL', 'PET', 'HDPE', 'MIXED', 'EWASTE', 'CARDBOARD']

/** Table body scroll: header ~3rem + 10 data rows ~2.75rem each — fixed viewport, scroll inside */
const BATCH_TABLE_SCROLL_MAX = 'calc(3rem + 2.75rem * 10)'

const statusVariant = {
  INTAKE: 'muted', SEGREGATED: 'warning', PROCESSING: 'info', QC: 'default', DISPATCHED: 'success',
}

export default function Batches() {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState('ALL')
  const [materialFilter, setMaterialFilter] = useState('ALL')
  const [anomalyOnly, setAnomalyOnly] = useState(false)
  const [selectedBatch, setSelectedBatch] = useState(null)

  const filtered = batches.filter((b) => {
    if (statusFilter !== 'ALL' && b.status !== statusFilter) return false
    if (materialFilter !== 'ALL' && b.material_type !== materialFilter) return false
    if (anomalyOnly && !b.anomaly_flag) return false
    if (search && !b.batch_id.toLowerCase().includes(search.toLowerCase())) return false
    return true
  })

  const vendor = selectedBatch ? vendors.find((v) => v.vendor_id === selectedBatch.vendor_id) : null
  const events = selectedBatch ? getEventsByBatch(selectedBatch.batch_id) : []

  return (
    <PageWrapper title="Batches" subtitle={`${filtered.length} batches shown`}>
      {/* Filters */}
      <Card className="p-4 mb-5">
        <div className="flex flex-wrap items-center gap-3">
          {/* Search */}
          <div className="relative flex-1 min-w-44">
            <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search batch ID…"
              className="w-full pl-8 pr-3 py-2 rounded-lg text-sm outline-none"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)' }}
            />
          </div>

          {/* Status filter */}
          <div className="flex gap-1">
            {STATUS_OPTIONS.map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className="px-3 py-1.5 rounded-lg text-xs transition-all"
                style={{
                  background: statusFilter === s ? 'var(--teal-dim)' : 'var(--surface)',
                  color: statusFilter === s ? 'var(--teal-light)' : 'var(--text-muted)',
                  border: '1px solid var(--border)',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-mono)',
                }}
              >
                {s}
              </button>
            ))}
          </div>

          {/* Anomaly toggle */}
          <button
            onClick={() => setAnomalyOnly((v) => !v)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs transition-all"
            style={{
              background: anomalyOnly ? 'var(--amber-dim)' : 'var(--surface)',
              color: anomalyOnly ? 'var(--amber)' : 'var(--text-muted)',
              border: `1px solid ${anomalyOnly ? 'var(--amber)' : 'var(--border)'}`,
              cursor: 'pointer',
            }}
          >
            <AlertTriangle size={12} /> Flagged only
          </button>
        </div>
      </Card>

      {/* Table — locked height (~10 rows); scroll inside this card only */}
      <Card className="overflow-hidden p-0">
        <div
          className="overflow-x-auto overflow-y-auto"
          style={{ maxHeight: BATCH_TABLE_SCROLL_MAX }}
        >
          <table className="w-full text-sm">
            <thead
              className="sticky top-0 z-[2]"
              style={{
                background: 'var(--card)',
                boxShadow: '0 1px 0 var(--border-dim)',
              }}
            >
              <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                {['Batch ID', 'Material', 'Status', 'Weight', 'Trust', 'Vendor', 'Updated', ''].map((h) => (
                  <th key={h} className="px-4 py-3 text-left text-xs" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', fontWeight: 500, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.map((b, i) => {
                const vnd = vendors.find((v) => v.vendor_id === b.vendor_id)
                return (
                  <motion.tr
                    key={b.batch_id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.02 }}
                    onClick={() => setSelectedBatch(b)}
                    className="cursor-pointer transition-colors"
                    style={{ borderBottom: '1px solid var(--border-dim)' }}
                    onMouseEnter={(e) => (e.currentTarget.style.background = 'var(--card-hover)')}
                    onMouseLeave={(e) => (e.currentTarget.style.background = '')}
                  >
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        {b.anomaly_flag && <AlertTriangle size={12} style={{ color: 'var(--amber)', flexShrink: 0 }} />}
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' }}>{b.batch_id}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className="text-xs px-2 py-0.5 rounded" style={{ background: `${materialColors[b.material_type]}22`, color: materialColors[b.material_type], fontFamily: 'var(--font-mono)' }}>
                        {b.material_type}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <Badge variant={statusVariant[b.status]} dot>{b.status}</Badge>
                    </td>
                    <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-secondary)', fontSize: 12 }}>
                      {fmtKg(b.intake_weight)}
                    </td>
                    <td className="px-4 py-3">
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, fontWeight: 600, color: trustColor(b.trust_score) }}>
                        {b.trust_score}
                      </span>
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                      {vnd?.name ?? '—'}
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                      {fmtDate(b.updated_at)}
                    </td>
                    <td className="px-4 py-3">
                      <ChevronRight size={14} style={{ color: 'var(--text-muted)' }} />
                    </td>
                  </motion.tr>
                )
              })}
            </tbody>
          </table>
          {filtered.length === 0 && (
            <p className="text-center py-12" style={{ color: 'var(--text-muted)', fontSize: 13 }}>
              No batches match the current filters.
            </p>
          )}
        </div>
      </Card>

      {/* Detail Modal */}
      <AnimatePresence>
        {selectedBatch && (
          <>
            <motion.div
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              className="fixed inset-0 z-40"
              style={{ background: 'var(--overlay)', backdropFilter: 'blur(4px)' }}
              onClick={() => setSelectedBatch(null)}
            />
            <motion.div
              initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 40 }}
              transition={{ type: 'spring', stiffness: 300, damping: 30 }}
              className="fixed right-0 top-0 h-full w-full max-w-md z-50 overflow-y-auto"
              style={{ background: 'var(--surface)', borderLeft: '1px solid var(--border)' }}
            >
              <div className="p-6">
                <div className="flex items-center justify-between mb-6">
                  <h2 style={{ fontFamily: 'var(--font-mono)', color: 'var(--text-primary)', fontSize: 16, fontWeight: 600, margin: 0 }}>
                    {selectedBatch.batch_id}
                  </h2>
                  <button onClick={() => setSelectedBatch(null)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                    <X size={18} />
                  </button>
                </div>

                {/* Status + material */}
                <div className="flex items-center gap-3 mb-6">
                  <Badge variant={statusVariant[selectedBatch.status]} dot>{selectedBatch.status}</Badge>
                  <span className="text-xs px-2 py-0.5 rounded" style={{ background: `${materialColors[selectedBatch.material_type]}22`, color: materialColors[selectedBatch.material_type], fontFamily: 'var(--font-mono)' }}>
                    {selectedBatch.material_type}
                  </span>
                  {selectedBatch.anomaly_flag && <Badge variant="danger"><AlertTriangle size={9} /> FLAGGED</Badge>}
                </div>

                {/* Key stats */}
                <div className="grid grid-cols-2 gap-3 mb-6">
                  {[
                    { label: 'Intake Weight',  value: fmtKg(selectedBatch.intake_weight) },
                    { label: 'Current Weight', value: fmtKg(selectedBatch.current_weight) },
                    { label: 'Trust Score',    value: `${selectedBatch.trust_score} — ${trustLabel(selectedBatch.trust_score)}`, color: trustColor(selectedBatch.trust_score) },
                    { label: 'CO₂ Saved',      value: fmtKg(selectedBatch.carbon_saved_kg), color: 'var(--success)' },
                    { label: 'Yield Predicted', value: selectedBatch.yield_predicted ? `${selectedBatch.yield_predicted}%` : '—' },
                    { label: 'Yield Actual',   value: selectedBatch.yield_actual ? `${selectedBatch.yield_actual}%` : '—' },
                  ].map((s) => (
                    <div key={s.label} className="p-3 rounded-lg" style={{ background: 'var(--card)', border: '1px solid var(--border-dim)' }}>
                      <p style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>{s.label}</p>
                      <p style={{ color: s.color ?? 'var(--text-primary)', fontSize: 14, fontWeight: 600, fontFamily: 'var(--font-mono)' }}>{s.value}</p>
                    </div>
                  ))}
                </div>

                {/* Vendor */}
                {vendor && (
                  <div className="mb-6 p-4 rounded-lg" style={{ background: 'var(--card)', border: '1px solid var(--border-dim)' }}>
                    <p style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 8 }}>Vendor</p>
                    <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600 }}>{vendor.name}</p>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginTop: 2 }}>{vendor.location}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: trustColor(vendor.trust_score), fontWeight: 600 }}>Trust {vendor.trust_score}</span>
                    </div>
                  </div>
                )}

                {/* Anomaly reason */}
                {selectedBatch.anomaly_flag && (
                  <div className="mb-6 p-4 rounded-lg" style={{ background: 'var(--danger-dim)', border: '1px solid var(--danger)' }}>
                    <p style={{ color: 'var(--danger)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Anomaly Detected</p>
                    <p style={{ color: 'var(--text-primary)', fontSize: 13 }}>{selectedBatch.anomaly_reason?.replace(/_/g, ' ')}</p>
                  </div>
                )}

                {/* Event timeline */}
                {events.length > 0 && (
                  <div>
                    <p style={{ color: 'var(--text-secondary)', fontSize: 12, fontWeight: 600, marginBottom: 12 }}>Process Timeline</p>
                    <div className="relative pl-4">
                      <div className="absolute left-1.5 top-0 bottom-0 w-px" style={{ background: 'var(--border)' }} />
                      {events.map((ev, i) => (
                        <div key={ev.event_id} className="relative mb-4 pl-4">
                          <div className="absolute -left-1.5 top-1 w-2 h-2 rounded-full" style={{ background: ev.anomaly_flag ? 'var(--danger)' : 'var(--teal)' }} />
                          <p style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 500 }}>{eventTypeLabel[ev.event_type]}</p>
                          <div className="flex items-center gap-3 mt-0.5">
                            <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>{fmtDateTime(ev.timestamp)}</span>
                            {ev.input_weight && ev.output_weight && (
                              <span style={{ color: 'var(--text-secondary)', fontSize: 11 }}>
                                {fmtKg(ev.input_weight)} → {fmtKg(ev.output_weight)}
                                {ev.loss_pct > 0 && <span style={{ color: ev.anomaly_flag ? 'var(--danger)' : 'var(--text-muted)' }}> ({ev.loss_pct.toFixed(1)}% loss)</span>}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </PageWrapper>
  )
}
