import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, CheckCircle } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext.jsx'
import { DEMO_PASSPORT_BATCH_ID } from '../../data/batches.js'

const reveal = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] } },
}

/** SVG circular trust score gauge */
function TrustGauge({ score = 91 }) {
  const r = 28
  const circ = 2 * Math.PI * r
  const dash = (score / 100) * circ
  return (
    <svg width="72" height="72" viewBox="0 0 72 72">
      <circle cx="36" cy="36" r={r} fill="none" stroke="var(--teal-dim)" strokeWidth="5"/>
      <circle
        cx="36" cy="36" r={r}
        fill="none"
        stroke="var(--teal-light)"
        strokeWidth="5"
        strokeDasharray={`${dash} ${circ}`}
        strokeLinecap="round"
        transform="rotate(-90 36 36)"
        style={{ transition: 'stroke-dasharray 1s ease' }}
      />
      <text x="36" y="39" textAnchor="middle" fontSize="13" fontWeight="700" fill="var(--text-primary)" fontFamily="DM Mono, monospace">
        {score}
      </text>
    </svg>
  )
}

/** 4-step custody timeline inside the passport mock */
function CustodyTimeline() {
  const steps = [
    { label: 'Collected',  date: 'Mar 18', done: true },
    { label: 'Intake',     date: 'Mar 18', done: true },
    { label: 'Processed',  date: 'Mar 21', done: true },
    { label: 'Dispatched', date: 'Mar 25', done: true },
  ]
  return (
    <div className="relative pl-4">
      <div className="absolute left-2 top-0 bottom-0 w-px" style={{ background: 'var(--teal)' }}/>
      {steps.map((s, i) => (
        <div key={s.label} className={i < steps.length - 1 ? 'mb-3' : ''}>
          <div className="absolute" style={{ left: -2, marginTop: i === 0 ? 0 : undefined }}>
            <div style={{ width: 10, height: 10, borderRadius: '50%', background: 'var(--teal)', border: '2px solid var(--surface)', position: 'absolute', top: i * 36, left: -3 }}/>
          </div>
          <div className="flex items-center justify-between">
            <span style={{ color: 'var(--text-primary)', fontSize: 11, fontWeight: 500 }}>{s.label}</span>
            <span style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)' }}>{s.date}</span>
          </div>
        </div>
      ))}
    </div>
  )
}

/** The mock passport card */
function PassportCard() {
  const { isDark } = useTheme()
  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.95, rotateY: -5 }}
      whileInView={{ opacity: 1, scale: 1, rotateY: 0 }}
      viewport={{ once: true }}
      transition={{ duration: 0.7, ease: [0.4, 0, 0.2, 1], delay: 0.2 }}
      className="shine-card relative overflow-hidden rounded-2xl"
      style={{
        background: 'var(--card)',
        border: '1px solid var(--border)',
        boxShadow: isDark
          ? '0 0 40px rgba(10,126,110,0.2), 0 24px 64px rgba(0,0,0,0.6)'
          : 'var(--shadow-xl)',
        maxWidth: 360,
        width: '100%',
      }}
    >
      {/* Teal header band */}
      <div className="px-5 py-4 flex items-center justify-between" style={{ background: 'linear-gradient(135deg, var(--teal), var(--teal-light))' }}>
        <div>
          <p style={{ color: 'rgba(255,255,255,0.6)', fontSize: 9, fontFamily: 'var(--font-mono)', letterSpacing: '0.12em', textTransform: 'uppercase' }}>
            MATERIAL PASSPORT
          </p>
          <p style={{ color: '#fff', fontSize: 14, fontWeight: 700, fontFamily: 'var(--font-mono)', marginTop: 2 }}>BCH-2025-D01</p>
        </div>
        {/* VERIFIED stamp */}
        <div
          className="px-2.5 py-1 rounded border-2 flex items-center gap-1.5"
          style={{ borderColor: 'rgba(255,255,255,0.6)', transform: 'rotate(-6deg)' }}
        >
          <CheckCircle size={10} style={{ color: '#fff' }} />
          <span style={{ color: '#fff', fontSize: 9, fontWeight: 800, letterSpacing: '0.12em', fontFamily: 'var(--font-mono)' }}>VERIFIED</span>
        </div>
      </div>

      {/* Body */}
      <div className="p-5">
        {/* Material + trust */}
        <div className="flex items-center justify-between mb-5">
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: 9, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>Material</p>
            <p style={{ color: 'var(--text-primary)', fontSize: 15, fontWeight: 700 }}>PET Plastic</p>
            <p style={{ color: 'var(--text-secondary)', fontSize: 11, marginTop: 2 }}>430 kg dispatched</p>
          </div>
          <div className="text-center">
            <p style={{ color: 'var(--text-muted)', fontSize: 9, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 4 }}>Trust Score</p>
            <TrustGauge score={91} />
          </div>
        </div>

        {/* Chain of custody */}
        <div className="mb-5">
          <p style={{ color: 'var(--text-muted)', fontSize: 9, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 10 }}>Chain of Custody</p>
          <CustodyTimeline />
        </div>

        {/* Carbon + seal */}
        <div className="grid grid-cols-2 gap-3 pt-4" style={{ borderTop: '1px solid var(--border-dim)' }}>
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: 9, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>CO₂ Avoided</p>
            <p style={{ color: 'var(--success)', fontSize: 15, fontWeight: 700 }}>540 kg</p>
          </div>
          <div>
            <p style={{ color: 'var(--text-muted)', fontSize: 9, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.06em', marginBottom: 4 }}>Sealed</p>
            <p style={{ color: 'var(--text-secondary)', fontSize: 12 }}>Mar 25, 2026</p>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

export default function LandingPassport() {
  const navigate = useNavigate()
  return (
    <section
      className="py-24 px-6 relative overflow-hidden"
      style={{
        background: `
          radial-gradient(880px 460px at 8% 16%, rgba(20, 212, 168, 0.10), transparent 64%),
          radial-gradient(760px 420px at 90% 84%, rgba(96, 165, 250, 0.08), transparent 66%),
          var(--bg)
        `,
      }}
    >
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(155deg, transparent 0%, rgba(20,212,168,0.03) 45%, rgba(124,58,237,0.03) 100%)', zIndex: 0 }}
      />
      <div className="max-w-6xl mx-auto grid md:grid-cols-2 gap-16 items-center relative z-10">
        {/* Left — explanation */}
        <motion.div variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}>
          <p style={{ color: 'var(--teal-light)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 16 }}>
            Material Passports
          </p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(30px, 4vw, 46px)', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-1px', lineHeight: 1.05, margin: '0 0 20px' }}>
            One URL.{' '}
            <span style={{ color: 'var(--teal-light)', fontStyle: 'italic' }}>Complete Proof.</span>
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 15, lineHeight: 1.75, marginBottom: 24 }}>
            When a batch is dispatched, CIRCULENS seals a permanent record: collection point,
            processing steps, weight at every stage, loss percentage, trust score, and carbon avoided.
          </p>
          <p style={{ color: 'var(--text-secondary)', fontSize: 15, lineHeight: 1.75, marginBottom: 32 }}>
            A public URL, a QR code, and an immutable timestamp — everything an EPR auditor needs.
            Nothing can be edited retroactively.
          </p>
          <div className="flex flex-col gap-3 mb-8">
            {['Complete chain of custody from bin to dispatch', 'Public URL — no login needed for verification', 'Carbon impact calculated per material type', 'AI trust score at every processing stage'].map((item) => (
              <div key={item} className="flex items-center gap-3">
                <CheckCircle size={14} style={{ color: 'var(--teal-light)', flexShrink: 0 }} />
                <span style={{ color: 'var(--text-secondary)', fontSize: 13 }}>{item}</span>
              </div>
            ))}
          </div>
          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => navigate(`/passport/${DEMO_PASSPORT_BATCH_ID}`)}
            className="flex items-center gap-2 text-sm font-medium"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--teal-light)' }}
          >
            View a Sample Passport <ArrowRight size={14} />
          </motion.button>
        </motion.div>

        {/* Right — passport card */}
        <div className="flex justify-center">
          <PassportCard />
        </div>
      </div>
    </section>
  )
}
