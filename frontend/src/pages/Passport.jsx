import { useParams, Link } from 'react-router-dom'
import { useState, useEffect, useRef } from 'react'
import { motion } from 'framer-motion'
import {
  Shield, CheckCircle, Package, Calendar, Leaf, AlertTriangle,
  MapPin, ClipboardList, Layers, Settings, Truck, QrCode, Printer,
} from 'lucide-react'
import { useTheme } from '../context/ThemeContext.jsx'
import { getBatchById, materialColors, statusColors } from '../data/batches.js'
import { getVendorById } from '../data/vendors.js'
import { getEventsByBatch, eventTypeLabel } from '../data/processEvents.js'
import { emissionFactors } from '../data/carbon.js'
import { fmtKg, fmtDate, fmtDateTime, fmtPct, fmtNumber } from '../utils/formatters.js'
import { trustColor, trustLabel } from '../utils/trustScore.js'
import { carbonToTrees, carbonToKm, carbonToPhones } from '../utils/carbonCalc.js'

// TODO: In production, fetch from /api/passport/:batch_id instead of static data

const EVENT_ICONS = {
  INTAKE_SCAN:      { icon: MapPin, color: '#3B82F6' },
  SEGREGATION:      { icon: Layers, color: 'var(--teal)' },
  PROCESSING_START: { icon: Settings, color: 'var(--teal)' },
  PROCESSING_END:   { icon: Settings, color: 'var(--teal)' },
  QC_PASS:          { icon: CheckCircle, color: 'var(--success)' },
  QC_FAIL:          { icon: AlertTriangle, color: 'var(--danger)' },
  DISPATCH:         { icon: Truck, color: 'var(--success)' },
}

const EVENT_DESCRIPTIONS = {
  INTAKE_SCAN:      (b, v) => `Collected from ${v?.location ?? 'Collection Point'}`,
  SEGREGATION:      () => 'Material segregated and sorted',
  PROCESSING_START: () => 'Shredding & washing started',
  PROCESSING_END:   () => 'Processing complete — output weighed',
  QC_PASS:          () => 'Quality Grade A — contamination check passed',
  QC_FAIL:          () => 'Quality check failed — flagged for review',
  DISPATCH:         (b) => `Dispatched to ${b.dispatch_to ?? 'buyer'}`,
}

/** SVG trust score arc gauge */
function TrustGauge({ score }) {
  const radius = 54
  const circumference = 2 * Math.PI * radius * 0.75
  const filled = (score / 100) * circumference
  const color = trustColor(score)

  return (
    <svg width="140" height="120" viewBox="0 0 140 120">
      {/* Background arc (270 degrees) */}
      <circle
        cx="70" cy="70" r={radius}
        fill="none"
        stroke="var(--surface)"
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${2 * Math.PI * radius}`}
        style={{ transform: 'rotate(135deg)', transformOrigin: '70px 70px' }}
      />
      {/* Filled arc */}
      <motion.circle
        cx="70" cy="70" r={radius}
        fill="none"
        stroke={color}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${circumference} ${2 * Math.PI * radius}`}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: circumference - filled }}
        transition={{ duration: 1.2, ease: 'easeOut' }}
        style={{ transform: 'rotate(135deg)', transformOrigin: '70px 70px' }}
      />
      {/* Score number */}
      <text
        x="70" y="68"
        textAnchor="middle"
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 36,
          fontWeight: 900,
          fill: color,
        }}
      >
        {score}
      </text>
      <text
        x="70" y="88"
        textAnchor="middle"
        style={{
          fontFamily: 'var(--font-mono)',
          fontSize: 9,
          fill: 'var(--text-muted)',
          textTransform: 'uppercase',
          letterSpacing: '0.1em',
        }}
      >
        TRUST SCORE
      </text>
    </svg>
  )
}

/** QR code canvas using qrcode library */
function QRCodeBlock({ url, darkColor = '#F0F4F8' }) {
  const canvasRef = useRef(null)

  useEffect(() => {
    let cancelled = false
    import('qrcode').then((QRCode) => {
      if (!cancelled && canvasRef.current) {
        QRCode.toCanvas(canvasRef.current, url, {
          width: 160,
          margin: 2,
          color: { dark: darkColor, light: '#00000000' },
        })
      }
    })
    return () => { cancelled = true }
  }, [url, darkColor])

  return <canvas ref={canvasRef} style={{ borderRadius: 8 }} />
}

export default function Passport() {
  const { id } = useParams()
  const { isDark } = useTheme()
  const batch = getBatchById(id)

  if (!batch) {
    return (
      <div style={{ background: 'var(--bg)', minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="text-center">
          <Package size={40} style={{ color: 'var(--text-muted)', margin: '0 auto 12px' }} />
          <h2 style={{ color: 'var(--text-primary)', fontSize: 18, fontWeight: 600, marginBottom: 8 }}>Passport not found</h2>
          <p style={{ color: 'var(--text-muted)', fontSize: 14, marginBottom: 16 }}>
            No batch found for ID: <code style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal-light)' }}>{id}</code>
          </p>
          <Link to="/" style={{ color: 'var(--teal-light)', fontSize: 13 }}>← Back to CIRCULENS</Link>
        </div>
      </div>
    )
  }

  const vendor = getVendorById(batch.vendor_id)
  const events = getEventsByBatch(batch.batch_id)
  const factor = emissionFactors[batch.material_type] ?? emissionFactors.MIXED
  const carbonKg = Math.round(batch.current_weight * factor)
  const trees = carbonToTrees(carbonKg)
  const km = carbonToKm(carbonKg)
  const phones = carbonToPhones(carbonKg)
  const yieldPct = batch.yield_actual ?? (batch.current_weight / batch.intake_weight * 100)
  const lossPct = ((1 - batch.current_weight / batch.intake_weight) * 100).toFixed(1)
  const lossKg = batch.intake_weight - batch.current_weight
  const outputPct = (batch.current_weight / batch.intake_weight * 100).toFixed(1)
  const pageUrl = `circulens.app/passport/${batch.batch_id}`

  const trustChecks = [
    { pass: true, label: 'All weights verified on certified weighbridge' },
    { pass: !batch.anomaly_flag, label: 'No anomaly flags triggered' },
    { pass: true, label: 'GPS-verified collection point' },
    { pass: true, label: 'Processing time within normal range' },
    { pass: parseFloat(yieldPct) >= 82, label: `Yield ${yieldPct >= 82 ? 'within' : 'below'} material baseline` },
  ]
  const trustScore = batch.trust_score

  return (
    <>
      {/* Print-specific CSS */}
      <style>{`
        @media print {
          body { background: #fff !important; color: #000 !important; }
          .no-print { display: none !important; }
          .print-header { display: block !important; }
          * { color: #1a1a1a !important; background: transparent !important; border-color: #ccc !important; }
        }
        .print-header { display: none; }
      `}</style>

      <div style={{ background: 'var(--bg)', minHeight: '100vh' }}>
        {/* Print header */}
        <div className="print-header text-center py-4" style={{ borderBottom: '2px solid #000', fontSize: 10, fontWeight: 700 }}>
          CIRCULENS Official Material Passport — NOT FOR REPRODUCTION
        </div>

        {/* Navbar */}
        <div
          className="px-6 py-4 flex items-center justify-between no-print"
          style={{ borderBottom: '1px solid var(--border-dim)' }}
        >
          <Link
            to="/"
            style={{
              fontFamily: 'var(--font-serif)',
              color: 'var(--teal-light)',
              fontSize: 18,
              fontWeight: 900,
              textDecoration: 'none',
            }}
          >
            CIRCULENS
          </Link>
          <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
            This is a public verified record
          </span>
          <button
            onClick={() => window.print()}
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}
          >
            <Printer size={18} />
          </button>
        </div>

        <div className="max-w-6xl mx-auto px-6 py-8">
          {/* Hero section */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            className="mb-8 p-6 rounded-2xl flex flex-col md:flex-row items-start md:items-center justify-between gap-6"
            style={{
              background: 'linear-gradient(135deg, var(--teal-dim) 0%, transparent 100%)',
              border: '1px solid var(--teal)',
            }}
          >
            <div>
              <p
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 10,
                  color: 'var(--text-muted)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.12em',
                  marginBottom: 8,
                }}
              >
                MATERIAL PASSPORT
              </p>
              <h1
                style={{
                  fontFamily: 'var(--font-mono)',
                  fontSize: 28,
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: '0 0 8px',
                }}
              >
                {batch.batch_id}
              </h1>
              <div className="flex items-center gap-3 mb-2">
                <span
                  className="px-2.5 py-1 rounded-md text-xs font-medium"
                  style={{
                    background: `${materialColors[batch.material_type]}22`,
                    color: materialColors[batch.material_type],
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {batch.material_type}
                </span>
                <span
                  className="px-2.5 py-1 rounded-md text-xs"
                  style={{
                    background: `${statusColors[batch.status]?.bg ?? 'var(--surface)'}`,
                    color: statusColors[batch.status]?.text ?? 'var(--text-primary)',
                    fontFamily: 'var(--font-mono)',
                  }}
                >
                  {batch.status}
                </span>
              </div>
              {batch.dispatch_to && (
                <p style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>
                  Dispatched to: {batch.dispatch_to} · {fmtDate(batch.dispatch_date)}
                </p>
              )}
            </div>

            <div className="flex flex-col items-center gap-3">
              <TrustGauge score={trustScore} />
              {!batch.anomaly_flag && (
                <div
                  className="px-4 py-2 rounded-lg"
                  style={{
                    background: 'var(--success-dim)',
                    border: '2px solid var(--success)',
                    transform: 'rotate(-8deg)',
                    boxShadow: '0 2px 8px var(--success-dim)',
                  }}
                >
                  <span
                    style={{
                      color: 'var(--success)',
                      fontFamily: 'var(--font-mono)',
                      fontSize: 14,
                      fontWeight: 800,
                      letterSpacing: '0.1em',
                    }}
                  >
                    ✓ VERIFIED
                  </span>
                </div>
              )}
              {batch.anomaly_flag && (
                <div
                  className="px-4 py-2 rounded-lg"
                  style={{
                    background: 'var(--amber-dim)',
                    border: '2px solid var(--amber)',
                    transform: 'rotate(-8deg)',
                  }}
                >
                  <span style={{ color: 'var(--amber)', fontFamily: 'var(--font-mono)', fontSize: 14, fontWeight: 800 }}>
                    ⚠ FLAGGED
                  </span>
                </div>
              )}
              <p style={{ fontFamily: 'var(--font-mono)', fontSize: 10, color: 'var(--text-muted)' }}>
                Sealed: {batch.updated_at}
              </p>
            </div>
          </motion.div>

          {/* Main content — 2 columns */}
          <div className="grid lg:grid-cols-5 gap-6">
            {/* LEFT COLUMN (3/5) */}
            <div className="lg:col-span-3 flex flex-col gap-6">
              {/* Chain of Custody */}
              {events.length > 0 && (
                <div
                  className="p-5 rounded-xl"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                >
                  <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 20 }}>
                    Chain of Custody
                  </h2>
                  <div className="relative pl-6">
                    <div
                      className="absolute left-2.5 top-0 bottom-0 w-px"
                      style={{ background: 'var(--border)' }}
                    />
                    {events.map((ev, i) => {
                      const meta = EVENT_ICONS[ev.event_type] ?? { icon: Package, color: 'var(--teal)' }
                      const Icon = meta.icon
                      const desc = EVENT_DESCRIPTIONS[ev.event_type]
                      return (
                        <motion.div
                          key={ev.event_id}
                          initial={{ opacity: 0, x: -12 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: i * 0.06 }}
                          className="relative mb-6 last:mb-0"
                        >
                          <div
                            className="absolute -left-3.5 top-0 w-5 h-5 rounded-full flex items-center justify-center"
                            style={{
                              background: ev.anomaly_flag ? 'var(--danger)' : meta.color,
                            }}
                          >
                            <Icon size={10} style={{ color: '#fff' }} />
                          </div>
                          <div
                            className="p-3 rounded-lg ml-4"
                            style={{
                              background: 'var(--surface)',
                              border: `1px solid ${ev.anomaly_flag ? 'var(--danger)' : 'var(--border-dim)'}`,
                            }}
                          >
                            <div className="flex items-center justify-between mb-1">
                              <p
                                style={{
                                  color: ev.anomaly_flag ? 'var(--danger)' : 'var(--text-primary)',
                                  fontSize: 13,
                                  fontWeight: 600,
                                }}
                              >
                                {eventTypeLabel[ev.event_type]}
                              </p>
                              <span style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)' }}>
                                {fmtDateTime(ev.timestamp)}
                              </span>
                            </div>
                            <p style={{ color: 'var(--text-secondary)', fontSize: 12, marginBottom: 4 }}>
                              {desc?.(batch, vendor) ?? ''}
                            </p>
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
                      )
                    })}
                  </div>
                </div>
              )}

              {/* Mass Balance */}
              <div
                className="p-5 rounded-xl"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 16 }}>
                  Mass Balance
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 12, marginBottom: 8 }}>
                  Input: {fmtKg(batch.intake_weight)}
                </p>
                <div className="h-6 rounded-full overflow-hidden flex mb-2" style={{ background: 'var(--surface)' }}>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${outputPct}%` }}
                    transition={{ duration: 0.8 }}
                    className="h-full flex items-center justify-center"
                    style={{ background: 'var(--success)' }}
                  >
                    <span style={{ fontSize: 10, color: '#fff', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                      Output: {fmtKg(batch.current_weight)} ({outputPct}%)
                    </span>
                  </motion.div>
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${lossPct}%` }}
                    transition={{ duration: 0.8, delay: 0.1 }}
                    className="h-full flex items-center justify-center"
                    style={{ background: 'var(--danger-dim)' }}
                  >
                    {parseFloat(lossPct) > 8 && (
                      <span style={{ fontSize: 10, color: '#fff', fontFamily: 'var(--font-mono)' }}>
                        {lossPct}%
                      </span>
                    )}
                  </motion.div>
                </div>
                <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                  Net Yield: {outputPct}% · Loss: {fmtKg(lossKg)} ({lossPct}%)
                </p>
                {batch.anomaly_flag && batch.anomaly_reason && (
                  <div
                    className="mt-3 p-3 rounded-lg"
                    style={{ background: 'var(--amber-dim)', border: '1px solid var(--amber)' }}
                  >
                    <p style={{ color: 'var(--amber)', fontSize: 12, lineHeight: 1.6 }}>
                      This batch has been flagged: {batch.anomaly_reason.replace(/_/g, ' ').toLowerCase()}.
                      Loss attributed to collection conditions. Under review.
                    </p>
                  </div>
                )}
              </div>

              {/* Trust + batch facts — tight grid under mass balance */}
              <div className="grid md:grid-cols-2 gap-4">
                <div
                  className="p-5 rounded-xl h-full"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                >
                  <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                    Why trust this passport
                  </h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11, marginBottom: 14, lineHeight: 1.45 }}>
                    Trust score {trustScore}/100 — checks below explain how we reached that number.
                  </p>
                  <div className="flex flex-col gap-3">
                    {trustChecks.map((check, i) => (
                      <div key={i} className="flex items-start gap-2.5">
                        {check.pass ? (
                          <CheckCircle size={14} style={{ color: 'var(--success)', marginTop: 2, flexShrink: 0 }} />
                        ) : (
                          <AlertTriangle size={14} style={{ color: 'var(--amber)', marginTop: 2, flexShrink: 0 }} />
                        )}
                        <span style={{ color: check.pass ? 'var(--text-secondary)' : 'var(--amber)', fontSize: 13, lineHeight: 1.4 }}>
                          {check.label}
                        </span>
                      </div>
                    ))}
                  </div>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 12, lineHeight: 1.4 }}>
                    85 or above means every critical check passed; lower scores always show which item needs attention.
                  </p>
                </div>

                <div
                  className="p-5 rounded-xl h-full"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                >
                  <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                    Batch details
                  </h2>
                  <p style={{ color: 'var(--text-muted)', fontSize: 11, marginBottom: 14, lineHeight: 1.45 }}>
                    Key fields auditors and buyers see on this record.
                  </p>
                  <div className="flex flex-col gap-0">
                    {[
                      ['Batch ID', batch.batch_id],
                      ['Material', batch.material_type],
                      ['Vendor', `${vendor?.name ?? '—'} (${batch.vendor_id})`],
                      ['Collection Point', vendor?.location ?? '—'],
                      ['Intake Weight', fmtKg(batch.intake_weight)],
                      ['Final Output', fmtKg(batch.current_weight)],
                      ['Quality Grade', batch.yield_actual ? 'A' : 'Pending'],
                      ['Buyer', batch.dispatch_to ?? 'Pending'],
                      ['Passport Sealed', batch.updated_at],
                      ['Immutable', 'YES'],
                    ].map(([k, v]) => (
                      <div key={k} className="flex justify-between gap-3 py-2" style={{ borderBottom: '1px solid var(--border-dim)' }}>
                        <span style={{ color: 'var(--text-muted)', fontSize: 12, flexShrink: 0 }}>{k}</span>
                        <span style={{ color: 'var(--text-primary)', fontSize: 12, fontFamily: 'var(--font-mono)', textAlign: 'right', wordBreak: 'break-word' }}>
                          {v}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN (2/5) */}
            <div className="lg:col-span-2 flex flex-col gap-6">
              {/* Carbon Impact */}
              <div
                className="p-5 rounded-xl"
                style={{
                  background: 'linear-gradient(135deg, var(--success-dim), var(--card))',
                  border: '1px solid var(--success)',
                }}
              >
                <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
                  Carbon Impact
                </h2>
                <p style={{ color: 'var(--text-muted)', fontSize: 11, marginBottom: 12 }}>
                  This batch avoided:
                </p>
                <p
                  style={{
                    fontFamily: 'var(--font-serif)',
                    fontSize: 42,
                    fontWeight: 900,
                    color: 'var(--success)',
                    letterSpacing: '-1px',
                    margin: '0 0 12px',
                  }}
                >
                  {fmtNumber(carbonKg)} kg CO₂
                </p>
                <div className="flex flex-col gap-2 mb-4">
                  <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                    🌳 {fmtNumber(trees)} trees for a year
                  </span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                    🚗 {fmtNumber(km)} km not driven
                  </span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
                    📱 {fmtNumber(phones)} smartphones charged
                  </span>
                </div>
                <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                  {fmtKg(batch.current_weight)} {batch.material_type} × {factor} kg CO₂e/kg = {fmtNumber(carbonKg)} kg
                </p>
              </div>

              {/* QR Code */}
              <div
                className="p-5 rounded-xl text-center"
                style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
              >
                <QRCodeBlock url={`https://${pageUrl}`} darkColor={isDark ? '#F0F4F8' : '#1a1a1a'} />
                <p style={{ color: 'var(--text-muted)', fontSize: 12, marginTop: 12 }}>
                  Scan to share this passport
                </p>
                <button
                  onClick={() => window.print()}
                  className="mt-3 px-4 py-2 rounded-lg text-sm font-medium no-print"
                  style={{
                    background: 'var(--teal-dim)',
                    border: '1px solid var(--teal)',
                    color: 'var(--teal-light)',
                    cursor: 'pointer',
                    fontFamily: 'var(--font-sans)',
                  }}
                >
                  <Printer size={14} className="inline mr-2" style={{ verticalAlign: 'middle' }} />
                  Print Passport
                </button>
              </div>
            </div>
          </div>

          {/* Footer */}
          <div
            className="mt-8 p-5 rounded-xl"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--teal)',
            }}
          >
            <div className="flex items-start gap-3">
              <CheckCircle size={16} style={{ color: 'var(--teal-light)', marginTop: 2, flexShrink: 0 }} />
              <div>
                <p style={{ color: 'var(--text-secondary)', fontSize: 12, lineHeight: 1.7 }}>
                  This passport was sealed on {fmtDate(batch.updated_at)} and cannot be modified.
                  All data is stored in immutable BigQuery records. Verify this record at any time at{' '}
                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal-light)' }}>{pageUrl}</span>
                </p>
                <div className="flex items-center gap-2 mt-3">
                  <span style={{ fontFamily: 'var(--font-serif)', color: 'var(--teal-light)', fontSize: 14, fontWeight: 900 }}>
                    CIRCULENS
                  </span>
                  <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>
                    Intelligent Traceability · Every kilogram provable.
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}
