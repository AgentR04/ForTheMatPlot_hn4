import { motion } from 'framer-motion'

const reveal = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] } },
}

const problems = [
  {
    icon: (
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        <rect x="8" y="6" width="20" height="24" rx="3" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="13" y1="13" x2="23" y2="23" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <line x1="23" y1="13" x2="13" y2="23" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        <circle cx="28" cy="28" r="6" fill="var(--danger)" stroke="var(--bg)" strokeWidth="2"/>
        <line x1="26" y1="28" x2="30" y2="28" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
    title: 'Field workers log nothing',
    desc: 'Collection happens on paper — or not at all. No timestamp, no GPS, no weight. Just a handshake and a guess.',
  },
  {
    icon: (
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        <path d="M18 8 L28 14 L28 22 L18 28 L8 22 L8 14 Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round"/>
        <circle cx="18" cy="18" r="3" fill="none" stroke="currentColor" strokeWidth="1.5"/>
        <text x="18" y="19.5" textAnchor="middle" fill="currentColor" fontSize="8" fontWeight="700">?</text>
      </svg>
    ),
    title: 'Facilities can\'t detect fraud',
    desc: 'Weight manipulation and phantom batches go undetected. No baseline. No alerts. No accountability.',
  },
  {
    icon: (
      <svg width="36" height="36" viewBox="0 0 36 36" fill="none">
        <rect x="8" y="6" width="20" height="24" rx="2" stroke="currentColor" strokeWidth="1.5"/>
        <line x1="12" y1="13" x2="24" y2="13" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
        <line x1="12" y1="17" x2="24" y2="17" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
        <line x1="12" y1="21" x2="20" y2="21" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round"/>
        <circle cx="27" cy="27" r="6" fill="var(--danger)" stroke="var(--bg)" strokeWidth="2"/>
        <line x1="25" y1="27" x2="29" y2="27" stroke="white" strokeWidth="1.5" strokeLinecap="round"/>
      </svg>
    ),
    title: 'Brands have no verified tonnage',
    desc: 'EPR compliance reports are built on unverified claims. No chain of custody. No audit trail. No trust.',
  },
]

/** Flow diagram — broken vs CIRCULENS */
const NODES = ['Picker', 'Scrap Dealer', 'Facility', 'Brand']

function BrokenChain() {
  return (
    <div className="flex items-center gap-0 w-full" style={{ padding: '0 8px' }}>
      {NODES.map((node, i) => (
        <div key={node} className="flex items-center flex-1">
          <div className="flex flex-col items-center flex-1">
            <div className="w-10 h-10 rounded-full flex items-center justify-center text-xs font-medium"
              style={{ background: 'var(--danger-dim)', border: '1.5px dashed var(--danger)', color: 'var(--danger)' }}>
              {i + 1}
            </div>
            <p style={{ color: 'var(--text-muted)', fontSize: 10, marginTop: 6, textAlign: 'center', fontFamily: 'var(--font-mono)' }}>{node}</p>
          </div>
          {i < NODES.length - 1 && (
            <div className="flex-1 flex items-center justify-center pb-5">
              <svg width="48" height="12" viewBox="0 0 48 12">
                <line x1="0" y1="6" x2="42" y2="6" stroke="var(--danger)" strokeWidth="1.5" strokeDasharray="4 3"/>
                <line x1="38" y1="2" x2="46" y2="6" stroke="var(--danger)" strokeWidth="1.5"/>
                <line x1="38" y1="10" x2="46" y2="6" stroke="var(--danger)" strokeWidth="1.5"/>
              </svg>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

function CIRCULENSChain() {
  return (
    <div className="flex items-center gap-0 w-full" style={{ padding: '0 8px' }}>
      {NODES.map((node, i) => (
        <div key={node} className="flex items-center flex-1">
          <div className="flex flex-col items-center flex-1">
            <div className="w-10 h-10 rounded-full flex items-center justify-center"
              style={{ background: 'var(--teal-dim)', border: '1.5px solid var(--teal)' }}>
              <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
                <path d="M2.5 7L5.5 10L11.5 4" stroke="var(--teal-light)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 10, marginTop: 6, textAlign: 'center', fontFamily: 'var(--font-mono)' }}>{node}</p>
          </div>
          {i < NODES.length - 1 && (
            <div className="flex-1 flex items-center justify-center pb-5">
              <svg width="48" height="12" viewBox="0 0 48 12">
                <line x1="0" y1="6" x2="42" y2="6" stroke="var(--teal)" strokeWidth="1.5"/>
                <line x1="38" y1="2" x2="46" y2="6" stroke="var(--teal)" strokeWidth="1.5"/>
                <line x1="38" y1="10" x2="46" y2="6" stroke="var(--teal)" strokeWidth="1.5"/>
              </svg>
            </div>
          )}
        </div>
      ))}
    </div>
  )
}

export default function LandingProblem() {
  return (
    <section
      className="py-24 px-6 relative overflow-hidden"
      style={{
        background: `
          radial-gradient(900px 500px at 8% 12%, var(--danger-dim), transparent 65%),
          radial-gradient(800px 420px at 88% 82%, var(--amber-dim), transparent 72%),
          var(--surface)
        `,
      }}
    >
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(160deg, rgba(10,126,110,0.03), transparent 45%, rgba(224,123,0,0.025) 100%)', zIndex: 0 }}
      />
      <div className="max-w-6xl mx-auto relative z-10">
        <motion.div
          variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}
          className="text-center mb-16"
        >
          <p style={{ color: 'var(--teal-light)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 12 }}>
            The Problem
          </p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(32px, 5vw, 52px)', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-1.5px', margin: '0 0 16px' }}>
            Recycling happens.{' '}
            <span style={{ color: 'var(--danger)', fontStyle: 'italic' }}>Proof doesn't.</span>
          </h2>
          <p style={{ color: 'var(--text-secondary)', fontSize: 16, maxWidth: 540, margin: '0 auto' }}>
            India's EPR system is built on unverifiable claims at every step in the chain.
          </p>
        </motion.div>

        {/* Problem columns */}
        <div className="grid md:grid-cols-3 gap-5 mb-16">
          {problems.map((p, i) => (
            <motion.div
              key={p.title}
              variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}
              transition={{ delay: i * 0.12 }}
              className="p-6 rounded-2xl"
              style={{ background: 'var(--card)', border: '1px solid var(--danger-dim)' }}
            >
              <div className="mb-4" style={{ color: 'var(--danger)' }}>{p.icon}</div>
              <h3 style={{ color: 'var(--text-primary)', fontSize: 15, fontWeight: 600, marginBottom: 8 }}>{p.title}</h3>
              <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.65 }}>{p.desc}</p>
            </motion.div>
          ))}
        </div>

        {/* Chain comparison */}
        <motion.div
          variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}
          className="rounded-2xl overflow-hidden"
          style={{ border: '1px solid var(--border)' }}
        >
          <div className="grid md:grid-cols-2">
            <div className="p-6" style={{ borderRight: '1px solid var(--border-dim)', background: 'var(--danger-dim)' }}>
              <p style={{ color: 'var(--danger)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 16 }}>
                Without CIRCULENS
              </p>
              <BrokenChain />
              <p style={{ color: 'var(--text-muted)', fontSize: 12, textAlign: 'center', marginTop: 12 }}>
                Broken custody. No audit trail. Unverifiable claims.
              </p>
            </div>
            <div className="p-6" style={{ background: 'var(--teal-dim)' }}>
              <p style={{ color: 'var(--teal-light)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 16 }}>
                With CIRCULENS
              </p>
              <CIRCULENSChain />
              <p style={{ color: 'var(--text-muted)', fontSize: 12, textAlign: 'center', marginTop: 12 }}>
                Every step verified. Immutable records. Zero trust gaps.
              </p>
            </div>
          </div>
        </motion.div>
      </div>
    </section>
  )
}
