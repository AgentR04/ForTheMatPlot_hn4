import { useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowRight, Play } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext.jsx'
import { useMemo, useRef, useState, useCallback, useEffect, lazy, Suspense } from 'react'
const Spline = lazy(() => import('@splinetool/react-spline'))

/** Home hero 3D scene (Spline) — same URL as marketing layout reference */
const HERO_SPLINE_SCENE =
  'https://prod.spline.design/cWm7BgOyAnVHXDDU/scene.splinecode'

const stagger = {
  animate: { transition: { staggerChildren: 0.1 } },
}
const fadeUp = {
  initial:  { opacity: 0, y: 30 },
  animate:  { opacity: 1, y: 0, transition: { duration: 0.6, ease: [0.4, 0, 0.2, 1] } },
}
/** Dot-grid SVG as a data-URI background */
const dotGridBg = `url("data:image/svg+xml,%3Csvg width='28' height='28' viewBox='0 0 28 28' xmlns='http://www.w3.org/2000/svg'%3E%3Ccircle cx='1' cy='1' r='1' fill='rgba(10%2C126%2C110%2C0.18)'/%3E%3C/svg%3E")`

export default function LandingHero() {
  const navigate = useNavigate()
  const { isDark } = useTheme()
  const sectionRef = useRef(null)
  const [splineReady, setSplineReady] = useState(false)
  const splineFallbackRef = useRef(null)

  const handleSplineLoad = useCallback((app) => {
    setSplineReady(true)
    if (splineFallbackRef.current != null) {
      clearTimeout(splineFallbackRef.current)
      splineFallbackRef.current = null
    }

    // "Polish" the cube framing by adjusting cube-like object's transform on load.
    // We do this in the Spline runtime (via `onLoad`) so the layout stays consistent.
    try {
      const objects = app?.getAllObjects?.() ?? []

      const cubeCandidates = objects.filter((o) => {
        const n = (o?.name ?? '').toString().toLowerCase()
        return n.includes('cube') || n.includes('box')
      })

      if (cubeCandidates.length > 0) {
        cubeCandidates.forEach((o) => {
          // Shift cube slightly right.
          if (o.position && typeof o.position.x === 'number') o.position.x += 0.12

          // Rotate to an isometric-ish 3-face view.
          if (o.rotation) {
            o.rotation.x = 0.62
            o.rotation.y = 0.78
            o.rotation.z = 0
          }
        })

        app?.requestRender?.()
      }
    } catch (e) {
      console.warn('Spline polish transform failed:', e)
    }
  }, [])

  useEffect(() => {
    const id = setTimeout(() => setSplineReady(true), 3200)
    splineFallbackRef.current = id
    return () => {
      clearTimeout(id)
      splineFallbackRef.current = null
    }
  }, [])

  const supportsFinePointer = useMemo(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return false
    return window.matchMedia('(pointer: fine)').matches && window.matchMedia('(hover: hover)').matches
  }, [])

  const rafRef = useRef(null)
  const handleMouseMove = (e) => {
    if (!supportsFinePointer) return
    if (rafRef.current) return

    rafRef.current = requestAnimationFrame(() => {
      const el = sectionRef.current
      if (!el) {
        rafRef.current = null
        return
      }
      const r = el.getBoundingClientRect()
      const x = ((e.clientX - r.left) / r.width) * 100
      const y = ((e.clientY - r.top) / r.height) * 100
      el.style.setProperty('--mx', `${x.toFixed(2)}%`)
      el.style.setProperty('--my', `${y.toFixed(2)}%`)
      rafRef.current = null
    })
  }

  useEffect(() => {
    return () => {
      if (rafRef.current) cancelAnimationFrame(rafRef.current)
    }
  }, [])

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
        className="absolute inset-0 pointer-events-none"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 80% 60% at 40% 50%, rgba(13,43,69,0.8) 0%, transparent 70%)'
            : 'radial-gradient(ellipse 80% 60% at 40% 50%, rgba(10,126,110,0.04) 0%, transparent 70%)',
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
          willChange: 'transform',
          background: isDark
            ? 'radial-gradient(circle, rgba(16,185,129,0.12) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(16,185,129,0.04) 0%, transparent 70%)',
          filter: 'blur(20px)' }} />
      <div className="orb-float-2 absolute pointer-events-none"
        style={{ top: '55%', left: '70%', width: 300, height: 300, borderRadius: '50%',
          willChange: 'transform',
          background: isDark
            ? 'radial-gradient(circle, rgba(16,185,129,0.10) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(16,185,129,0.03) 0%, transparent 70%)',
          filter: 'blur(30px)' }} />
      <div className="orb-float-3 absolute pointer-events-none"
        style={{ top: '-5%', left: '30%', width: 250, height: 250, borderRadius: '50%',
          willChange: 'transform',
          background: isDark
            ? 'radial-gradient(circle, rgba(13,43,69,0.5) 0%, transparent 70%)'
            : 'radial-gradient(circle, rgba(10,126,110,0.03) 0%, transparent 70%)',
          filter: 'blur(25px)' }} />

      {/* Full hero Spline canvas; translated left so right-side cube stays fully visible */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: splineReady ? 1 : 0 }}
        transition={{ delay: 0.2, duration: 0.8 }}
        className="absolute inset-0 z-1"
        style={{
          transform: 'translateX(15.0%) scale(1.0)',
          transformOrigin: 'center center',
          pointerEvents: 'none',
        }}
      >
        <Suspense fallback={null}>
          <Spline
            scene={HERO_SPLINE_SCENE}
            onLoad={handleSplineLoad}
            style={{ width: '100%', height: '100%' }}
          />
        </Suspense>
      </motion.div>

      {/* Left content overlay */}
      <div className="relative z-10 max-w-7xl mx-auto px-6 pt-24 pb-16 w-full">
        <motion.div
          className="relative z-10 w-full lg:max-w-[56%]"
          variants={stagger}
          initial="initial"
          animate="animate"
        >
          {/* Eyebrow */}
          <motion.div variants={fadeUp} className="mb-6">
            <span
              className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-semibold uppercase"
              style={{ background: 'var(--teal-dim)', color: 'var(--teal-light)', border: '1px solid var(--border)', fontFamily: 'var(--font-mono)', letterSpacing: '0.1em' }}
            >
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--success)', flexShrink: 0, display: 'inline-block' }} className="breathe" />
              Intelligent traceability infrastructure
            </span>
          </motion.div>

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

          <motion.p
            variants={fadeUp}
            style={{ color: 'var(--text-secondary)', fontSize: 'clamp(16px, 2vw, 20px)', lineHeight: 1.65, maxWidth: 520, marginBottom: 40 }}
          >
            CIRCULENS tracks recycled material from street-level collection to final dispatch —
            creating the verified chain of custody that India's EPR ecosystem demands.
          </motion.p>

          <motion.div variants={fadeUp} className="flex items-center gap-4 flex-wrap">
            <motion.button
              whileTap={{ scale: 0.97 }}
              whileHover={{ scale: 1.02 }}
              onClick={() => navigate('/login')}
              className="flex items-center gap-2 px-6 py-3.5 rounded-full font-semibold text-sm"
              style={{ background: 'var(--teal)', color: '#fff', border: 'none', cursor: 'pointer', boxShadow: 'var(--shadow-teal)' }}
            >
              See the Dashboard <ArrowRight size={16} aria-hidden />
            </motion.button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' })}
              className="flex items-center gap-2 px-6 py-3.5 rounded-full text-sm font-medium"
              style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer' }}
            >
              <Play size={14} strokeWidth={2} className="shrink-0" aria-hidden /> How It Works
            </motion.button>
          </motion.div>
        </motion.div>

        {/* Removed readability mask to eliminate 'container' look */}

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

      {!splineReady && (
        <div
          className="absolute inset-0 flex items-center justify-center pointer-events-none z-20"
          style={{ background: 'var(--bg)' }}
        >
          <span
            className="h-9 w-9 rounded-full border-2 border-(--teal) border-t-transparent animate-spin"
            style={{ opacity: 0.45 }}
            aria-hidden
          />
        </div>
      )}
    </section>
  )
}
