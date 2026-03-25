import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Shield, Zap, BarChart3, CheckCircle } from 'lucide-react'
import Button from '../components/ui/Button.jsx'

const features = [
  { icon: Shield,    title: 'Chain of Custody',  desc: 'Every kilogram tracked from collection bin to dispatch — unbroken, immutable, auditable.' },
  { icon: Zap,       title: 'AI-Powered Trust',   desc: 'Gemma 2B SLM + XGBoost detect fraud, weight manipulation, and yield anomalies in real time.' },
  { icon: BarChart3, title: 'EPR Compliance',     desc: 'Auto-generated verified tonnage reports for Plastic Waste Management Rules 2022 compliance.' },
]

const stats = [
  { value: '3,080 kg',  label: 'Processed this month' },
  { value: '2,347 kg',  label: 'CO₂ avoided' },
  { value: '94.2%',     label: 'Avg yield accuracy' },
  { value: '20',        label: 'Batches tracked' },
]

const fadeUp = {
  initial: { opacity: 0, y: 24 },
  animate: (i) => ({ opacity: 1, y: 0, transition: { delay: i * 0.1, duration: 0.5, ease: [0.4, 0, 0.2, 1] } }),
}

export default function Landing() {
  const navigate = useNavigate()

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', color: 'var(--text-primary)' }}>
      {/* Nav */}
      <nav className="flex items-center justify-between px-8 py-5" style={{ borderBottom: '1px solid var(--border-dim)' }}>
        <span style={{ fontFamily: 'var(--font-serif)', color: 'var(--teal-light)', fontSize: 22, fontWeight: 900 }}>
          CIRCULENS
        </span>
        <div className="flex items-center gap-3">
          <Button variant="ghost" size="sm" onClick={() => navigate('/login')}>
            Sign in
          </Button>
          <Button size="sm" onClick={() => navigate('/login')}>
            Get Access <ArrowRight size={14} />
          </Button>
        </div>
      </nav>

      {/* Hero */}
      <section className="px-8 pt-24 pb-20 text-center max-w-4xl mx-auto">
        <motion.div custom={0} variants={fadeUp} initial="initial" animate="animate">
          <span
            className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium mb-6"
            style={{ background: 'var(--teal-dim)', color: 'var(--teal-light)', fontFamily: 'var(--font-mono)', border: '1px solid var(--border)' }}
          >
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', display: 'inline-block' }} />
            India's EPR Traceability Layer
          </span>
        </motion.div>

        <motion.h1
          custom={1} variants={fadeUp} initial="initial" animate="animate"
          style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(40px, 6vw, 72px)', fontWeight: 900, lineHeight: 1.05, letterSpacing: '-2px', margin: '0 0 24px' }}
        >
          Every kilogram,{' '}
          <span style={{ color: 'var(--teal-light)' }}>proven.</span>
        </motion.h1>

        <motion.p
          custom={2} variants={fadeUp} initial="initial" animate="animate"
          className="text-lg max-w-2xl mx-auto mb-10"
          style={{ color: 'var(--text-secondary)', lineHeight: 1.7 }}
        >
          CIRCULENS is the trust layer for India's recycling ecosystem. We track recycled
          material from street-level bin scan through facility processing to final dispatch —
          making every EPR compliance claim provably real.
        </motion.p>

        <motion.div custom={3} variants={fadeUp} initial="initial" animate="animate" className="flex items-center justify-center gap-4 flex-wrap">
          <Button size="lg" onClick={() => navigate('/login')}>
            Enter Dashboard <ArrowRight size={16} />
          </Button>
          <Button variant="secondary" size="lg" onClick={() => navigate('/passport/BCH-2025-D01')}>
            View Sample Passport
          </Button>
        </motion.div>
      </section>

      {/* Stats bar */}
      <section className="px-8 py-10" style={{ borderTop: '1px solid var(--border-dim)', borderBottom: '1px solid var(--border-dim)', background: 'var(--surface)' }}>
        <div className="max-w-5xl mx-auto grid grid-cols-2 md:grid-cols-4 gap-8">
          {stats.map((s, i) => (
            <motion.div key={s.label} custom={i} variants={fadeUp} initial="initial" animate="animate" className="text-center">
              <div style={{ fontFamily: 'var(--font-serif)', fontSize: 36, fontWeight: 900, color: 'var(--teal-light)', letterSpacing: '-1px' }}>
                {s.value}
              </div>
              <div style={{ color: 'var(--text-secondary)', fontSize: 13, marginTop: 4 }}>{s.label}</div>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Features */}
      <section className="px-8 py-20 max-w-5xl mx-auto">
        <motion.h2
          custom={0} variants={fadeUp} initial="initial" whileInView="animate" viewport={{ once: true }}
          className="text-center mb-12"
          style={{ fontFamily: 'var(--font-serif)', fontSize: 36, fontWeight: 900, letterSpacing: '-1px' }}
        >
          The missing link in India's EPR chain
        </motion.h2>
        <div className="grid md:grid-cols-3 gap-6">
          {features.map((f, i) => (
            <motion.div
              key={f.title}
              custom={i} variants={fadeUp} initial="initial" whileInView="animate" viewport={{ once: true }}
              className="p-6 rounded-2xl"
              style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div className="mb-4 inline-flex p-3 rounded-xl" style={{ background: 'var(--teal-dim)' }}>
                <f.icon size={20} style={{ color: 'var(--teal-light)' }} />
              </div>
              <h3 className="font-semibold mb-2" style={{ color: 'var(--text-primary)', fontSize: 16 }}>{f.title}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.6 }}>{f.desc}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* Three roles */}
      <section className="px-8 py-16" style={{ background: 'var(--surface)', borderTop: '1px solid var(--border-dim)' }}>
        <div className="max-w-5xl mx-auto">
          <h2 className="text-center mb-10" style={{ fontFamily: 'var(--font-serif)', fontSize: 30, fontWeight: 900 }}>
            Built for every stakeholder
          </h2>
          <div className="grid md:grid-cols-3 gap-5">
            {[
              { role: 'Field Worker',     cred: 'worker@circulens.app',  desc: 'Mobile-first task list, QR scan, and collection flow.', color: '#60A5FA' },
              { role: 'Plant Manager',    cred: 'manager@circulens.app', desc: 'Full analytics — KPIs, Sankey flows, anomaly management, vendor scorecards.', color: 'var(--teal-light)' },
              { role: 'Brand / Regulator', cred: 'brand@circulens.app',  desc: 'Verified EPR tonnage, trust badges, compliance PDF export.', color: 'var(--amber)' },
            ].map((r) => (
              <div key={r.role} className="p-5 rounded-xl" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <p className="text-xs font-semibold mb-2" style={{ color: r.color, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em' }}>
                  {r.role}
                </p>
                <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.6, marginBottom: 12 }}>{r.desc}</p>
                <div className="flex items-center gap-2">
                  <CheckCircle size={12} style={{ color: 'var(--success)', flexShrink: 0 }} />
                  <span style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>{r.cred} / demo</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="px-8 py-6 text-center" style={{ borderTop: '1px solid var(--border-dim)' }}>
        <p style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
          CIRCULENS © 2025 — Traceability for India's EPR Ecosystem
        </p>
      </footer>
    </div>
  )
}
