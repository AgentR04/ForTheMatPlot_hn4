import { motion } from 'framer-motion'

const reveal = {
  initial: { opacity: 0, y: 40 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] } },
}

function ChannelIcons() {
  return (
    <div className="flex items-center gap-3 mb-5">
      {/* WhatsApp — brand color kept intentionally */}
      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'rgba(37,211,102,0.15)' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="#25D366"><path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347z"/><path d="M12 0C5.373 0 0 5.373 0 12c0 2.025.507 3.934 1.399 5.61L0 24l6.545-1.376A11.942 11.942 0 0012 24c6.627 0 12-5.373 12-12S18.627 0 12 0zm0 21.818a9.8 9.8 0 01-5.031-1.385l-.361-.214-3.732.784.808-3.62-.235-.372A9.793 9.793 0 012.182 12C2.182 6.57 6.57 2.182 12 2.182S21.818 6.57 21.818 12 17.43 21.818 12 21.818z"/></svg>
      </div>
      {/* QR */}
      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--teal-dim)' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--teal-light)" strokeWidth="2"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="5" y="5" width="3" height="3" fill="var(--teal-light)"/><rect x="16" y="5" width="3" height="3" fill="var(--teal-light)"/><rect x="5" y="16" width="3" height="3" fill="var(--teal-light)"/><line x1="14" y1="14" x2="14" y2="14"/><line x1="17" y1="14" x2="17" y2="14"/><line x1="20" y1="14" x2="20" y2="14"/><line x1="14" y1="17" x2="14" y2="17"/><line x1="20" y1="17" x2="20" y2="17"/><line x1="14" y1="20" x2="17" y2="20"/><line x1="20" y1="20" x2="20" y2="20"/></svg>
      </div>
      {/* Mic */}
      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--blue-dim)' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--blue)" strokeWidth="2" strokeLinecap="round"><rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0014 0"/><line x1="12" y1="19" x2="12" y2="22"/><line x1="9" y1="22" x2="15" y2="22"/></svg>
      </div>
      {/* Chat */}
      <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: 'var(--purple-dim)' }}>
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--purple)" strokeWidth="2" strokeLinecap="round"><path d="M21 15a2 2 0 01-2 2H7l-4 4V5a2 2 0 012-2h14a2 2 0 012 2z"/></svg>
      </div>
    </div>
  )
}

const planes = [
  {
    id: 'input',
    bg: 'var(--navy)',
    accent: 'var(--blue)',
    border: 'var(--blue-dim)',
    tag: 'Input Plane',
    title: 'Any Channel. Every Worker.',
    body: 'Field workers and dealers submit data via WhatsApp, QR scan, voice, or web chat. No training required. No new hardware. Works on any phone.',
    stat: '5 input channels',
    icon: <ChannelIcons />,
  },
  {
    id: 'intelligence',
    bg: 'var(--teal)',
    accent: '#fff',
    border: 'rgba(255,255,255,0.15)',
    tag: 'Intelligence Plane',
    title: 'AI Understands. ML Validates.',
    body: 'Gemma 2B extracts structured records from plain-language messages. XGBoost predicts yield. Isolation Forest catches anomalies. Pydantic validates every record before it touches the database.',
    stat: 'Gemma 2B · <3B params · On-device ready',
    icon: (
      <div className="flex items-center gap-2 mb-5">
        {['EXTRACT', 'VALIDATE', 'PREDICT', 'FLAG'].map((t) => (
          <span key={t} className="px-2 py-1 rounded text-xs font-medium" style={{ background: 'rgba(255,255,255,0.15)', color: '#fff', fontFamily: 'var(--font-mono)' }}>{t}</span>
        ))}
      </div>
    ),
  },
  {
    id: 'trust',
    bg: 'linear-gradient(135deg, var(--navy) 0%, var(--teal) 100%)',
    accent: 'var(--teal-light)',
    border: 'var(--border)',
    tag: 'Trust Plane',
    title: 'Data You Can Show in Court.',
    body: 'Every dispatched batch gets a public, immutable Material Passport. Chain of custody. Mass balance. Carbon impact. One URL. No login needed.',
    stat: 'Passport sealed at dispatch. Forever.',
    icon: (
      <div className="flex items-center gap-3 mb-5">
        <div className="px-3 py-2 rounded-lg flex items-center gap-2 text-xs" style={{ background: 'var(--teal-dim)', border: '1px solid var(--teal-light)', color: 'var(--teal-light)', fontFamily: 'var(--font-mono)' }}>
          <svg width="10" height="10" viewBox="0 0 10 10"><path d="M2 5L4 7L8 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" fill="none"/></svg>
          VERIFIED
        </div>
        <div className="text-xs" style={{ color: 'rgba(255,255,255,0.6)', fontFamily: 'var(--font-mono)' }}>BCH-2025-D01</div>
      </div>
    ),
  },
]

export default function LandingPlanes() {
  return (
    <section
      id="how-it-works"
      className="py-24 px-6 relative overflow-hidden"
      style={{
        background: `
          radial-gradient(740px 420px at 85% 8%, rgba(20, 212, 168, 0.10), transparent 62%),
          radial-gradient(620px 360px at 12% 86%, rgba(96, 165, 250, 0.10), transparent 62%),
          var(--bg)
        `,
      }}
    >
      <div
        aria-hidden
        className="absolute inset-0 pointer-events-none"
        style={{ background: 'linear-gradient(130deg, rgba(167,139,250,0.03), transparent 42%, rgba(10,126,110,0.03) 100%)', zIndex: 0 }}
      />
      <div className="max-w-6xl mx-auto relative z-10">
        <motion.div variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }} className="text-center mb-16">
          <p style={{ color: 'var(--teal-light)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 12 }}>
            How CIRCULENS Works
          </p>
          <h2 id="the-system" style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 4.5vw, 46px)', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-1px', margin: 0 }}>
            Three planes. One unbroken chain.
          </h2>
        </motion.div>

        <div className="grid md:grid-cols-3 gap-5">
          {planes.map((p, i) => (
            <motion.div
              key={p.id}
              variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }}
              transition={{ delay: i * 0.15 }}
              className="p-7 rounded-2xl flex flex-col"
              style={{ background: p.bg, border: `1px solid ${p.border}`, minHeight: 320, boxShadow: 'var(--shadow-md)' }}
            >
              {p.icon}
              <p style={{ color: p.accent, fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 10, opacity: p.id === 'intelligence' ? 0.9 : 0.8 }}>
                {p.tag}
              </p>
              <h3 style={{ fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 900, color: p.id === 'intelligence' ? '#fff' : 'var(--text-primary)', marginBottom: 12, letterSpacing: '-0.3px', lineHeight: 1.2 }}>
                {p.title}
              </h3>
              <p style={{ color: p.id === 'intelligence' ? 'rgba(255,255,255,0.92)' : 'var(--text-secondary)', fontSize: 13, lineHeight: 1.7, flex: 1, marginBottom: 16 }}>
                {p.body}
              </p>
              <div className="pt-4 mt-auto" style={{ borderTop: `1px solid ${p.border}` }}>
                <p style={{ color: p.accent, fontSize: 11, fontFamily: 'var(--font-mono)' }}>{p.stat}</p>
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  )
}
