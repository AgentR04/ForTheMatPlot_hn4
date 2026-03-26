import { useMemo } from 'react'
import { motion } from 'framer-motion'
import { Shield, CheckCircle, Download, ExternalLink } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import {
  RadialBarChart, RadialBar, ResponsiveContainer, Legend, Tooltip,
} from 'recharts'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { dispatchedBatches } from '../data/batches.js'
import MaterialChip from '../components/ui/MaterialChip.jsx'
import { materialColors } from '../theme/materialTheme.js'
import { totalCarbonSavedKg } from '../data/carbon.js'
import { fmtKg, fmtDate, fmtNumber } from '../utils/formatters.js'

const TOTAL_KG = dispatchedBatches.reduce((a, b) => a + b.current_weight, 0)

const RadialTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null
  return (
    <div
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        borderRadius: 8,
        padding: '6px 10px',
      }}
    >
      <p style={{ color: payload[0].payload.fill, fontSize: 12, fontWeight: 600 }}>
        {payload[0].payload.name}: {fmtKg(payload[0].value)}
      </p>
    </div>
  )
}

export default function Verify() {
  const navigate = useNavigate()

  const radialData = useMemo(() => {
    const by = {}
    dispatchedBatches.forEach((b) => {
      by[b.material_type] = (by[b.material_type] || 0) + b.current_weight
    })
    return Object.entries(by)
      .map(([name, value]) => ({
        name,
        value: Math.round(value),
        fill: materialColors[name] ?? 'var(--teal)',
      }))
      .sort((a, b) => a.value - b.value)
  }, [])

  return (
    <PageWrapper>
      {/* Hero banner */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        className="mb-8 p-8 rounded-2xl text-center"
        style={{
          background: 'linear-gradient(135deg, var(--teal-dim), rgba(34,197,94,0.06))',
          border: '2px solid var(--teal)',
        }}
      >
        <p
          style={{
            fontFamily: 'var(--font-mono)',
            fontSize: 10,
            color: 'var(--text-muted)',
            textTransform: 'uppercase',
            letterSpacing: '0.12em',
            marginBottom: 12,
          }}
        >
          VERIFIED MATERIAL PARTNER
        </p>
        <h1
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 28,
            fontWeight: 900,
            color: 'var(--teal-light)',
            margin: '0 0 8px',
          }}
        >
          CIRCULENS-Verified Recycling Data
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 16 }}>
          March 2026
        </p>
        <div className="flex items-center justify-center gap-3 mb-4">
          <Badge variant="success" dot>✓ EPR Compliant</Badge>
          <Badge variant="success" dot>✓ Carbon Verified</Badge>
        </div>
        <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>
          Issued to: <strong style={{ color: 'var(--text-primary)' }}>GreenBrands India Pvt Ltd</strong>
        </p>
      </motion.div>

      {/* Summary stats — equal-height cards (stretch + shared sub row) */}
      <div className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3 items-stretch">
        {[
          { label: 'Verified Recycled Material', value: fmtKg(TOTAL_KG), sub: 'March 2026', color: 'var(--teal-light)' },
          { label: 'Carbon Avoidance Verified', value: `${fmtNumber(totalCarbonSavedKg)} kg CO₂`, sub: '', color: 'var(--success)' },
          { label: 'Immutable Chain-of-Custody', value: `${dispatchedBatches.length} Passports`, sub: '', color: 'var(--text-primary)' },
        ].map((s, i) => (
          <motion.div
            key={s.label}
            className="flex h-full min-h-0"
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 + i * 0.08 }}
          >
            <Card
              className="flex h-full min-h-[148px] w-full flex-col p-5 text-center"
              style={{ borderColor: 'var(--teal)' }}
            >
              <p
                className="shrink-0"
                style={{
                  fontFamily: 'var(--font-serif)',
                  fontSize: 28,
                  fontWeight: 900,
                  color: s.color,
                  letterSpacing: '-0.5px',
                  margin: '0 0 4px',
                }}
              >
                {s.value}
              </p>
              <p
                className="flex flex-1 items-center justify-center px-0.5 leading-snug"
                style={{ color: 'var(--text-muted)', fontSize: 11, lineHeight: 1.4, margin: 0 }}
              >
                {s.label}
              </p>
              <p
                className="mt-1 shrink-0"
                style={{ color: 'var(--text-muted)', fontSize: 10, minHeight: '1.25em', lineHeight: 1.25 }}
              >
                {s.sub || '\u00a0'}
              </p>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Data Completeness Bar */}
      <Card className="p-5 mb-6">
        <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 12 }}>
          Data Integrity Score · March 2026
        </h3>
        <div className="h-3 rounded-full overflow-hidden mb-3" style={{ background: 'var(--surface)' }}>
          <motion.div
            initial={{ width: 0 }}
            animate={{ width: '94.2%' }}
            transition={{ duration: 1 }}
            className="h-full rounded-full"
            style={{ background: 'var(--success)' }}
          />
        </div>
        <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
          94.2%{' '}
          <span style={{ fontWeight: 400, color: 'var(--text-secondary)' }}>
            of material weight is GPS + weighbridge verified
          </span>
        </p>
        <div className="flex items-center gap-4 mt-2">
          {[
            { color: 'var(--teal)', label: 'GPS-verified collection' },
            { color: 'var(--success)', label: 'Weighbridge-confirmed intake' },
            { color: '#3B82F6', label: 'Sealed passport' },
          ].map((l) => (
            <span key={l.label} className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-muted)' }}>
              <span className="inline-block w-2 h-2 rounded-sm" style={{ background: l.color }} />
              {l.label}
            </span>
          ))}
        </div>
      </Card>

      <div className="grid lg:grid-cols-3 gap-6 mb-6">
        {/* Batch verification table */}
        <div className="lg:col-span-2">
          <Card>
            <div className="px-5 py-4" style={{ borderBottom: '1px solid var(--border-dim)' }}>
              <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, margin: 0 }}>
                Verified Batches · March 2026
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border-dim)' }}>
                    {['Batch ID', 'Material', 'Verified kg', 'Seal Date', 'Passport'].map((h) => (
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
                  {dispatchedBatches.map((b, i) => (
                    <tr
                      key={b.batch_id}
                      style={{
                        borderBottom: '1px solid var(--border-dim)',
                        background: i % 2 === 1 ? 'var(--surface)' : 'transparent',
                      }}
                    >
                      <td className="px-4 py-3">
                        <span style={{ fontFamily: 'var(--font-mono)', fontSize: 12, color: 'var(--text-primary)' }}>
                          {b.batch_id}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <MaterialChip material={b.material_type} />
                      </td>
                      <td
                        className="px-4 py-3"
                        style={{
                          fontFamily: 'var(--font-mono)',
                          color: 'var(--teal-light)',
                          fontSize: 12,
                          fontWeight: 600,
                        }}
                      >
                        {fmtKg(b.current_weight)}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--text-secondary)', fontSize: 12 }}>
                        {fmtDate(b.dispatch_date)}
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
                          View → <ExternalLink size={10} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="px-4 py-3" style={{ color: 'var(--text-muted)', fontSize: 11, lineHeight: 1.6 }}>
              All weights confirmed on certified weighbridges. Batch passports are permanent public records.
            </p>
          </Card>
        </div>

        {/* Material Composition RadialBarChart */}
        <div>
          <Card className="p-5">
            <h3 style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 600, marginBottom: 8 }}>
              Material Composition · Verified
            </h3>
            <ResponsiveContainer width="100%" height={260}>
              <RadialBarChart
                cx="50%"
                cy="50%"
                innerRadius="20%"
                outerRadius="90%"
                data={radialData}
                startAngle={180}
                endAngle={0}
                barSize={14}
              >
                <RadialBar
                  background={{ fill: 'var(--surface)' }}
                  dataKey="value"
                  cornerRadius={4}
                />
                <Tooltip content={<RadialTooltip />} />
              </RadialBarChart>
            </ResponsiveContainer>
            <div className="flex flex-wrap gap-x-4 gap-y-2 mt-2">
              {radialData.map((d) => (
                <span key={d.name} className="flex items-center gap-1.5 text-xs" style={{ color: 'var(--text-secondary)' }}>
                  <span className="inline-block w-2.5 h-2.5 rounded-sm" style={{ background: d.fill }} />
                  {d.name} ({fmtKg(d.value)})
                </span>
              ))}
            </div>
          </Card>
        </div>
      </div>

      {/* EPR Download */}
      <Card className="p-5 mb-6">
        <button
          onClick={() => navigate('/epr')}
          className="w-full py-4 rounded-xl text-sm font-medium flex items-center justify-center gap-3"
          style={{
            background: 'var(--teal)',
            border: 'none',
            color: '#fff',
            cursor: 'pointer',
            fontSize: 14,
            fontFamily: 'var(--font-sans)',
          }}
        >
          <Download size={16} />
          Download EPR Compliance Report (PDF)
        </button>
        <p className="text-center mt-3" style={{ color: 'var(--text-muted)', fontSize: 11 }}>
          For MoEFCC submission. Includes batch-level passport QR codes.
        </p>
      </Card>

      {/* Disclaimer footer */}
      <div
        className="p-4 rounded-xl mb-4"
        style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}
      >
        <p style={{ color: 'var(--text-muted)', fontSize: 11, lineHeight: 1.7 }}>
          This data represents verified material flows tracked by CIRCULENS. Verification is
          based on digital records from facility operations. All weights confirmed on certified
          industrial weighbridges. Anomalies are automatically flagged and reviewed by facility
          management before EPR certification.
        </p>
      </div>
    </PageWrapper>
  )
}
