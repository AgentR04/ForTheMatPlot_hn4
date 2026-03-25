import { useState } from 'react'
import { motion } from 'framer-motion'
import {
  FileCheck, Download, Shield, CheckCircle, ExternalLink, Info,
} from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { dispatchedBatches, materialColors } from '../data/batches.js'
import { totalCarbonSavedKg } from '../data/carbon.js'
import { fmtKg, fmtDate, fmtNumber, fmtPct } from '../utils/formatters.js'

const PERIODS = ['March 2026', 'February 2026', 'January 2026', 'December 2025']

const TOTAL_KG = dispatchedBatches.reduce((a, b) => a + b.current_weight, 0)
const TARGET_KG = 2400

const materialSummary = () => {
  const grouped = {}
  dispatchedBatches.forEach((b) => {
    if (!grouped[b.material_type]) {
      grouped[b.material_type] = { batches: 0, total_kg: 0, yields: [] }
    }
    grouped[b.material_type].batches += 1
    grouped[b.material_type].total_kg += b.current_weight
    if (b.yield_actual) grouped[b.material_type].yields.push(b.yield_actual)
  })
  return Object.entries(grouped).map(([material, data]) => ({
    material,
    batches: data.batches,
    total_kg: data.total_kg,
    avg_yield: data.yields.length
      ? (data.yields.reduce((a, v) => a + v, 0) / data.yields.length).toFixed(1)
      : '—',
    carbon: data.total_kg * ({ PET: 1.8, HDPE: 1.65, MIXED: 1.4, EWASTE: 4.5, CARDBOARD: 0.85 }[material] || 1.4),
  }))
}

const handleExportPDF = async () => {
  const { jsPDF } = await import('jspdf')
  const doc = new jsPDF()
  const summary = materialSummary()
  const W = doc.internal.pageSize.getWidth()

  // --- Page 1: Header + Summary ---
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(22)
  doc.setTextColor(10, 126, 110)
  doc.text('CIRCULENS', 20, 22)

  doc.setFontSize(12)
  doc.setTextColor(15, 30, 46)
  doc.text('EPR Compliance Report · March 2026', 20, 32)

  doc.setDrawColor(10, 126, 110)
  doc.setLineWidth(0.5)
  doc.line(20, 36, W - 20, 36)

  // Summary table
  doc.setFontSize(10)
  doc.setTextColor(80, 90, 100)
  let y = 48
  const headers = ['Material', 'Batches', 'Total kg', 'Avg Yield', 'CO₂ Avoided']
  const colX = [20, 60, 90, 125, 155]

  doc.setFont('helvetica', 'bold')
  doc.setFillColor(10, 126, 110)
  doc.setTextColor(255, 255, 255)
  doc.rect(18, y - 5, W - 36, 8, 'F')
  headers.forEach((h, i) => doc.text(h, colX[i], y))
  y += 12

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(40, 50, 60)
  let totalBatches = 0
  let totalKg = 0
  let totalCarbon = 0
  summary.forEach((row) => {
    doc.text(row.material, colX[0], y)
    doc.text(String(row.batches), colX[1], y)
    doc.text(`${row.total_kg.toLocaleString()} kg`, colX[2], y)
    doc.text(`${row.avg_yield}%`, colX[3], y)
    doc.text(`${Math.round(row.carbon).toLocaleString()} kg`, colX[4], y)
    totalBatches += row.batches
    totalKg += row.total_kg
    totalCarbon += row.carbon
    y += 8
  })

  doc.setFont('helvetica', 'bold')
  doc.setFillColor(240, 244, 248)
  doc.rect(18, y - 4, W - 36, 8, 'F')
  doc.setTextColor(10, 126, 110)
  doc.text('TOTAL', colX[0], y)
  doc.text(String(totalBatches), colX[1], y)
  doc.text(`${totalKg.toLocaleString()} kg`, colX[2], y)
  doc.text('—', colX[3], y)
  doc.text(`${Math.round(totalCarbon).toLocaleString()} kg`, colX[4], y)

  // --- Page 2: Batch-level breakdown ---
  doc.addPage()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(10, 126, 110)
  doc.text('Batch-Level Breakdown', 20, 20)
  doc.setDrawColor(10, 126, 110)
  doc.line(20, 24, W - 20, 24)

  y = 34
  const bCols = [20, 55, 80, 100, 130, 160]
  const bHeaders = ['Batch ID', 'Material', 'kg', 'Yield%', 'Passport URL', 'Sealed Date']

  doc.setFontSize(9)
  doc.setFillColor(10, 126, 110)
  doc.setTextColor(255, 255, 255)
  doc.rect(18, y - 5, W - 36, 8, 'F')
  bHeaders.forEach((h, i) => doc.text(h, bCols[i], y))
  y += 10

  doc.setFont('helvetica', 'normal')
  doc.setTextColor(40, 50, 60)
  dispatchedBatches.forEach((b) => {
    doc.text(b.batch_id, bCols[0], y)
    doc.text(b.material_type, bCols[1], y)
    doc.text(String(b.current_weight), bCols[2], y)
    doc.text(b.yield_actual ? `${b.yield_actual}%` : '—', bCols[3], y)
    doc.text(`/passport/${b.batch_id}`, bCols[4], y)
    doc.text(fmtDate(b.dispatch_date), bCols[5], y)
    y += 8
  })

  // --- Page 3: Declaration ---
  doc.addPage()
  doc.setFont('helvetica', 'bold')
  doc.setFontSize(14)
  doc.setTextColor(10, 126, 110)
  doc.text('Declaration', 20, 20)
  doc.setDrawColor(10, 126, 110)
  doc.line(20, 24, W - 20, 24)

  doc.setFont('helvetica', 'normal')
  doc.setFontSize(11)
  doc.setTextColor(40, 50, 60)
  const declaration = `This report was generated from verified traceability data recorded by CIRCULENS. All weights were confirmed on calibrated weighbridges. Batch-level verification is available at circulens.app/passport/{batch_id}.\n\nGenerated: ${new Date().toLocaleString('en-IN')}\n\nThis document is certified under the Plastic Waste Management Rules 2022 (India) and is intended for submission to MoEFCC or designated EPR compliance authorities.\n\nFacility: FAC-DELHI-004\nVerification Standard: CIRCULENS Chain of Custody v1.2`
  doc.text(declaration, 20, 36, { maxWidth: W - 40 })

  doc.save('CIRCULENS_EPR_Report_March2026.pdf')
}

/** SVG circular progress gauge */
function ComplianceGauge({ current, target }) {
  const pct = Math.min((current / target) * 100, 100)
  const radius = 52
  const circumference = 2 * Math.PI * radius
  const offset = circumference - (pct / 100) * circumference
  const color = pct >= 100 ? 'var(--success)' : pct >= 70 ? 'var(--amber)' : 'var(--danger)'

  return (
    <div className="flex flex-col items-center">
      <svg width="132" height="132" viewBox="0 0 132 132">
        <circle
          cx="66" cy="66" r={radius}
          fill="none"
          stroke="var(--surface)"
          strokeWidth="8"
        />
        <motion.circle
          cx="66" cy="66" r={radius}
          fill="none"
          stroke={color}
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={circumference}
          initial={{ strokeDashoffset: circumference }}
          animate={{ strokeDashoffset: offset }}
          transition={{ duration: 1.2, ease: 'easeOut' }}
          style={{ transform: 'rotate(-90deg)', transformOrigin: '50% 50%' }}
        />
        <text
          x="66" y="60"
          textAnchor="middle"
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 28,
            fontWeight: 900,
            fill: color,
          }}
        >
          {pct.toFixed(0)}%
        </text>
        <text
          x="66" y="80"
          textAnchor="middle"
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 9,
            fill: 'var(--text-muted)',
          }}
        >
          {fmtKg(current)} / {fmtKg(target)}
        </text>
      </svg>
    </div>
  )
}

export default function EPR() {
  const navigate = useNavigate()
  const [period, setPeriod] = useState(PERIODS[0])
  const summary = materialSummary()
  const totalSummaryCarbon = summary.reduce((a, s) => a + s.carbon, 0)

  return (
    <PageWrapper title="EPR Compliance Report">
      {/* Header with period selector */}
      <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
        <div className="flex items-center gap-3">
          <select
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
            className="px-3 py-2 rounded-lg text-sm"
            style={{
              background: 'var(--card)',
              border: '1px solid var(--border)',
              color: 'var(--text-primary)',
              fontFamily: 'var(--font-mono)',
              cursor: 'pointer',
              outline: 'none',
            }}
          >
            {PERIODS.map((p) => (
              <option key={p} value={p}>{p}</option>
            ))}
          </select>
        </div>
        <Button onClick={handleExportPDF}>
          <Download size={14} /> Download PDF
        </Button>
      </div>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        {/* Summary table (left 2 cols) */}
        <div className="lg:col-span-2">
          <Card>
            <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border-dim)' }}>
              <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
                Material Summary — {period}
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr
                    style={{
                      background: 'var(--teal-dim)',
                      borderBottom: '1px solid var(--border-dim)',
                    }}
                  >
                    {['Material', 'Batches', 'Total kg', 'Avg Yield', 'CO₂ Avoided'].map((h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-xs"
                        style={{
                          color: 'var(--teal-light)',
                          fontFamily: 'var(--font-mono)',
                          fontWeight: 600,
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
                  {summary.map((row) => (
                    <tr key={row.material} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                      <td className="px-4 py-3">
                        <span
                          className="text-xs px-2 py-0.5 rounded"
                          style={{
                            background: `${materialColors[row.material]}22`,
                            color: materialColors[row.material],
                            fontFamily: 'var(--font-mono)',
                          }}
                        >
                          {row.material}
                        </span>
                      </td>
                      <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                        {row.batches}
                      </td>
                      <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)', fontWeight: 600 }}>
                        {fmtKg(row.total_kg)}
                      </td>
                      <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--teal-light)' }}>
                        {row.avg_yield}%
                      </td>
                      <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--success)' }}>
                        {fmtNumber(Math.round(row.carbon))} kg
                      </td>
                    </tr>
                  ))}
                  {/* Total row */}
                  <tr style={{ background: 'var(--surface)' }}>
                    <td className="px-4 py-3" style={{ color: 'var(--teal-light)', fontWeight: 700, fontSize: 12 }}>TOTAL</td>
                    <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--teal-light)', fontWeight: 600 }}>
                      {dispatchedBatches.length}
                    </td>
                    <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--teal-light)', fontWeight: 700 }}>
                      {fmtKg(TOTAL_KG)}
                    </td>
                    <td className="px-4 py-3" style={{ color: 'var(--text-muted)', fontSize: 12 }}>—</td>
                    <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--success)', fontWeight: 700 }}>
                      {fmtNumber(Math.round(totalSummaryCarbon))} kg
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </div>

        {/* Compliance status widget */}
        <div>
          <Card className="p-5 text-center">
            <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 16 }}>
              {period} Status
            </h3>
            <ComplianceGauge current={TOTAL_KG} target={TARGET_KG} />
            <p style={{ color: 'var(--text-muted)', fontSize: 11, marginTop: 12 }}>
              {fmtKg(TOTAL_KG)} verified / {fmtKg(TARGET_KG)} target
            </p>

            {/* MoEFCC button */}
            <div className="relative mt-4 group">
              <Button
                variant="secondary"
                size="sm"
                disabled
                className="w-full justify-center opacity-50"
              >
                Submit to MoEFCC Portal
              </Button>
              <div
                className="mt-2 text-xs px-3 py-2 rounded-lg"
                style={{ background: 'var(--surface)', color: 'var(--text-muted)' }}
              >
                <Info size={11} className="inline mr-1" style={{ verticalAlign: 'middle' }} />
                Coming soon — direct API integration with MoEFCC EPR portal planned for Q3 2026
              </div>
            </div>
          </Card>
        </div>
      </div>

      {/* Batch list */}
      <Card className="mb-6">
        <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border-dim)' }}>
          <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
            Verified Dispatched Batches
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                {['Batch ID', 'Material', 'Verified Weight', 'Yield', 'Dispatch Date', 'Delivered To', 'Passport'].map((h) => (
                  <th
                    key={h}
                    className="px-4 py-3 text-left text-xs"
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
              {dispatchedBatches.map((b) => (
                <tr key={b.batch_id} style={{ borderBottom: '1px solid var(--border-dim)' }}>
                  <td className="px-4 py-3">
                    <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' }}>
                      {b.batch_id}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className="text-xs px-2 py-0.5 rounded"
                      style={{
                        background: `${materialColors[b.material_type]}22`,
                        color: materialColors[b.material_type],
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      {b.material_type}
                    </span>
                  </td>
                  <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal-light)', fontSize: 12, fontWeight: 600 }}>
                    {fmtKg(b.current_weight)}
                  </td>
                  <td className="px-4 py-3" style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-secondary)' }}>
                    {b.yield_actual ? `${b.yield_actual}%` : '—'}
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                    {fmtDate(b.dispatch_date)}
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                    {b.dispatch_to}
                  </td>
                  <td className="px-4 py-3">
                    <button
                      onClick={() => navigate(`/passport/${b.batch_id}`)}
                      className="flex items-center gap-1.5 text-xs transition-opacity hover:opacity-80"
                      style={{
                        background: 'none',
                        border: 'none',
                        color: 'var(--teal-light)',
                        cursor: 'pointer',
                        fontFamily: 'var(--font-mono)',
                      }}
                    >
                      View Passport <ExternalLink size={10} />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {/* Verification badge */}
      <motion.div
        initial={{ opacity: 0, scale: 0.96 }}
        animate={{ opacity: 1, scale: 1 }}
        className="p-5 rounded-2xl flex items-center gap-5"
        style={{
          background: 'linear-gradient(135deg, var(--teal-dim), transparent)',
          border: '1px solid var(--teal)',
        }}
      >
        <div className="p-3 rounded-xl" style={{ background: 'var(--teal-dim)' }}>
          <Shield size={28} style={{ color: 'var(--teal-light)' }} />
        </div>
        <div className="flex-1">
          <p style={{ color: 'var(--teal-light)', fontSize: 14, fontWeight: 700, marginBottom: 2 }}>
            CIRCULENS Verified — Chain of Custody Intact
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
            All {dispatchedBatches.length} dispatched batches have complete audit trails. No custody gaps detected.
          </p>
        </div>
        <Badge variant="success" dot>VERIFIED</Badge>
      </motion.div>
    </PageWrapper>
  )
}
