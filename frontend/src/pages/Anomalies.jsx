import { useState, useEffect, useMemo } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertTriangle, CheckCircle, Clock, ChevronDown, ChevronUp,
  Eye, Scale, Zap, ExternalLink,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { anomalies as anomaliesSeed, ANOMALY_FLAG_META, MATERIAL_BASELINES_DATA } from '../data/anomalies.js'
import { materialColors } from '../data/batches.js'
import { fmtKg, fmtDate, fmtPct } from '../utils/formatters.js'

const STATUS_FILTERS = ['All', 'Unreviewed', 'Under Review', 'Resolved']
const MATERIAL_FILTERS = ['All Materials', 'PET', 'HDPE', 'MIXED', 'EWASTE', 'CARDBOARD']

const STATUS_MAP = {
  All: null,
  Unreviewed: 'UNREVIEWED',
  'Under Review': 'UNDER_REVIEW',
  Resolved: 'RESOLVED',
}

/** Demo persistence: no API — only these fields override the static seed per anomaly id */
const DEMO_STORAGE_KEY = 'circulens_anomalies_demo_v1'
const DEMO_PATCH_FIELDS = ['status', 'resolved_at', 'resolved_by', 'escalated_to_audit', 'audit_escalated_at']

function mergeAnomaliesFromStorage() {
  let overrides = {}
  try {
    const raw = sessionStorage.getItem(DEMO_STORAGE_KEY)
    if (raw) overrides = JSON.parse(raw)
  } catch {
    overrides = {}
  }
  return anomaliesSeed.map((row) => ({
    ...row,
    ...(overrides[row.id] && typeof overrides[row.id] === 'object' ? overrides[row.id] : {}),
  }))
}

function persistDemoPatches(rows) {
  const overrides = {}
  for (const row of rows) {
    const orig = anomaliesSeed.find((r) => r.id === row.id)
    if (!orig) continue
    const patch = {}
    for (const k of DEMO_PATCH_FIELDS) {
      if (row[k] !== orig[k]) patch[k] = row[k]
    }
    if (Object.keys(patch).length) overrides[row.id] = patch
  }
  try {
    if (Object.keys(overrides).length === 0) sessionStorage.removeItem(DEMO_STORAGE_KEY)
    else sessionStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(overrides))
  } catch {
    /* ignore quota */
  }
}

export default function Anomalies() {
  const navigate = useNavigate()
  const [data, setData] = useState(mergeAnomaliesFromStorage)
  const [statusFilter, setStatusFilter] = useState('All')
  const [materialFilter, setMaterialFilter] = useState('All Materials')
  const [expandedIds, setExpandedIds] = useState(() =>
    mergeAnomaliesFromStorage().filter((a) => a.status === 'UNREVIEWED').map((a) => a.id)
  )

  useEffect(() => {
    persistDemoPatches(data)
  }, [data])

  const toggleExpand = (id) =>
    setExpandedIds((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )

  /** Demo “close the loop” locally: treat as reviewed / no further action from plant side */
  const markReviewed = (id) =>
    setData((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'RESOLVED',
              resolved_at: new Date().toISOString(),
              resolved_by: 'Plant Manager',
              escalated_to_audit: false,
              audit_escalated_at: null,
            }
          : a
      )
    )

  /** Demo handoff: compliance / external audit queue (still UNDER_REVIEW for filters) */
  const escalateToAudit = (id) =>
    setData((prev) =>
      prev.map((a) =>
        a.id === id
          ? {
              ...a,
              status: 'UNDER_REVIEW',
              escalated_to_audit: true,
              audit_escalated_at: new Date().toISOString(),
            }
          : a
      )
    )

  const resetDemoState = () => {
    sessionStorage.removeItem(DEMO_STORAGE_KEY)
    setData(anomaliesSeed.map((r) => ({ ...r })))
    setExpandedIds(anomaliesSeed.filter((a) => a.status === 'UNREVIEWED').map((a) => a.id))
  }

  const filtered = data.filter((a) => {
    if (STATUS_MAP[statusFilter] && a.status !== STATUS_MAP[statusFilter]) return false
    if (materialFilter !== 'All Materials' && a.material_type !== materialFilter) return false
    return true
  })

  const counts = useMemo(
    () => ({
      unreviewed: data.filter((a) => a.status === 'UNREVIEWED').length,
      underReview: data.filter((a) => a.status === 'UNDER_REVIEW').length,
      auditQueue: data.filter((a) => a.status === 'UNDER_REVIEW' && a.escalated_to_audit).length,
      resolved: data.filter((a) => a.status === 'RESOLVED').length,
    }),
    [data]
  )

  return (
    <PageWrapper
      title="Anomaly Review"
      subtitle="Demo: Mark as reviewed and Escalate to audit only change data in this browser (saved in session storage until you clear it or use Reset demo below). View full batch still opens the public passport."
    >
      {/* Summary chips */}
      <div className="flex flex-wrap items-center gap-3 mb-6">
        <Badge variant="danger" dot>
          {counts.unreviewed} Unreviewed
        </Badge>
        <Badge variant="warning" dot>
          {counts.underReview} Under Review
        </Badge>
        {counts.auditQueue > 0 && (
          <Badge variant="warning" dot>
            {counts.auditQueue} Audit queue
          </Badge>
        )}
        <Badge variant="success" dot>
          {counts.resolved} Resolved this month
        </Badge>
        <button
          type="button"
          onClick={resetDemoState}
          className="ml-auto text-xs px-3 py-1.5 rounded-lg transition-all"
          style={{
            color: 'var(--text-muted)',
            border: '1px solid var(--border)',
            background: 'var(--surface)',
            cursor: 'pointer',
            fontFamily: 'var(--font-mono)',
          }}
        >
          Reset demo data
        </button>
      </div>

      {/* Filter bar */}
      <div className="flex flex-wrap items-center gap-2 mb-6">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f}
            onClick={() => setStatusFilter(f)}
            className="px-3 py-1.5 rounded-lg text-xs font-medium transition-all"
            style={{
              background: statusFilter === f ? 'var(--teal-dim)' : 'var(--card)',
              border: `1px solid ${statusFilter === f ? 'var(--teal)' : 'var(--border)'}`,
              color: statusFilter === f ? 'var(--teal-light)' : 'var(--text-secondary)',
              fontFamily: 'var(--font-mono)',
              cursor: 'pointer',
            }}
          >
            {f}
          </button>
        ))}
        <div style={{ width: 1, height: 20, background: 'var(--border-dim)', margin: '0 4px' }} />
        <select
          value={materialFilter}
          onChange={(e) => setMaterialFilter(e.target.value)}
          className="px-3 py-1.5 rounded-lg text-xs"
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            color: 'var(--text-secondary)',
            fontFamily: 'var(--font-mono)',
            cursor: 'pointer',
            outline: 'none',
          }}
        >
          {MATERIAL_FILTERS.map((m) => (
            <option key={m} value={m}>{m}</option>
          ))}
        </select>
      </div>

      {/* Anomaly cards */}
      <div className="flex flex-col gap-4">
        <AnimatePresence>
          {filtered.length === 0 && (
            <Card className="py-12 text-center">
              <CheckCircle size={32} className="mx-auto mb-3" style={{ color: 'var(--success)' }} />
              <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>No anomalies match your filter.</p>
            </Card>
          )}
          {filtered.map((anomaly, i) => {
            const isExpanded = expandedIds.includes(anomaly.id)
            const isResolved = anomaly.status === 'RESOLVED'
            const isUnderReview = anomaly.status === 'UNDER_REVIEW'
            const inAuditQueue = isUnderReview && anomaly.escalated_to_audit
            const borderColor = isResolved ? 'var(--success)' : isUnderReview ? 'var(--amber)' : 'var(--danger)'
            const canEscalate = !isResolved && (!isUnderReview || !anomaly.escalated_to_audit)
            const baseline = MATERIAL_BASELINES_DATA[anomaly.material_type]
            const inputKg = anomaly.intake_weight
            const outputKg = anomaly.output_weight
            const lossKg = anomaly.loss_kg
            const outputPct = ((outputKg / inputKg) * 100).toFixed(1)
            const lossPct = anomaly.loss_pct

            return (
              <motion.div
                key={anomaly.id}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ delay: i * 0.04 }}
                layout
              >
                <Card
                  className="overflow-hidden"
                  style={{
                    borderLeft: `4px solid ${borderColor}`,
                    opacity: isResolved && !isExpanded ? 0.6 : 1,
                  }}
                >
                  {/* Header row — always visible */}
                  <button
                    onClick={() => toggleExpand(anomaly.id)}
                    className="w-full px-5 py-4 flex items-center justify-between gap-3 text-left"
                    style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                  >
                    <div className="flex items-center gap-3 flex-1 min-w-0">
                      <span
                        style={{
                          fontFamily: 'var(--font-mono)',
                          fontSize: 12,
                          color: 'var(--text-primary)',
                          fontWeight: 600,
                        }}
                      >
                        {anomaly.batch_id}
                      </span>
                      <span
                        className="text-xs px-1.5 py-0.5 rounded"
                        style={{
                          background: `${materialColors[anomaly.material_type]}22`,
                          color: materialColors[anomaly.material_type],
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {anomaly.material_type}
                      </span>
                      <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>
                        {anomaly.vendor_name}
                      </span>
                      <span
                        style={{
                          color: 'var(--text-muted)',
                          fontSize: 11,
                          fontFamily: 'var(--font-mono)',
                        }}
                      >
                        {fmtDate(anomaly.created_at)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      {anomaly.status === 'UNREVIEWED' && (
                        <Badge variant="danger">UNREVIEWED</Badge>
                      )}
                      {anomaly.status === 'UNDER_REVIEW' && inAuditQueue && (
                        <Badge variant="danger">AUDIT QUEUE</Badge>
                      )}
                      {anomaly.status === 'UNDER_REVIEW' && !inAuditQueue && (
                        <Badge variant="warning">UNDER REVIEW</Badge>
                      )}
                      {anomaly.status === 'RESOLVED' && (
                        <Badge variant="success">RESOLVED</Badge>
                      )}
                      {isExpanded ? (
                        <ChevronUp size={14} style={{ color: 'var(--text-muted)' }} />
                      ) : (
                        <ChevronDown size={14} style={{ color: 'var(--text-muted)' }} />
                      )}
                    </div>
                  </button>

                  {/* Expanded content */}
                  <AnimatePresence>
                    {isExpanded && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: 'auto', opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: 0.25 }}
                        className="overflow-hidden"
                      >
                        <div className="px-5 pb-5 flex flex-col gap-4">
                          {/* Flags */}
                          <div>
                            <p
                              style={{
                                color: 'var(--text-muted)',
                                fontSize: 10,
                                fontFamily: 'var(--font-mono)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                marginBottom: 8,
                              }}
                            >
                              Flags Triggered
                            </p>
                            <div className="flex flex-wrap gap-2">
                              {anomaly.flags.map((flag) => {
                                const meta = ANOMALY_FLAG_META[flag]
                                return (
                                  <span
                                    key={flag}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium"
                                    style={{
                                      background: `${meta.color}18`,
                                      color: meta.color,
                                      fontFamily: 'var(--font-mono)',
                                    }}
                                  >
                                    <AlertTriangle size={11} />
                                    {meta.label}
                                  </span>
                                )
                              })}
                            </div>
                          </div>

                          {/* Mass Balance */}
                          <div>
                            <p
                              style={{
                                color: 'var(--text-muted)',
                                fontSize: 10,
                                fontFamily: 'var(--font-mono)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                marginBottom: 8,
                              }}
                            >
                              Mass Balance
                            </p>
                            <div className="flex items-center gap-4 mb-2">
                              <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                                Input: <strong style={{ color: 'var(--text-primary)' }}>{fmtKg(inputKg)}</strong>
                              </span>
                              <span style={{ color: 'var(--text-muted)' }}>→</span>
                              <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                                Output: <strong style={{ color: 'var(--teal-light)' }}>{fmtKg(outputKg)}</strong>
                              </span>
                              <span style={{ color: 'var(--text-muted)' }}>→</span>
                              <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                                Loss: <strong style={{ color: 'var(--danger)' }}>{fmtKg(lossKg)} ({fmtPct(lossPct)})</strong>
                              </span>
                            </div>
                            {/* Horizontal bar */}
                            <div
                              className="h-4 rounded-full overflow-hidden flex"
                              style={{ background: 'var(--surface)' }}
                            >
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${outputPct}%` }}
                                transition={{ duration: 0.6 }}
                                className="h-full"
                                style={{ background: 'var(--teal)' }}
                              />
                              <motion.div
                                initial={{ width: 0 }}
                                animate={{ width: `${lossPct}%` }}
                                transition={{ duration: 0.6, delay: 0.1 }}
                                className="h-full"
                                style={{ background: 'var(--danger)' }}
                              />
                            </div>
                            <div className="flex items-center gap-4 mt-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                              <span className="flex items-center gap-1">
                                <span className="inline-block w-2 h-2 rounded-full" style={{ background: 'var(--teal)' }} />
                                Output ({outputPct}%)
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="inline-block w-2 h-2 rounded-full" style={{ background: 'var(--danger)' }} />
                                Loss ({fmtPct(lossPct)})
                              </span>
                            </div>
                            {baseline && (
                              <p
                                className="mt-2 text-xs px-3 py-2 rounded-lg"
                                style={{ background: 'var(--amber-dim)', color: 'var(--amber)' }}
                              >
                                Baseline for {anomaly.material_type}: {baseline.min_loss}–{baseline.max_loss}% loss. This batch: {fmtPct(lossPct)} ⚠
                              </p>
                            )}
                          </div>

                          {/* LLM Explanation */}
                          <div
                            className="rounded-lg p-4"
                            style={{
                              background: 'var(--surface)',
                              borderLeft: '2px solid var(--teal)',
                            }}
                          >
                            <p
                              style={{
                                color: 'var(--text-muted)',
                                fontSize: 10,
                                fontFamily: 'var(--font-mono)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.06em',
                                marginBottom: 8,
                              }}
                            >
                              AI Analysis
                            </p>
                            <p
                              style={{
                                color: 'var(--text-primary)',
                                fontSize: 13,
                                lineHeight: 1.7,
                                fontStyle: 'italic',
                              }}
                            >
                              {anomaly.llm_explanation}
                            </p>
                          </div>

                          {/* Resolved info */}
                          {isResolved && anomaly.resolved_by && (
                            <div className="flex items-center gap-2 text-xs" style={{ color: 'var(--text-muted)' }}>
                              <CheckCircle size={12} style={{ color: 'var(--success)' }} />
                              Resolved by {anomaly.resolved_by} · {fmtDate(anomaly.resolved_at)}
                            </div>
                          )}

                          {inAuditQueue && anomaly.audit_escalated_at && (
                            <div
                              className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg"
                              style={{ background: 'var(--danger-dim)', color: 'var(--danger)', border: '1px solid var(--danger)' }}
                            >
                              <Eye size={12} />
                              Flagged for compliance audit (demo) · {fmtDate(anomaly.audit_escalated_at)}
                            </div>
                          )}

                          {/* Action buttons */}
                          {!isResolved && (
                            <div className="flex items-center gap-3 pt-2">
                              <Button size="sm" onClick={() => markReviewed(anomaly.id)}>
                                <CheckCircle size={13} /> Mark as Reviewed
                              </Button>
                              {canEscalate && (
                                <Button
                                  variant="secondary"
                                  size="sm"
                                  onClick={() => escalateToAudit(anomaly.id)}
                                  style={{
                                    background: 'var(--amber-dim)',
                                    color: 'var(--amber)',
                                    border: '1px solid var(--amber)',
                                  }}
                                >
                                  <Eye size={13} /> Escalate to Audit
                                </Button>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => navigate(`/passport/${anomaly.batch_id}`)}
                              >
                                View Full Batch <ExternalLink size={11} />
                              </Button>
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </Card>
              </motion.div>
            )
          })}
        </AnimatePresence>
      </div>
    </PageWrapper>
  )
}
