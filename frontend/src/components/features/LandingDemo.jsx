import { motion } from 'framer-motion'
import { useTheme } from '../../context/ThemeContext.jsx'

const reveal = {
  initial: { opacity: 0, y: 50 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.4, 0, 0.2, 1] } },
}

/** Simplified static KPI card for the mock dashboard */
function MockKPI({ label, value, color = 'var(--teal-light)', delta }) {
  return (
    <div className="rounded-lg p-3 flex flex-col gap-1" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
      <p style={{ color: 'var(--text-muted)', fontSize: 8, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{label}</p>
      <p style={{ fontFamily: 'var(--font-serif)', fontSize: 16, fontWeight: 900, color, lineHeight: 1 }}>{value}</p>
      {delta && <p style={{ color: 'var(--success)', fontSize: 7 }}>↑ {delta}</p>}
    </div>
  )
}

/** Minimal SVG Sankey-like flow */
function MockSankey() {
  return (
    <svg width="100%" height="110" viewBox="0 0 320 110" preserveAspectRatio="xMidYMid meet">
      {/* Vendor bars */}
      {[
        { y: 8,  h: 22, label: 'Rajan',  w: 10 },
        { y: 34, h: 16, label: 'Mehta',  w: 10 },
        { y: 54, h: 12, label: 'Anand',  w: 10 },
        { y: 70, h: 8,  label: 'Priya',  w: 10 },
      ].map((b) => (
        <g key={b.label}>
          <rect x="8" y={b.y} width={b.w} height={b.h} rx="2" fill="rgba(10,126,110,0.6)"/>
          <text x="22" y={b.y + b.h / 2 + 3} fontSize="6" fill="var(--text-muted)" fontFamily="DM Mono, monospace">{b.label}</text>
        </g>
      ))}
      {/* Flow paths */}
      <path d="M18 19 C 80 19, 80 44, 120 44" fill="none" stroke="rgba(10,126,110,0.25)" strokeWidth="22"/>
      <path d="M18 42 C 80 42, 80 44, 120 44" fill="none" stroke="rgba(10,126,110,0.18)" strokeWidth="16"/>
      <path d="M18 60 C 80 60, 80 44, 120 44" fill="none" stroke="rgba(10,126,110,0.14)" strokeWidth="12"/>
      <path d="M18 74 C 80 74, 80 44, 120 44" fill="none" stroke="rgba(10,126,110,0.10)" strokeWidth="8"/>
      {/* Collection sorting */}
      <rect x="118" y="12" width="10" height="64" rx="2" fill="rgba(10,126,110,0.7)"/>
      <text x="132" y="50" fontSize="6" fill="var(--text-muted)" fontFamily="DM Mono, monospace">Sort</text>
      {/* Segregation */}
      <path d="M128 20 C 175 20, 175 30, 200 30" fill="none" stroke="rgba(59,130,246,0.3)" strokeWidth="20"/>
      <path d="M128 50 C 175 50, 175 60, 200 60" fill="none" stroke="rgba(10,126,110,0.3)" strokeWidth="14"/>
      <path d="M128 66 C 175 66, 175 78, 200 78" fill="none" stroke="rgba(139,92,246,0.25)" strokeWidth="10"/>
      {/* Processing bars */}
      <rect x="198" y="20" width="8" height="20" rx="2" fill="rgba(59,130,246,0.6)"/>
      <rect x="198" y="52" width="8" height="14" rx="2" fill="rgba(10,126,110,0.6)"/>
      <rect x="198" y="70" width="8" height="10" rx="2" fill="rgba(139,92,246,0.5)"/>
      {/* Output */}
      <path d="M206 28 C 240 28, 240 35, 268 35" fill="none" stroke="rgba(59,130,246,0.3)" strokeWidth="18"/>
      <path d="M206 58 C 240 58, 240 48, 268 48" fill="none" stroke="rgba(10,126,110,0.3)" strokeWidth="12"/>
      {/* Waste */}
      <path d="M206 78 C 240 78, 240 88, 268 88" fill="none" stroke="rgba(192,57,43,0.3)" strokeWidth="8"/>
      {/* Output bars */}
      <rect x="266" y="26" width="8" height="24" rx="2" fill="rgba(59,130,246,0.6)"/>
      <text x="278" y="40" fontSize="6" fill="var(--text-muted)" fontFamily="DM Mono, monospace">PET</text>
      <rect x="266" y="44" width="8" height="14" rx="2" fill="rgba(10,126,110,0.6)"/>
      <text x="278" y="54" fontSize="6" fill="var(--text-muted)" fontFamily="DM Mono, monospace">HDPE</text>
      <rect x="266" y="84" width="8" height="10" rx="2" fill="rgba(192,57,43,0.5)"/>
      <text x="278" y="92" fontSize="6" fill="var(--danger)" fontFamily="DM Mono, monospace">Waste</text>
    </svg>
  )
}

/** Floating callout */
function Callout({ text, x, y, arrow = 'left' }) {
  return (
    <div
      style={{
        position: 'absolute', top: y, left: x,
        background: 'var(--glass)',
        border: '1px solid var(--border)',
        borderRadius: 8, padding: '6px 10px',
        fontSize: 10, color: 'var(--text-primary)',
        fontFamily: 'var(--font-sans)',
        boxShadow: 'var(--shadow-lg)',
        whiteSpace: 'nowrap', zIndex: 10,
      }}
    >
      <span style={{ color: 'var(--teal-light)', marginRight: 4 }}>→</span>
      {text}
    </div>
  )
}

export default function LandingDemo() {
  const { isDark } = useTheme()

  return (
    <section className="py-24 px-6" style={{ background: 'var(--surface)' }}>
      <div className="max-w-5xl mx-auto">
        <motion.div variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }} className="text-center mb-14">
          <p style={{ color: 'var(--teal-light)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 12 }}>
            Live Platform
          </p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 4.5vw, 46px)', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-1px', margin: 0 }}>
            See It In Action
          </h2>
        </motion.div>

        <motion.div
          variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}
          className="relative"
        >
          {/* Floating callouts */}
          <div className="hidden lg:block">
            <Callout text="Real-time batch tracking" x="68%" y="15%" />
            <Callout text="AI-detected anomaly flagged" x="12%" y="62%" />
            <Callout text="2.3T CO₂ avoided" x="62%" y="82%" />
          </div>

          {/* Browser frame */}
          <div
            className="rounded-2xl overflow-hidden mx-auto"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              boxShadow: isDark
                ? '0 0 60px rgba(10,126,110,0.15), 0 24px 80px rgba(0,0,0,0.6)'
                : 'var(--shadow-xl)',
              maxWidth: 720,
            }}
          >
            {/* Fake browser chrome */}
            <div className="flex items-center gap-3 px-4 py-3" style={{ background: 'var(--bg)', borderBottom: '1px solid var(--border-dim)' }}>
              <div className="flex items-center gap-1.5">
                {['#C0392B', '#E07B00', '#22C55E'].map((c) => (
                  <div key={c} style={{ width: 10, height: 10, borderRadius: '50%', background: c, opacity: 0.8 }} />
                ))}
              </div>
              <div className="flex-1 mx-2 px-3 py-1 rounded-md flex items-center gap-2" style={{ background: 'var(--surface)', border: '1px solid var(--border-dim)' }}>
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="var(--text-muted)" strokeWidth="2"><circle cx="12" cy="12" r="3"/><path d="M12 1v4M12 19v4M4.22 4.22l2.83 2.83M16.95 16.95l2.83 2.83M1 12h4M19 12h4M4.22 19.78l2.83-2.83M16.95 7.05l2.83-2.83"/></svg>
                <span style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)' }}>circulens.app/dashboard</span>
              </div>
            </div>

            {/* Dashboard interior */}
            <div className="p-5">
              {/* Mini header */}
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p style={{ color: 'var(--text-primary)', fontSize: 12, fontWeight: 700 }}>Dashboard</p>
                  <p style={{ color: 'var(--text-muted)', fontSize: 9 }}>Material flow overview — March 2025</p>
                </div>
                <div className="flex items-center gap-1.5 px-2 py-1 rounded" style={{ background: 'var(--success-dim)' }}>
                  <div style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--success)' }} />
                  <span style={{ color: 'var(--success)', fontSize: 9, fontFamily: 'var(--font-mono)' }}>LIVE</span>
                </div>
              </div>

              {/* KPI row */}
              <div className="grid grid-cols-4 gap-2 mb-4">
                <MockKPI label="Active Batches" value="12" delta="8%" />
                <MockKPI label="CO₂ Avoided" value="2,347 kg" color="var(--success)" delta="11.7%" />
                <MockKPI label="Anomalies" value="4 open" color="var(--amber)" />
                <MockKPI label="Avg Trust" value="81/100" />
              </div>

              {/* Sankey + batch list */}
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2 rounded-lg p-3" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 8, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 6 }}>Material Flow</p>
                  <MockSankey />
                </div>
                <div className="rounded-lg p-3 flex flex-col gap-1.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                  <p style={{ color: 'var(--text-secondary)', fontSize: 8, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.05em', marginBottom: 4 }}>Active Batches</p>
                  {[
                    { id: 'BCH-001', mat: 'PET',  status: 'QC',         ok: true },
                    { id: 'BCH-002', mat: 'HDPE', status: 'PROCESSING',  ok: true },
                    { id: 'BCH-003', mat: 'MIXED',status: 'SEGREGATED', ok: false },
                    { id: 'BCH-004', mat: 'PET',  status: 'PROCESSING',  ok: true },
                  ].map((b) => (
                    <div key={b.id} className="flex items-center justify-between px-2 py-1.5 rounded" style={{ background: b.ok ? 'transparent' : 'var(--danger-dim)', border: `1px solid ${b.ok ? 'var(--border-dim)' : 'var(--danger-dim)'}` }}>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 7, color: 'var(--text-muted)' }}>{b.id}</span>
                      <span style={{ fontSize: 7, color: b.ok ? 'var(--text-secondary)' : 'var(--amber)' }}>{b.ok ? b.status : '⚠ ' + b.status}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>

          {/* Glow under frame */}
          <div style={{
            position: 'absolute', bottom: -20, left: '50%', transform: 'translateX(-50%)',
            width: 400, height: 40,
            background: isDark ? 'rgba(10,126,110,0.15)' : 'rgba(10,126,110,0.06)',
            filter: 'blur(20px)', borderRadius: '50%',
          }} />
        </motion.div>
      </div>
    </section>
  )
}
