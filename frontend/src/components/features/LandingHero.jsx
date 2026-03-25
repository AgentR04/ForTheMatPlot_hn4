import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Play } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext.jsx'
import { useMemo, useRef } from 'react'

const stagger = {
  animate: { transition: { staggerChildren: 0.1 } },
}
const fadeUp = {
  initial:  { opacity: 0, y: 30 },
  animate:  { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] } },
}
const statCards = [
  {
    id: 'co2',
    label: 'CO₂ avoided this month',
    value: '2,347 kg',
    sub: '= planting 117 trees',
    color: 'var(--teal-light)',
    delay: 0.6,
    offset: 'translate(0, 0)',
    zIndex: 3,
  },
  {
    id: 'accuracy',
    label: 'Data capture accuracy',
    value: '94.2%',
    sub: 'Yield model precision',
    color: 'var(--success)',
    delay: 0.75,
    offset: 'translate(40px, -44px)',
    zIndex: 2,
  },
  {
    id: 'ops',
    label: 'Operations',
    value: '12 batches · 5 vendors',
    sub: 'Active this month',
    color: 'var(--blue)',
    delay: 0.9,
    offset: 'translate(-32px, 48px)',
    zIndex: 1,
  },
]

/** Dot-grid SVG as a data-URI background */
const dotGridBg = `url("data:image/svg+xml,%3Csvg width='28' height='28' viewBox='0 0 28 28' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='1' cy='1' r='1' fill='rgba(10%2C126%2C110%2C0.18)'/%3E%3C/svg%3E")`

export default function LandingHero() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const sectionRef = useRef(null)

  const supportsFinePointer = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches
  }, [])

  const handleMouseMove = (e) => {
    if (!supportsFinePointer) return
    const el = sectionRef.current
    if (!el) return
    const r = el.getBoundingClientRect()
    const x = ((e.clientX - r.left) / r.width) * 100
    const y = ((e.clientY - r.top) / r.height) * 100
    el.style.setProperty('--mx', `${x.toFixed(2)}%`)
    el.style.setProperty('--my', `${y.toFixed(2)}%`)
  }

  return (
    <section
      ref={sectionRef}
      onMouseMove={handleMouseMove}
      className="relative min-h-screen flex items-center overflow-hidden"
      style={{
        background: 'var(--bg)',
        // Defaults for spotlight before first mouse move
        '--mx': '52%',
        '--my': '38%',
      }}
    >
      {/* Animated aurora + reactive spotlight + noise grain */}
      <div className="hero-aurora" />
      <div className="hero-spotlight" style={{ opacity: supportsFinePointer ? 1 : 0.65 }} />
      <div className="hero-noise" />

      {/* Breathing radial gradient */}
      <div
        className="absolute inset-0 pointer-events-none breathe"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 80% 60% at 40% 50%, rgba(13,43,69,0.9) 0%, transparent 70%)'
            : 'radial-gradient(ellipse 80% 60% at 40% 50%, rgba(10,126,110,0.06) 0%, transparent 70%)',
        }}
      />

      {/* Dot grid */}
      <div
        className="absolute inset-0 pointer-events-none"
        style={{ backgroundImage: dotGridBg, opacity: isDark ? 1 : 0.4 }}
      />

      {/* Floating orbs — intensity adapts to theme */}
      <div className="orb-float-1 absolute pointer-events-none"
        style={{ top: '15%', left: '55%', width: 400, height: 400, borderRadius: '50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(10,126,110,0.14) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(10,126,110,0.06) 0%, transparent 70%)',
          filter: 'blur(40px)' }} />
      <div className="orb-float-2 absolute pointer-events-none"
        style={{ top: '55%', left: '70%', width: 300, height: 300, borderRadius: '50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(10,126,110,0.10) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(10,126,110,0.04) 0%, transparent 70%)',
          filter: 'blur(60px)' }} />
      <div className="orb-float-3 absolute pointer-events-none"
        style={{ top: '-5%', left: '30%', width: 250, height: 250, borderRadius: '50%',
          background: isDark
            ? 'radial-gradient(circle, rgba(13,43,69,0.6) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(10,126,110,0.04) 0%, transparent 70%)',
          filter: 'blur(50px)' }} />

      <div className="relative z-10 max-w-7xl mx-auto px-6 pt-24 pb-16 w-full">
        <div className="grid lg:grid-cols-5 gap-12 items-center">

          {/* ── Left content (3/5) ── */}
          <motion.div
            className="lg:col-span-3"
            variants={stagger}
            initial="initial"
            animate="animate"
          >
            {/* Eyebrow */}
            <motion.div variants={fadeUp} className="mb-6">
              <span
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold"
                style={{ background: 'var(--teal-dim)', color: 'var(--teal-light)', border: '1px solid var(--border)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em', textTransform: 'uppercase' }}
              >
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', flexShrink: 0, display: 'inline-block' }} className="breathe" />
                Intelligent Traceability Infrastructure
              </span>
            </motion.div>

            {/* H1 */}
            <motion.h1 variants={fadeUp} style={{ margin: '0 0 24px', lineHeight: 1.0 }}>
              <span style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(52px, 7vw, 82px)', fontWeight: 900, color: 'var(--text-primary)', display: 'block', letterSpacing: '-3px' }}>
                Every Kilogram.
              </span>
              <span
                className="pulse-glow"
                style={{ fontFamily: 'var(--font-serif)', fontSize: 'clamp(52px, 7vw, 82px)', fontWeight: 900, color: 'var(--teal-light)', display: 'block', letterSpacing: '-3px', fontStyle: 'italic' }}
              >
                Provable.
              </span>
            </motion.h1>

            {/* Subheadline */}
            <motion.p
              variants={fadeUp}
              style={{ color: 'var(--text-secondary)', fontSize: 'clamp(16px, 2vw, 20px)', lineHeight: 1.65, maxWidth: 520, marginBottom: 40 }}
            >
              CIRCULENS tracks recycled material from street-level collection to final dispatch —
              creating the verified chain of custody that India's EPR ecosystem demands.
            </motion.p>

            {/* CTAs */}
            <motion.div variants={fadeUp} className="flex items-center gap-4 flex-wrap">
              <motion.button
                whileTap={{ scale: 0.97 }}
                whileHover={{ scale: 1.02 }}
                onClick={() => navigate('/login')}
                className="flex items-center gap-2 px-6 py-3.5 rounded-xl font-semibold text-sm"
                style={{ background: 'var(--teal)', color: '#fff', border: 'none', cursor: 'pointer', boxShadow: 'var(--shadow-teal)' }}
              >
                See the Dashboard <ArrowRight size={16} />
              </motion.button>
              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
                className="flex items-center gap-2 px-6 py-3.5 rounded-xl text-sm font-medium"
                style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer' }}
              >
                <Play size={14} /> How It Works
              </motion.button>
            </motion.div>
          </motion.div>

          {/* ── Right stat card cluster (2/5) ── */}
          <div className="lg:col-span-2 relative flex justify-center items-center" style={{ minHeight: 320 }}>
            {statCards.map((card) => (
              <motion.div
                key={card.id}
                initial={{ opacity: 0, y: 30, scale: 0.9 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                transition={{ delay: card.delay, duration: 0.5, ease: [0.4, 0, 0.2, 1] }}
                style={{
                  position: 'absolute',
                  transform: card.offset,
                  zIndex: card.zIndex,
                  background: isDark
                    ? 'linear-gradient(180deg, rgba(21,32,58,0.78) 0%, rgba(21,32,58,0.58) 100%)'
                    : 'linear-gradient(180deg, rgba(255,255,255,0.92) 0%, rgba(255,255,255,0.78) 100%)',
                  border: '1px solid var(--border)',
                  borderRadius: 16,
                  padding: '18px 22px',
                  backdropFilter: 'blur(12px)',
                  WebkitBackdropFilter: 'blur(12px)',
                  boxShadow: isDark
                    ? '0 0 30px rgba(10,126,110,0.15), 0 8px 32px rgba(0,0,0,0.5)'
                    : 'var(--shadow-lg)',
                  minWidth: 200,
                  maxWidth: 260,
                }}
                whileHover={{ y: -3, scale: 1.01 }}
              >
                <p style={{ color: 'var(--text-muted)', fontSize: 10, fontFamily: 'var(--font-mono)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                  {card.label}
                </p>
                <p
                  className={card.id === 'co2' ? 'pulse-glow' : ''}
                  style={{ fontFamily: 'var(--font-serif)', fontSize: card.id === 'ops' ? 16 : 26, fontWeight: 900, color: card.color, letterSpacing: '-0.5px', margin: '0 0 4px', lineHeight: 1.1 }}
                >
                  {card.value}
                </p>
                <p style={{ color: 'var(--text-muted)', fontSize: 11 }}>{card.sub}</p>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Scroll cue */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 1.4 }}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 flex flex-col items-center gap-2"
        >
          <motion.div
            animate={{ y: [0, 8, 0] }}
            transition={{ duration: 1.6, repeat: Infinity, ease: 'easeInOut' }}
            style={{ width: 1, height: 40, background: 'linear-gradient(to bottom, var(--border), transparent)' }}
          />
        </motion.div>
      </div>
    </section>
  )
}
