import { motion } from 'framer-motion'
import { CheckCircle, Shield } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext.jsx'

const reveal = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] } },
}

function BadgeRow({ badges, color }) {
  return (
    <div className="flex flex-wrap gap-2 mt-5">
      {badges.map((b) => (
        <span
          key={b}
          className="flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium"
          style={{ background: `${color}15`, border: `1px solid ${color}40`, color }}
        >
          <CheckCircle size={10} /> {b}
        </span>
      ))}
    </div>
  )
}

export default function LandingBrands() {
  const { isDark } = useTheme()

  return (
    <section
      id="for-brands"
      className="py-24 px-6 relative overflow-hidden"
      style={{
        background: `
          radial-gradient(900px 500px at 15% 18%, rgba(20,212,168,0.08), transparent 66%),
          radial-gradient(640px 380px at 88% 22%, rgba(96,165,250,0.10), transparent 68%),
          var(--surface)
        `,
      }}
    >
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(180deg, rgba(10,126,110,0.02) 0%, transparent 45%, rgba(59,130,246,0.025) 100%)', zIndex: 0 }}
      />
      <div className="max-w-6xl mx-auto relative z-10">
        <motion.div variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }} className="text-center mb-16">
          <p style={{ color: 'var(--teal-light)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 12 }}>
            Built For Both Sides
          </p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 4.5vw, 46px)', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-1px', margin: 0 }}>
            Brands report. Regulators verify.
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* For Brands */}
          <motion.div
            variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}
            transition={{ delay: 0 }}
            className="p-8 rounded-2xl"
            style={{ background: 'var(--card)', border: '1px solid var(--border)', position: 'relative', overflow: 'hidden' }}
          >
            {/* Background accent */}
            <div style={{ position: 'absolute', top: -40, right: -40, width: 160, height: 160, borderRadius: '50%', background: 'var(--teal-dim)', filter: 'blur(30px)' }} />

            <div className="mb-5 inline-flex p-3 rounded-xl" style={{ background: 'var(--teal-dim)' }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="var(--teal-light)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <rect x="2" y="3" width="20" height="14" rx="2"/><path d="M8 21h8M12 17v4"/>
              </svg>
            </div>

            <p style={{ color: 'var(--teal-light)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>
              For Brands
            </p>
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-0.5px', margin: '0 0 14px', lineHeight: 1.15 }}>
              Your EPR report, pre-verified.
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.75 }}>
              One-click PDF export of your verified tonnage. Batch-level QR links for every tonne.
              Carbon avoidance for your sustainability report. Built to satisfy MoEFCC requirements.
            </p>
            <BadgeRow
              badges={['EPR Compliant', 'Carbon Verified', 'Audit Ready']}
              color="var(--teal-light)"
            />
          </motion.div>

          {/* For Regulators */}
          <motion.div
            variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}
            transition={{ delay: 0.15 }}
            className="p-8 rounded-2xl"
            style={{ background: 'var(--card)', border: '1px solid var(--border)', position: 'relative', overflow: 'hidden' }}
          >
            <div style={{ position: 'absolute', top: -40, right: -40, width: 160, height: 160, borderRadius: '50%', background: 'var(--blue-dim)', filter: 'blur(30px)' }} />

            <div className="mb-5 inline-flex p-3 rounded-xl" style={{ background: 'var(--blue-dim)' }}>
              <Shield size={22} style={{ color: 'var(--blue)' }} />
            </div>

            <p style={{ color: 'var(--blue)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10 }}>
              For Regulators
            </p>
            <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 26, fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-0.5px', margin: '0 0 14px', lineHeight: 1.15 }}>
              Audit trails that don't require trust.
            </h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, lineHeight: 1.75 }}>
              Immutable BigQuery records. Anomaly detection that flags impossible weight gains automatically.
              Every record timestamped and locked at dispatch. Nothing can be edited retroactively.
            </p>
            <BadgeRow
              badges={['Tamper-evident', 'AI-flagged anomalies', 'Public passports']}
              color="var(--blue)"
            />
          </motion.div>
        </div>
      </div>
    </section>
  )
}
