import { motion } from 'framer-motion'
import { useCountUp } from '../../hooks/useCountUp.js'

const reveal = {
  initial: { opacity: 0, y: 30 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.5, ease: [0.4, 0, 0.2, 1] } },
}

/** Single animated stat display */
function Stat({ target, suffix = '', decimals = 0, label, sub, delay = 0 }) {
  const [count, ref] = useCountUp(target, 2200, decimals)
  const displayVal = decimals > 0
    ? count.toFixed(decimals) + suffix
    : count.toLocaleString('en-IN') + suffix

  return (
    <motion.div
      ref={ref}
      variants={reveal}
      initial="initial"
      whileInView="animate"
      viewport={{ once: true }}
      transition={{ delay }}
      className="text-center px-4"
    >
      <p
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 'clamp(36px, 5vw, 60px)',
          fontWeight: 900,
          color: 'var(--teal-light)',
          letterSpacing: '-2px',
          lineHeight: 1,
          margin: '0 0 8px',
        }}
      >
        {displayVal}
      </p>
      <p style={{ color: 'var(--text-primary)', fontSize: 14, fontWeight: 600, marginBottom: 4 }}>
        {label}
      </p>
      <p style={{ color: 'var(--text-muted)', fontSize: 12 }}>{sub}</p>
    </motion.div>
  )
}

export default function LandingImpact() {
  return (
    <section id="impact" className="py-24 px-6" style={{ background: 'var(--bg)', borderTop: '1px solid var(--border-dim)', borderBottom: '1px solid var(--border-dim)' }}>
      <div className="max-w-6xl mx-auto">
        <motion.div variants={reveal} initial="initial" whileInView="animate" viewport={{ once: true }} className="text-center mb-16">
          <p style={{ color: 'var(--teal-light)', fontSize: 11, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.12em', marginBottom: 12 }}>
            Real Numbers. Right Now.
          </p>
          <h2 style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(28px, 4.5vw, 46px)', fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-1px', margin: 0 }}>
            March 2025 — Live Impact
          </h2>
        </motion.div>

        <div
          className="grid grid-cols-2 md:grid-cols-4 gap-8"
          style={{ borderTop: '1px solid var(--border-dim)', paddingTop: 48 }}
        >
          <Stat
            target={3080}
            suffix=" kg"
            label="Material Tracked"
            sub="This month across 5 vendors"
            delay={0}
          />
          <Stat
            target={2347}
            suffix=" kg"
            label="CO₂ Avoided"
            sub="= planting 117 trees"
            delay={0.1}
          />
          <Stat
            target={94.2}
            suffix="%"
            decimals={1}
            label="Data Accuracy"
            sub="Yield model precision"
            delay={0.2}
          />
          <Stat
            target={8}
            suffix=" passports"
            label="Verified & Sealed"
            sub="Immutable chain of custody"
            delay={0.3}
          />
        </div>

        {/* Teal divider line */}
        <motion.div
          initial={{ scaleX: 0 }}
          whileInView={{ scaleX: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1, ease: [0.4, 0, 0.2, 1], delay: 0.4 }}
          className="mt-16 h-px"
          style={{ background: 'linear-gradient(to right, transparent, var(--teal), transparent)', transformOrigin: 'center' }}
        />
      </div>
    </section>
  )
}
