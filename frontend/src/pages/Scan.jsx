import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { CheckCircle, Package, MapPin, ArrowLeft, Send } from 'lucide-react'
import Card from '../components/ui/Card.jsx'
import Button from '../components/ui/Button.jsx'
import Badge from '../components/ui/Badge.jsx'
import { useAuth } from '../context/AuthContext.jsx'
import { fmtDateTime } from '../utils/formatters.js'

const CHANNELS = ['QR_SCAN', 'WHATSAPP', 'WEBCHAT', 'MANUAL']
const MATERIALS = ['PET', 'HDPE', 'MIXED', 'EWASTE', 'CARDBOARD']

export default function Scan() {
  const { bin_id } = useParams()
  const { user } = useAuth()
  const navigate = useNavigate()

  const [step, setStep] = useState(1)
  const [form, setForm] = useState({ material: 'PET', weight: '', channel: 'QR_SCAN', notes: '' })
  const [submitted, setSubmitted] = useState(null)

  const handleSubmit = (e) => {
    e.preventDefault()
    const event = {
      batch_id: `BCH-TEMP-${Date.now()}`,
      bin_id,
      worker_id: user?.worker_id ?? 'WRK-001',
      timestamp: new Date().toISOString(),
      material_type: form.material,
      estimated_weight: parseFloat(form.weight),
      channel: form.channel,
      notes: form.notes,
      gps_lat: 28.8534,
      gps_lng: 77.0850,
    }
    setSubmitted(event)
    setStep(3)
  }

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', maxWidth: 480, margin: '0 auto', padding: '0 16px' }}>
      {/* Header */}
      <div className="py-5 flex items-center gap-3">
        <button onClick={() => navigate('/tasks')} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
          <ArrowLeft size={18} />
        </button>
        <div>
          <h1 style={{ fontFamily: 'var(--font-sans)', fontSize: 18, fontWeight: 600, color: 'var(--text-primary)', margin: 0 }}>
            Log Collection
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)', marginTop: 2 }}>{bin_id}</p>
        </div>
      </div>

      {/* Step indicator */}
      <div className="flex items-center gap-2 mb-6">
        {[1, 2, 3].map((s) => (
          <div
            key={s}
            className="h-1 flex-1 rounded-full transition-all duration-300"
            style={{ background: s <= step ? 'var(--teal)' : 'var(--surface)' }}
          />
        ))}
      </div>

      <AnimatePresence mode="wait">
        {step === 1 && (
          <motion.div key="step1" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            {/* Bin info */}
            <Card className="p-4 mb-4">
              <div className="flex items-center gap-3 mb-3">
                <div className="p-2.5 rounded-xl" style={{ background: 'var(--teal-dim)' }}>
                  <MapPin size={16} style={{ color: 'var(--teal-light)' }} />
                </div>
                <div>
                  <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600 }}>Narela Sector 12</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>Near Market, Gate 3</p>
                </div>
              </div>
              <div className="flex items-center gap-2">
                <Badge variant="default" dot>BIN ACTIVE</Badge>
                <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>{fmtDateTime(new Date().toISOString())}</span>
              </div>
            </Card>

            {/* QR scan visual */}
            <Card className="mb-4 overflow-hidden">
              <div
                className="h-48 flex items-center justify-center relative"
                style={{ background: 'var(--surface)' }}
              >
                <div style={{ width: 120, height: 120, border: '2px solid var(--teal)', borderRadius: 8, position: 'relative' }}>
                  {[0, 1, 2, 3].map((corner) => (
                    <div
                      key={corner}
                      style={{
                        position: 'absolute',
                        width: 20, height: 20,
                        borderColor: 'var(--teal-light)',
                        borderStyle: 'solid',
                        borderWidth: 3,
                        ...(corner === 0 ? { top: -3, left: -3, borderRight: 'none', borderBottom: 'none', borderRadius: '4px 0 0 0' } : {}),
                        ...(corner === 1 ? { top: -3, right: -3, borderLeft: 'none', borderBottom: 'none', borderRadius: '0 4px 0 0' } : {}),
                        ...(corner === 2 ? { bottom: -3, left: -3, borderRight: 'none', borderTop: 'none', borderRadius: '0 0 0 4px' } : {}),
                        ...(corner === 3 ? { bottom: -3, right: -3, borderLeft: 'none', borderTop: 'none', borderRadius: '0 0 4px 0' } : {}),
                      }}
                    />
                  ))}
                  <motion.div
                    style={{ position: 'absolute', top: 0, left: 4, right: 4, height: 2, background: 'var(--teal-light)', borderRadius: 1 }}
                    animate={{ top: ['0%', '100%', '0%'] }}
                    transition={{ duration: 2, repeat: Infinity, ease: 'linear' }}
                  />
                  <Package size={32} style={{ color: 'var(--teal)', position: 'absolute', top: '50%', left: '50%', transform: 'translate(-50%, -50%)' }} />
                </div>
                <p style={{ position: 'absolute', bottom: 12, color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
                  Bin {bin_id} scanned
                </p>
              </div>
            </Card>

            <Button className="w-full justify-center" onClick={() => setStep(2)}>
              Confirm Bin → Enter Details
            </Button>
          </motion.div>
        )}

        {step === 2 && (
          <motion.div key="step2" initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -20 }}>
            <form onSubmit={handleSubmit} className="flex flex-col gap-4">
              {/* Material */}
              <div>
                <label style={{ color: 'var(--text-secondary)', fontSize: 11, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 8 }}>MATERIAL TYPE</label>
                <div className="grid grid-cols-3 gap-2">
                  {MATERIALS.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, material: m }))}
                      className="py-2.5 rounded-lg text-xs transition-all"
                      style={{
                        background: form.material === m ? 'var(--teal-dim)' : 'var(--card)',
                        border: `1px solid ${form.material === m ? 'var(--teal)' : 'var(--border)'}`,
                        color: form.material === m ? 'var(--teal-light)' : 'var(--text-secondary)',
                        fontFamily: 'var(--font-mono)', cursor: 'pointer',
                      }}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              {/* Weight */}
              <div>
                <label style={{ color: 'var(--text-secondary)', fontSize: 11, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 8 }}>ESTIMATED WEIGHT (KG)</label>
                <input
                  type="number"
                  step="0.1"
                  min="0.1"
                  value={form.weight}
                  onChange={(e) => setForm((f) => ({ ...f, weight: e.target.value }))}
                  placeholder="0.0"
                  required
                  className="w-full px-4 py-3 rounded-lg text-base outline-none"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontFamily: 'var(--font-mono)', fontSize: 20 }}
                  onFocus={(e) => (e.target.style.borderColor = 'var(--teal)')}
                  onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
                />
              </div>

              {/* Channel */}
              <div>
                <label style={{ color: 'var(--text-secondary)', fontSize: 11, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 8 }}>COLLECTION CHANNEL</label>
                <div className="grid grid-cols-2 gap-2">
                  {CHANNELS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setForm((f) => ({ ...f, channel: c }))}
                      className="py-2 rounded-lg text-xs transition-all"
                      style={{
                        background: form.channel === c ? 'var(--teal-dim)' : 'var(--card)',
                        border: `1px solid ${form.channel === c ? 'var(--teal)' : 'var(--border)'}`,
                        color: form.channel === c ? 'var(--teal-light)' : 'var(--text-secondary)',
                        fontFamily: 'var(--font-mono)', cursor: 'pointer',
                      }}
                    >
                      {c.replace(/_/g, ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Notes */}
              <div>
                <label style={{ color: 'var(--text-secondary)', fontSize: 11, fontFamily: 'var(--font-mono)', display: 'block', marginBottom: 8 }}>NOTES (OPTIONAL)</label>
                <textarea
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  rows={2}
                  placeholder="Any observations…"
                  className="w-full px-4 py-2.5 rounded-lg text-sm outline-none resize-none"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--text-primary)', fontFamily: 'var(--font-sans)' }}
                  onFocus={(e) => (e.target.style.borderColor = 'var(--teal)')}
                  onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
                />
              </div>

              <Button type="submit" className="w-full justify-center" size="lg">
                <Send size={16} /> Submit Collection
              </Button>
            </form>
          </motion.div>
        )}

        {step === 3 && submitted && (
          <motion.div
            key="step3"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="text-center py-8"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: 'spring', stiffness: 200, delay: 0.2 }}
              className="inline-flex p-5 rounded-full mb-5"
              style={{ background: 'var(--success-dim)' }}
            >
              <CheckCircle size={48} style={{ color: 'var(--success)' }} />
            </motion.div>
            <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', marginBottom: 8 }}>
              Collection Logged
            </h2>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginBottom: 24 }}>
              {submitted.estimated_weight} kg of {submitted.material_type} recorded from {bin_id}.
            </p>
            <Card className="p-4 mb-6 text-left">
              {[
                ['Batch (pending)', submitted.batch_id],
                ['Worker', user?.name],
                ['Time', fmtDateTime(submitted.timestamp)],
                ['Channel', submitted.channel],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between py-2" style={{ borderBottom: '1px solid var(--border-dim)' }}>
                  <span style={{ color: 'var(--text-muted)', fontSize: 12 }}>{k}</span>
                  <span style={{ color: 'var(--text-secondary)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>{v}</span>
                </div>
              ))}
            </Card>
            <Button className="w-full justify-center" onClick={() => navigate('/tasks')}>
              Back to Tasks
            </Button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
