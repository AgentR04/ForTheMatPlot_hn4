import { useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCircle, Circle, MapPin, Package, Clock, ScanLine } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import Card from '../components/ui/Card.jsx'
import Badge from '../components/ui/Badge.jsx'
import Button from '../components/ui/Button.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { fmtKg } from '../utils/formatters.js'

const TASKS = [
  { task_id: 'TSK-001', bin_id: 'BIN-NAR-012', location: 'Narela Sector 12, Near Market', material_expected: 'PET', est_weight: 28, priority: 'high',   time_slot: '09:00–10:30', status: 'pending' },
  { task_id: 'TSK-002', bin_id: 'BIN-NAR-017', location: 'Narela Industrial Area Gate 4', material_expected: 'HDPE', est_weight: 15, priority: 'medium', time_slot: '10:30–12:00', status: 'pending' },
  { task_id: 'TSK-003', bin_id: 'BIN-NAR-003', location: 'Narela Phase I, Block C',       material_expected: 'MIXED', est_weight: 42, priority: 'low',   time_slot: '12:30–14:00', status: 'pending' },
  { task_id: 'TSK-004', bin_id: 'BIN-NAR-029', location: 'Narela Market, Bus Stand Road', material_expected: 'PET', est_weight: 31, priority: 'high',   time_slot: '14:00–15:30', status: 'pending' },
  { task_id: 'TSK-005', bin_id: 'BIN-NAR-008', location: 'Narela Residential Zone B',     material_expected: 'CARDBOARD', est_weight: 55, priority: 'low', time_slot: '15:30–17:00', status: 'pending' },
]

const priorityVariant = { high: 'danger', medium: 'warning', low: 'muted' }
const materialColors = { PET: '#3B82F6', HDPE: '#0A7E6E', MIXED: '#8B5CF6', CARDBOARD: '#92400E', EWASTE: '#E07B00' }

export default function Tasks() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [done, setDone] = useState([])

  const toggle = (id) =>
    setDone((prev) => prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id])

  const pending   = TASKS.filter((t) => !done.includes(t.task_id))
  const completed = TASKS.filter((t) =>  done.includes(t.task_id))

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', maxWidth: 480, margin: '0 auto', padding: '0 16px' }}>
      {/* Header */}
      <div className="py-6">
        <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)', marginBottom: 4 }}>
          {new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}
        </p>
        <h1 style={{ fontFamily: 'var(--font-serif)', fontSize: 28, fontWeight: 900, color: 'var(--text-primary)', margin: '0 0 4px', letterSpacing: '-0.5px' }}>
          Today's Collections
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: 13 }}>
          {user?.name} · {pending.length} remaining
        </p>
      </div>

      {/* Progress bar */}
      <div className="mb-6 p-4 rounded-xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
        <div className="flex justify-between text-xs mb-2" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          <span>Progress</span>
          <span style={{ color: 'var(--teal-light)' }}>{done.length}/{TASKS.length} done</span>
        </div>
        <div className="h-2 rounded-full overflow-hidden" style={{ background: 'var(--surface)' }}>
          <motion.div
            className="h-full rounded-full"
            style={{ background: done.length === TASKS.length ? 'var(--success)' : 'var(--teal)' }}
            animate={{ width: `${(done.length / TASKS.length) * 100}%` }}
            transition={{ duration: 0.4 }}
          />
        </div>
      </div>

      {/* Pending tasks */}
      <div className="flex flex-col gap-3 mb-6">
        {pending.map((task, i) => (
          <motion.div
            key={task.task_id}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.06 }}
          >
            <Card className="p-4">
              <div className="flex items-start gap-3">
                <button
                  onClick={() => toggle(task.task_id)}
                  className="mt-0.5 shrink-0"
                  style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--border)' }}
                >
                  <Circle size={20} />
                </button>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <Badge variant={priorityVariant[task.priority]}>{task.priority}</Badge>
                    <span className="text-xs px-1.5 py-0.5 rounded" style={{ background: `${materialColors[task.material_expected]}22`, color: materialColors[task.material_expected], fontFamily: 'var(--font-mono)', fontSize: 10 }}>
                      {task.material_expected}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 mb-1">
                    <MapPin size={11} style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
                    <p style={{ color: 'var(--text-primary)', fontSize: 13, fontWeight: 500 }}>{task.location}</p>
                  </div>
                  <div className="flex items-center gap-4 text-xs" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
                    <span className="flex items-center gap-1"><Clock size={10} /> {task.time_slot}</span>
                    <span className="flex items-center gap-1"><Package size={10} /> ~{fmtKg(task.est_weight)}</span>
                  </div>
                </div>
                <button
                  onClick={() => navigate(`/scan/${task.bin_id}`)}
                  className="shrink-0 p-2 rounded-lg transition-all"
                  style={{ background: 'var(--teal-dim)', border: '1px solid var(--border)', cursor: 'pointer', color: 'var(--teal-light)' }}
                >
                  <ScanLine size={16} />
                </button>
              </div>
            </Card>
          </motion.div>
        ))}
      </div>

      {/* Done */}
      {completed.length > 0 && (
        <>
          <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 10 }}>
            Completed
          </p>
          <div className="flex flex-col gap-2 pb-8">
            {completed.map((task) => (
              <Card key={task.task_id} className="px-4 py-3" style={{ opacity: 0.5 }}>
                <div className="flex items-center gap-3">
                  <button onClick={() => toggle(task.task_id)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--success)' }}>
                    <CheckCircle size={18} />
                  </button>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 13, textDecoration: 'line-through' }}>{task.location}</span>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  )
}
