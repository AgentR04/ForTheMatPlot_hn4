import { motion } from 'framer-motion'
import { Layers, Leaf, AlertTriangle, TrendingUp, Activity } from 'lucide-react'
import PageWrapper from '../components/layout/PageWrapper.jsx'
import KPICard from '../components/features/KPICard.jsx'
import SankeyDiagram from '../components/charts/SankeyDiagram.jsx'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import { activeBatches, flaggedBatches, statusColors, materialColors } from '../data/batches.js'
import { totalCarbonSavedKg } from '../data/carbon.js'
import { sankeyStats } from '../data/sankey.js'
import { fmtKg, fmtDate } from '../utils/formatters.js'
import { trustColor, trustLabel } from '../utils/trustScore.js'

const statusVariant = {
  INTAKE:     'muted',
  SEGREGATED: 'warning',
  PROCESSING: 'info',
  QC:         'default',
  DISPATCHED: 'success',
}

export default function Dashboard() {
  const avgTrust = Math.round(
    activeBatches.reduce((a, b) => a + b.trust_score, 0) / activeBatches.length
  )

  return (
    <PageWrapper title="Dashboard" subtitle="Material flow overview — March 2025">
      {/* KPI row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <KPICard
          label="Active Batches"
          value={activeBatches.length}
          unit="batches"
          delta={8}
          sub="vs last month"
          icon={Layers}
        />
        <KPICard
          label="CO₂ Avoided"
          value="2,347"
          unit="kg"
          delta={11.7}
          sub="this month"
          icon={Leaf}
          iconColor="var(--success)"
        />
        <KPICard
          label="Anomalies"
          value={flaggedBatches.length}
          unit="open"
          delta={-1}
          sub="vs last week"
          icon={AlertTriangle}
          iconColor="var(--amber)"
        />
        <KPICard
          label="Avg Trust Score"
          value={avgTrust}
          unit="/ 100"
          delta={3.2}
          sub="across all batches"
          icon={Activity}
          iconColor={trustColor(avgTrust)}
        />
      </div>

      {/* Sankey + batch list */}
      <div className="grid lg:grid-cols-5 gap-6 mb-6">
        {/* Sankey — takes 3 cols */}
        <div className="lg:col-span-3">
          <div className="flex items-center justify-between mb-3">
            <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, margin: 0 }}>
              Material Flow — This Month
            </h2>
            <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
              <span>{fmtKg(sankeyStats.totalIntake)} in</span>
              <span style={{ color: 'var(--teal-light)' }}>{fmtKg(sankeyStats.totalOutput)} out</span>
              <span style={{ color: 'var(--danger)' }}>{fmtKg(sankeyStats.totalWaste)} waste</span>
            </div>
          </div>
          <SankeyDiagram />
        </div>

        {/* Active batch list — 2 cols */}
        <div className="lg:col-span-2">
          <h2 style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 12 }}>
            Active Batches
          </h2>
          <div className="flex flex-col gap-2 overflow-y-auto" style={{ maxHeight: 420 }}>
            {activeBatches.map((b, i) => (
              <motion.div
                key={b.batch_id}
                initial={{ opacity: 0, x: 12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <Card className="px-4 py-3" hover>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 500, fontFamily: 'var(--font-mono)', marginBottom: 3 }}>
                        {b.batch_id}
                      </p>
                      <div className="flex items-center gap-2">
                        <span
                          className="text-xs px-1.5 py-0.5 rounded"
                          style={{ background: `${materialColors[b.material_type]}22`, color: materialColors[b.material_type], fontFamily: 'var(--font-mono)', fontSize: 10 }}
                        >
                          {b.material_type}
                        </span>
                        <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{fmtKg(b.intake_weight)}</span>
                      </div>
                    </div>
                    <div className="flex flex-col items-end gap-1.5 shrink-0">
                      <Badge variant={statusVariant[b.status]} dot>{b.status}</Badge>
                      {b.anomaly_flag && (
                        <Badge variant="danger">
                          <AlertTriangle size={9} />
                          FLAG
                        </Badge>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center justify-between mt-2.5">
                    <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>{fmtDate(b.updated_at)}</span>
                    <span className="text-xs font-semibold" style={{ color: trustColor(b.trust_score), fontFamily: 'var(--font-mono)' }}>
                      {b.trust_score} — {trustLabel(b.trust_score)}
                    </span>
                  </div>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* Sankey summary strip */}
      <div className="grid grid-cols-3 gap-4">
        {[
          { label: 'Total Intake', value: fmtKg(sankeyStats.totalIntake), color: 'var(--text-primary)' },
          { label: 'Useful Output', value: fmtKg(sankeyStats.totalOutput), color: 'var(--teal-light)' },
          { label: 'Overall Yield', value: `${sankeyStats.overallYield}%`, color: 'var(--success)' },
        ].map((s) => (
          <Card key={s.label} className="px-5 py-4 text-center">
            <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 6 }}>
              {s.label}
            </p>
            <p style={{ fontFamily: 'var(--font-serif)', fontSize: 28, fontWeight: 900, color: s.color, letterSpacing: '-0.5px' }}>
              {s.value}
            </p>
          </Card>
        ))}
      </div>
    </PageWrapper>
  )
}
