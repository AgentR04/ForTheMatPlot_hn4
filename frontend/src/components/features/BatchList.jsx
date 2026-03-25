import { useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertTriangle, QrCode, Shuffle, Play, Zap,
  CheckCircle2, XCircle, Truck, Leaf, X, ExternalLink,
} from 'lucide-react'
import Card from '../ui/Card.jsx'
import Badge from '../ui/Badge.jsx'
import { useBatches } from '../../hooks/useBatches.js'
import { getEventsByBatch, eventTypeLabel } from '../../data/processEvents.js'
import { getPredictionsByBatch } from '../../data/mlPredictions.js'
import { materialColors } from '../../data/batches.js'
import { trustColor, trustLabel } from '../../utils/trustScore.js'
import { fmtKg, fmtPct, fmtDateTime } from '../../utils/formatters.js'

// Ordered pipeline stages — used to render the 5-step progress bar
const STAGES = ['INTAKE', 'SEGREGATED', 'PROCESSING', 'QC', 'DISPATCHED']

const FILTER_TABS = [
  { key: 'ALL',         label: 'All' },
  { key: 'FLAGGED',     label: 'Flagged' },
  { key: 'IN_PROGRESS', label: 'In Progress' },
  { key: 'DISPATCHED',  label: 'Dispatched' },
]

const STATUS_VARIANT = {
  INTAKE:     'muted',
  SEGREGATED: 'warning',
  PROCESSING: 'info',
  QC:         'default',
  DISPATCHED: 'success',
}

// Lucide icons for each process event type
const EVENT_ICONS = {
  INTAKE_SCAN:      QrCode,
  SEGREGATION:      Shuffle,
  PROCESSING_START: Play,
  PROCESSING_END:   Zap,
  QC_PASS:          CheckCircle2,
  QC_FAIL:          XCircle,
  DISPATCH:         Truck,
}

/**
 * LLM-style plain-English explanations for each anomaly type.
 * In production, these would come from Gemma 2B via the backend.
 * Formatted for a non-technical factory manager audience.
 */
const ANOMALY_EXPLANATIONS = {
  SEGREGATION_MISMATCH:
    'Segregated output weight is 13.9% below intake, exceeding the 10% allowable threshold. This may indicate unrecorded material diversion or a weighbridge calibration issue at the segregation bay.',
  EXCESSIVE_LOSS:
    "Loss during processing exceeds this vendor's historical baseline by more than 2 standard deviations. Higher-than-expected contamination or an abnormal wash temperature is the likely cause.",
  VENDOR_QUALITY_ANOMALY:
    "This vendor's contamination rate on this batch is 2.3× their historical average. Source material may have been collected from a non-approved point or mixed with non-recyclable waste.",
  IMPOSSIBLE_WEIGHT_GAIN:
    'Output weight exceeds input weight — physically impossible. A weighbridge malfunction or deliberate data-entry error is suspected. Batch is quarantined pending manual re-weighing.',
  PROCESSING_TOO_FAST:
    'Processing time was below the minimum baseline for this material type. Insufficient washing and shredding cycles may have compromised output quality and purity.',
}

// ─── 5-Stage progress bar ───────────────────────────────────────────────────

function StageBar({ status }) {
  const currentIdx = STAGES.indexOf(status)
  return (
    <div className="flex items-center gap-0.5 mt-2">
      {STAGES.map((stage, idx) => {
        const filled  = idx <= currentIdx
        const current = idx === currentIdx
        return (
          <div
            key={stage}
            title={stage}
            className={current ? 'animate-pulse' : ''}
            style={{
              flex: 1,
              height: 3,
              borderRadius: 2,
              background: filled
                ? current ? 'var(--teal-light)' : 'var(--teal)'
                : 'var(--border-dim)',
              transition: 'background 0.3s',
            }}
          />
        )
      })}
    </div>
  )
}

// ─── Batch Detail Drawer content sections ───────────────────────────────────

function ProcessTimeline({ batchId }) {
  const events = getEventsByBatch(batchId)
  if (!events.length) {
    return <p style={{ color: 'var(--text-muted)', fontSize: 13 }}>No events recorded yet.</p>
  }

  return (
    <div className="flex flex-col gap-3">
      {events.map((evt) => {
        const Icon = EVENT_ICONS[evt.event_type] ?? Zap
        const flagged = evt.anomaly_flag

        return (
          <div
            key={evt.event_id}
            className="flex gap-3"
            style={{
              borderLeft: flagged ? '3px solid var(--danger)' : '3px solid var(--border)',
              paddingLeft: 12,
            }}
          >
            {/* Icon */}
            <div
              className="shrink-0 w-7 h-7 rounded-lg flex items-center justify-center mt-0.5"
              style={{
                background: flagged ? 'var(--danger-dim)' : 'var(--teal-dim)',
              }}
            >
              <Icon size={13} style={{ color: flagged ? 'var(--danger)' : 'var(--teal-light)' }} />
            </div>

            {/* Content */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <span style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 500 }}>
                  {eventTypeLabel[evt.event_type] ?? evt.event_type}
                </span>
                {flagged && (
                  <span
                    className="inline-flex items-center gap-1 text-xs rounded px-1.5 py-0.5"
                    style={{ color: 'var(--danger)', background: 'var(--danger-dim)', fontFamily: 'var(--font-mono)' }}
                  >
                    <AlertTriangle size={9} /> FLAGGED
                  </span>
                )}
              </div>

              <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)', margin: '2px 0' }}>
                {fmtDateTime(evt.timestamp)}
              </p>

              {evt.input_weight != null && evt.output_weight != null && (
                <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                  {fmtKg(evt.input_weight)} → {fmtKg(evt.output_weight)}
                  {evt.loss_pct != null && (
                    <span style={{ color: evt.loss_pct > 10 ? 'var(--danger)' : 'var(--text-muted)', marginLeft: 6 }}>
                      ({fmtPct(evt.loss_pct)} loss)
                    </span>
                  )}
                </p>
              )}

              {/* LLM explanation for flagged events */}
              {flagged && evt.anomaly_reason && ANOMALY_EXPLANATIONS[evt.anomaly_reason] && (
                <p style={{
                  color: 'var(--text-secondary)',
                  fontSize: 12,
                  marginTop: 6,
                  padding: '8px 10px',
                  background: 'var(--danger-dim)',
                  borderRadius: 6,
                  lineHeight: 1.5,
                }}>
                  {ANOMALY_EXPLANATIONS[evt.anomaly_reason]}
                </p>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}

function MLPredictionsBox({ batchId }) {
  const preds = getPredictionsByBatch(batchId).filter((p) => p.model_name === 'YIELD_PREDICTOR')
  if (!preds.length) return null

  const pred = preds[0]
  const hasActual = pred.actual_value != null
  const maxVal = 100

  return (
    <div
      className="rounded-xl p-4"
      style={{ background: 'var(--teal-dim)', border: '1px solid var(--border)' }}
    >
      <p style={{ color: 'var(--text-secondary)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 12 }}>
        Yield Prediction
      </p>

      {/* Predicted bar */}
      <div className="mb-3">
        <div className="flex justify-between mb-1">
          <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Predicted</span>
          <span style={{ color: 'var(--blue)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
            {fmtPct(pred.predicted_value)}
          </span>
        </div>
        <div style={{ height: 6, background: 'var(--border-dim)', borderRadius: 3, overflow: 'hidden' }}>
          <div style={{ width: `${(pred.predicted_value / maxVal) * 100}%`, height: '100%', background: 'var(--blue)', borderRadius: 3 }} />
        </div>
      </div>

      {/* Actual bar (only if confirmed) */}
      {hasActual ? (
        <div>
          <div className="flex justify-between mb-1">
            <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>Actual</span>
            <span style={{ color: 'var(--text-primary)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
              {fmtPct(pred.actual_value)}
            </span>
          </div>
          <div style={{ height: 6, background: 'var(--border-dim)', borderRadius: 3, overflow: 'hidden' }}>
            <div style={{ width: `${(pred.actual_value / maxVal) * 100}%`, height: '100%', background: 'var(--teal-light)', borderRadius: 3 }} />
          </div>
        </div>
      ) : (
        <p style={{ color: 'var(--text-muted)', fontSize: 12, fontStyle: 'italic' }}>
          Actual yield will be confirmed after processing completes.
        </p>
      )}
    </div>
  )
}

function CarbonBox({ batch }) {
  if (!batch.carbon_saved_kg) return null
  const trees = Math.round((batch.carbon_saved_kg / 1000) * 50)
  return (
    <div
      className="rounded-xl p-4 flex items-center gap-3"
      style={{ background: 'var(--success-dim)', border: '1px solid var(--success-dim)' }}
    >
      <Leaf size={18} style={{ color: 'var(--success)', flexShrink: 0 }} />
      <div>
        <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, margin: 0 }}>
          {fmtKg(batch.carbon_saved_kg)} CO₂ avoided
        </p>
        {trees > 0 && (
          <p style={{ color: 'var(--text-muted)', fontSize: 12, margin: '2px 0 0' }}>
            ≈ {trees} tree{trees !== 1 ? 's' : ''} growing for 1 year
          </p>
        )}
      </div>
    </div>
  )
}

// ─── Batch Detail Drawer ─────────────────────────────────────────────────────

function BatchDetailDrawer({ batch, onClose }) {
  return (
    <AnimatePresence>
      {batch && (
        <>
          {/* Dim overlay */}
          <motion.div
            key="overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.25 }}
            onClick={onClose}
            className="fixed inset-0 z-40"
            style={{ background: 'var(--overlay)', backdropFilter: 'blur(2px)' }}
          />

          {/* Drawer panel */}
          <motion.aside
            key="drawer"
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'tween', duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
            className="fixed right-0 top-0 bottom-0 z-50 overflow-y-auto"
            style={{
              width: 480,
              maxWidth: '95vw',
              background: 'var(--surface)',
              borderLeft: '1px solid var(--border)',
              boxShadow: 'var(--shadow-xl)',
            }}
          >
            {/* Header */}
            <div
              className="flex items-start justify-between p-5 sticky top-0 z-10"
              style={{ background: 'var(--surface)', borderBottom: '1px solid var(--border)' }}
            >
              <div>
                <div className="flex items-center gap-2 flex-wrap mb-1">
                  <span
                    style={{
                      fontFamily: 'var(--font-mono)',
                      fontSize: 14,
                      color: 'var(--text-primary)',
                      fontWeight: 600,
                    }}
                  >
                    {batch.batch_id}
                  </span>
                  <span
                    className="text-xs px-2 py-0.5 rounded"
                    style={{
                      background: `${materialColors[batch.material_type]}22`,
                      color: materialColors[batch.material_type],
                      fontFamily: 'var(--font-mono)',
                    }}
                  >
                    {batch.material_type}
                  </span>
                  <Badge variant={STATUS_VARIANT[batch.status]} dot>
                    {batch.status}
                  </Badge>
                </div>
                <a
                  href={`/passport/${batch.batch_id}`}
                  className="inline-flex items-center gap-1 text-xs"
                  style={{ color: 'var(--teal-light)', textDecoration: 'none' }}
                >
                  View Full Passport <ExternalLink size={10} />
                </a>
              </div>
              <button
                onClick={onClose}
                className="p-2 rounded-lg"
                style={{
                  background: 'none',
                  border: 'none',
                  cursor: 'pointer',
                  color: 'var(--text-muted)',
                }}
              >
                <X size={16} />
              </button>
            </div>

            {/* Body */}
            <div className="p-5 flex flex-col gap-6">
              {/* Process event timeline */}
              <section>
                <p style={{ color: 'var(--text-secondary)', fontSize: 12, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 14 }}>
                  Process Timeline
                </p>
                <ProcessTimeline batchId={batch.batch_id} />
              </section>

              {/* ML prediction comparison */}
              <MLPredictionsBox batchId={batch.batch_id} />

              {/* Carbon savings */}
              <CarbonBox batch={batch} />

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                  style={{
                    background: 'var(--teal)',
                    color: 'white',
                    border: 'none',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  Generate Passport
                </button>
                <button
                  className="flex-1 py-2.5 rounded-xl text-sm font-semibold"
                  style={{
                    background: 'var(--amber-dim)',
                    color: 'var(--amber)',
                    border: '1px solid var(--amber-dim)',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  Flag for Review
                </button>
              </div>
            </div>
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )
}

// ─── Main BatchList component ────────────────────────────────────────────────

/**
 * BatchList — scrollable active batch list with filter pills and clickable drawer.
 * Designed to occupy the right 1/3 of the Dashboard grid (4 of 12 columns).
 */
export default function BatchList() {
  const [activeFilter, setActiveFilter] = useState('ALL')
  const [selectedBatch, setSelectedBatch] = useState(null)

  // Derive useBatches filters from the active pill
  const filtersMap = {
    ALL:         {},
    FLAGGED:     { anomaly_only: true },
    IN_PROGRESS: { status: undefined }, // handled manually below
    DISPATCHED:  { status: 'DISPATCHED' },
  }

  const { batches: allBatches, flaggedCount } = useBatches({})

  // Manual filtering because IN_PROGRESS covers INTAKE, SEGREGATED, PROCESSING
  const IN_PROGRESS_STATUSES = new Set(['INTAKE', 'SEGREGATED', 'PROCESSING'])
  const filteredBatches = allBatches.filter((b) => {
    if (activeFilter === 'ALL')         return true
    if (activeFilter === 'FLAGGED')     return b.anomaly_flag
    if (activeFilter === 'IN_PROGRESS') return IN_PROGRESS_STATUSES.has(b.status)
    if (activeFilter === 'DISPATCHED')  return b.status === 'DISPATCHED'
    return true
  })

  return (
    <>
      {/* Card wrapper */}
      <div
        className="rounded-2xl flex flex-col"
        style={{ background: 'var(--card)', border: '1px solid var(--border)', height: '100%', overflow: 'hidden' }}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 pt-4 pb-3" style={{ borderBottom: '1px solid var(--border-dim)' }}>
          <h2 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
            Active Batches
          </h2>
          <span
            className="text-xs rounded-full px-2 py-0.5"
            style={{ background: 'var(--teal-dim)', color: 'var(--teal-light)', fontFamily: 'var(--font-mono)' }}
          >
            {filteredBatches.length}
          </span>
        </div>

        {/* Filter pills */}
        <div className="flex gap-1.5 px-4 py-2.5 overflow-x-auto" style={{ borderBottom: '1px solid var(--border-dim)' }}>
          {FILTER_TABS.map((tab) => {
            const active = activeFilter === tab.key
            return (
              <button
                key={tab.key}
                onClick={() => setActiveFilter(tab.key)}
                className="text-xs rounded-full px-3 py-1 shrink-0"
                style={{
                  background: active ? 'var(--teal-dim)' : 'transparent',
                  color: active ? 'var(--teal-light)' : 'var(--text-muted)',
                  border: active ? '1px solid var(--border-active)' : '1px solid transparent',
                  cursor: 'pointer',
                  fontFamily: 'var(--font-mono)',
                  transition: 'all 0.15s',
                }}
              >
                {tab.label}
                {tab.key === 'FLAGGED' && flaggedCount > 0 && (
                  <span style={{ marginLeft: 4, color: 'var(--danger)' }}>{flaggedCount}</span>
                )}
              </button>
            )
          })}
        </div>

        {/* Batch cards — scrollable */}
        <div className="flex flex-col gap-2 p-3 overflow-y-auto" style={{ flex: 1 }}>
          <AnimatePresence mode="popLayout" initial={false}>
            {filteredBatches.length > 0 ? (
              filteredBatches.map((batch) => (
                <motion.div
                  key={batch.batch_id}
                  layout
                  initial={{ opacity: 0, scale: 0.98, y: 10 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.98, transition: { duration: 0.15 } }}
                  transition={{
                    type: "spring",
                    stiffness: 400,
                    damping: 30,
                    mass: 0.8
                  }}
                  onClick={() => setSelectedBatch(batch)}
                >
                  <Card hover glow className="px-3 py-2.5">
                    <div className="flex items-start gap-2">
                      {/* Material chip */}
                      <div
                        className="shrink-0 text-xs font-semibold px-1.5 py-0.5 rounded mt-0.5"
                        style={{
                          background: `${materialColors[batch.material_type]}22`,
                          color: materialColors[batch.material_type],
                          fontFamily: 'var(--font-mono)',
                          fontSize: 10,
                          minWidth: 46,
                          textAlign: 'center',
                        }}
                      >
                        {batch.material_type}
                      </div>

                      {/* Middle: ID + weight */}
                      <div className="flex-1 min-w-0">
                        <p style={{ color: 'var(--text-primary)', fontSize: 12, fontFamily: 'var(--font-mono)', fontWeight: 500, margin: 0, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {batch.batch_id}
                        </p>
                        <p style={{ color: 'var(--text-muted)', fontSize: 11, margin: '1px 0 0' }}>
                          {fmtKg(batch.intake_weight)} intake
                        </p>
                        {/* 5-stage progress bar */}
                        <StageBar status={batch.status} />
                      </div>

                      {/* Right: trust dot + anomaly badge */}
                      <div className="flex flex-col items-end gap-1 shrink-0">
                        <div className="flex items-center gap-1">
                          <span
                            style={{
                              width: 8,
                              height: 8,
                              borderRadius: '50%',
                              background: trustColor(batch.trust_score),
                              display: 'inline-block',
                            }}
                          />
                          <span style={{ color: trustColor(batch.trust_score), fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                            {batch.trust_score}
                          </span>
                        </div>
                        {batch.anomaly_flag && (
                          <Badge variant="danger">
                            <AlertTriangle size={8} /> FLAG
                          </Badge>
                        )}
                      </div>
                    </div>
                  </Card>
                </motion.div>
              ))
            ) : (
              <motion.div
                key="empty-state"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="flex items-center justify-center py-10"
                style={{ color: 'var(--text-muted)', fontSize: 13 }}
              >
                No batches match this filter.
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Drawer (rendered in portal-like pattern outside the card) */}
      <BatchDetailDrawer
        batch={selectedBatch}
        onClose={() => setSelectedBatch(null)}
      />
    </>
  )
}
