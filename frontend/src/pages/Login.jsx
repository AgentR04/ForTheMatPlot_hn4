import { useState, useEffect } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import {
  AlertCircle, Eye, EyeOff, HardHat, BarChart2, ShieldCheck,
  Leaf, Package, Shield, CheckCircle, Loader2, ArrowRight, ChevronRight,
} from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'

// ── Role-based post-login destinations ──────────────────────
const ROLE_HOME = { manager: '/dashboard', worker: '/tasks', brand: '/verify' }

// ── Left panel: auto-rotating stat slides ───────────────────
const STATS = [
  {
    id: 0,
    Icon: Leaf,
    number: '2,347 kg',
    label: 'CO₂ avoided this month',
    color: '#22C55E',
  },
  {
    id: 1,
    Icon: Package,
    number: '12',
    label: 'active batches across 5 vendors',
    color: '#0FB99F',
  },
  {
    id: 2,
    Icon: Shield,
    number: '8',
    label: 'material passports sealed & verified',
    color: '#0FB99F',
  },
]

const ROLE_PILLS = [
  { label: 'Field Worker',     color: '#60A5FA' },
  { label: 'Plant Manager',    color: '#0FB99F' },
  { label: 'Brand / Regulator', color: '#E07B00' },
]

// ── Demo accounts for the quick-select panel ────────────────
const DEMO_ACCOUNTS = [
  { role: 'Field Worker',     email: 'worker@circulens.app',  Icon: HardHat,    color: '#60A5FA' },
  { role: 'Plant Manager',    email: 'manager@circulens.app', Icon: BarChart2,   color: '#0FB99F' },
  { role: 'Brand / Regulator', email: 'brand@circulens.app',  Icon: ShieldCheck, color: '#E07B00' },
]

const ROLE_OPTIONS = ['Field Worker', 'Plant Manager', 'Brand / Regulator']

// ── Shared input style helper ────────────────────────────────
function inputStyle(hasError = false) {
  return {
    width: '100%',
    padding: '10px 14px',
    borderRadius: 8,
    background: 'var(--card)',
    border: `1px solid ${hasError ? 'var(--danger)' : 'var(--border)'}`,
    color: 'var(--text-primary)',
    fontFamily: 'var(--font-mono)',
    fontSize: 13,
    outline: 'none',
    boxSizing: 'border-box',
    transition: 'border-color 0.2s',
  }
}

// ── Tiny inline field-error renderer ────────────────────────
function FieldError({ children }) {
  return (
    <div style={{ fontFamily: 'var(--font-sans)', fontSize: 12, color: 'var(--danger)', marginTop: 4 }}>
      {children}
    </div>
  )
}

// ── Generic text/email/password field for Create Account ────
function CreateField({ label, type = 'text', value, onChange, placeholder, error }) {
  return (
    <div>
      <label style={{
        display: 'block', fontFamily: 'var(--font-mono)', fontSize: 11,
        color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.08em',
      }}>
        {label}
      </label>
      <input
        type={type}
        value={value}
        onChange={e => onChange(e.target.value)}
        placeholder={placeholder}
        style={inputStyle(!!error)}
        onFocus={e => (e.target.style.borderColor = 'var(--teal)')}
        onBlur={e => (e.target.style.borderColor = error ? 'var(--danger)' : 'var(--border)')}
      />
      {error && <FieldError>{error}</FieldError>}
    </div>
  )
}

// ────────────────────────────────────────────────────────────
export default function Login() {
  const { login } = useAuth()
  const navigate  = useNavigate()
  const location  = useLocation()
  const from      = location.state?.from?.pathname

  // Left-panel carousel index
  const [carouselIdx, setCarouselIdx] = useState(0)

  // Which tab is active
  const [activeTab, setActiveTab] = useState('signin')

  // Sign-in form
  const [email,        setEmail]        = useState('')
  const [password,     setPassword]     = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [loading,      setLoading]      = useState(false)
  const [globalError,  setGlobalError]  = useState('')
  const [fieldErrors,  setFieldErrors]  = useState({})

  // Create-account form
  const [createForm, setCreateForm] = useState({
    name: '', email: '', org: '', role: 'Field Worker',
    password: '', confirmPassword: '',
  })
  const [createErrors,  setCreateErrors]  = useState({})
  const [createLoading, setCreateLoading] = useState(false)
  const [createSuccess, setCreateSuccess] = useState(false)

  // ── Auto-advance carousel every 4 s ─────────────────────
  useEffect(() => {
    const t = setInterval(() => setCarouselIdx(i => (i + 1) % STATS.length), 4000)
    return () => clearInterval(t)
  }, [])

  // ── Sign-in validation ───────────────────────────────────
  function validateSignIn() {
    const errs = {}
    if (!email.includes('@'))    errs.email    = 'Enter a valid email address.'
    if (password.length === 0)   errs.password = 'Password is required.'
    setFieldErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleSignIn(e) {
    e.preventDefault()
    setGlobalError('')
    if (!validateSignIn()) return
    setLoading(true)
    // 800 ms artificial delay to feel like a real auth roundtrip
    await new Promise(r => setTimeout(r, 800))
    const result = login(email, password)
    setLoading(false)
    if (result.success) {
      navigate(from ?? ROLE_HOME[result.role] ?? '/dashboard', { replace: true })
    } else {
      setGlobalError(result.error ?? 'Invalid credentials. Try a demo account.')
    }
  }

  // Demo quick-select: fills form state then auto-submits
  async function handleDemoLogin(demoEmail) {
    setGlobalError('')
    setFieldErrors({})
    setEmail(demoEmail)
    setPassword('demo')
    setLoading(true)
    await new Promise(r => setTimeout(r, 800))
    const result = login(demoEmail, 'demo')
    setLoading(false)
    if (result.success) {
      navigate(from ?? ROLE_HOME[result.role] ?? '/dashboard', { replace: true })
    }
  }

  // ── Create-account validation ────────────────────────────
  function validateCreate() {
    const errs = {}
    if (!createForm.name.trim())                              errs.name            = 'Name is required.'
    if (!createForm.email.includes('@'))                      errs.email           = 'Enter a valid email address.'
    if (!createForm.org.trim())                               errs.org             = 'Organisation is required.'
    if (createForm.password.length === 0)                     errs.password        = 'Password is required.'
    if (createForm.confirmPassword !== createForm.password)   errs.confirmPassword = 'Passwords do not match.'
    setCreateErrors(errs)
    return Object.keys(errs).length === 0
  }

  async function handleCreate(e) {
    e.preventDefault()
    if (!validateCreate()) return
    setCreateLoading(true)
    await new Promise(r => setTimeout(r, 1000))
    setCreateLoading(false)
    setCreateSuccess(true)
  }

  function updateCreateField(field, value) {
    setCreateForm(f => ({ ...f, [field]: value }))
    if (createErrors[field]) setCreateErrors(prev => ({ ...prev, [field]: undefined }))
  }

  function switchTab(tab) {
    setActiveTab(tab)
    setGlobalError('')
    setFieldErrors({})
  }

  const currentStat = STATS[carouselIdx]
  const { Icon: StatIcon } = currentStat

  return (
    <motion.div
      initial={{ opacity: 0, x: 30 }}
      animate={{ opacity: 1, x: 0 }}
      transition={{ duration: 0.4, ease: 'easeOut' }}
      style={{ minHeight: '100vh', display: 'flex', background: 'var(--bg)' }}
    >
      {/* ════════════════════════════════════════════════════
          LEFT PANEL — 55% — Visual / Brand
      ════════════════════════════════════════════════════ */}
      <div
        style={{
          width: '55%', minHeight: '100vh',
          background: 'var(--navy)',
          display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
          padding: '52px 56px', position: 'relative', overflow: 'hidden',
        }}
        className="hidden lg:flex"
      >
        {/* Animated teal mesh gradient — slow 30 s orb loop using existing keyframes */}
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }}>
          <div className="orb-float-1" style={{
            position: 'absolute', top: '-15%', left: '-15%',
            width: '65%', height: '65%', borderRadius: '50%',
            background: 'radial-gradient(ellipse, rgba(10,126,110,0.38) 0%, transparent 68%)',
          }} />
          <div className="orb-float-2" style={{
            position: 'absolute', bottom: '-10%', right: '-10%',
            width: '60%', height: '60%', borderRadius: '50%',
            background: 'radial-gradient(ellipse, rgba(10,126,110,0.28) 0%, transparent 68%)',
          }} />
          <div className="orb-float-3" style={{
            position: 'absolute', top: '38%', left: '38%',
            width: '42%', height: '42%', borderRadius: '50%',
            background: 'radial-gradient(ellipse, rgba(15,185,159,0.16) 0%, transparent 68%)',
          }} />
          {/* Subtle dot grid */}
          <div style={{
            position: 'absolute', inset: 0,
            backgroundImage: 'radial-gradient(rgba(10,126,110,0.18) 1px, transparent 1px)',
            backgroundSize: '32px 32px',
            opacity: 0.5,
          }} />
        </div>

        {/* Logo + tagline */}
        <div style={{ position: 'relative', zIndex: 1 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
            <div style={{
              width: 38, height: 38, borderRadius: 9,
              background: 'var(--teal)', display: 'flex', alignItems: 'center', justifyContent: 'center',
              boxShadow: '0 0 20px rgba(10,126,110,0.5)',
            }}>
              {/* Stacked layers icon — represents the three planes of CIRCULENS */}
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L2 7l10 5 10-5-10-5z" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 17l10 5 10-5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
                <path d="M2 12l10 5 10-5" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>
            </div>
            <span style={{
              fontFamily: 'var(--font-mono)', fontSize: 15, fontWeight: 600,
              color: 'var(--text-primary)', letterSpacing: '0.12em',
            }}>
              CIRCULENS
            </span>
          </div>
          <p style={{
            fontFamily: 'var(--font-serif)', fontSize: 13, fontStyle: 'italic',
            color: 'var(--teal-light)', margin: 0,
          }}>
            Every kilogram provable.
          </p>
        </div>

        {/* Stat carousel — centrepiece of the left panel */}
        <div style={{ position: 'relative', zIndex: 1, flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
          <AnimatePresence mode="wait">
            <motion.div
              key={carouselIdx}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.6 }}
              style={{ textAlign: 'center', width: '100%' }}
            >
              {/* Icon circle */}
              <div style={{
                width: 72, height: 72, borderRadius: '50%',
                background: `${currentStat.color}18`,
                border: `1px solid ${currentStat.color}40`,
                display: 'flex', alignItems: 'center', justifyContent: 'center',
                margin: '0 auto 28px',
              }}>
                <StatIcon size={30} color={currentStat.color} />
              </div>

              {/* Large Fraunces number */}
              <div style={{
                fontFamily: 'var(--font-serif)', fontSize: 58, fontWeight: 900,
                color: 'var(--text-primary)', lineHeight: 1, marginBottom: 16,
                textShadow: `0 0 48px ${currentStat.color}50`,
              }}>
                {currentStat.number}
              </div>

              {/* DM Sans label */}
              <div style={{
                fontFamily: 'var(--font-sans)', fontSize: 16,
                color: 'var(--text-secondary)', maxWidth: 260, margin: '0 auto',
                lineHeight: 1.5,
              }}>
                {currentStat.label}
              </div>
            </motion.div>
          </AnimatePresence>

          {/* Carousel dot navigation */}
          <div style={{ display: 'flex', gap: 8, marginTop: 40 }}>
            {STATS.map((_, i) => (
              <button
                key={i}
                onClick={() => setCarouselIdx(i)}
                aria-label={`Go to slide ${i + 1}`}
                style={{
                  width: i === carouselIdx ? 22 : 6, height: 6,
                  borderRadius: 3, border: 'none', padding: 0,
                  background: i === carouselIdx ? 'var(--teal-light)' : 'rgba(255,255,255,0.2)',
                  cursor: 'pointer', transition: 'all 0.3s ease',
                }}
              />
            ))}
          </div>
        </div>

        {/* Role pills — bottom of the left panel */}
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          {ROLE_PILLS.map(pill => (
            <div key={pill.label} style={{
              padding: '6px 16px', borderRadius: 20,
              border: `1px solid ${pill.color}40`,
              background: `${pill.color}12`,
              fontFamily: 'var(--font-mono)', fontSize: 11,
              color: pill.color, letterSpacing: '0.05em',
            }}>
              {pill.label}
            </div>
          ))}
        </div>
      </div>

      {/* ════════════════════════════════════════════════════
          RIGHT PANEL — 45% (full width on mobile)
      ════════════════════════════════════════════════════ */}
      <div style={{
        flex: 1, display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center',
        padding: '48px 32px', background: 'var(--bg)', overflowY: 'auto',
        position: 'relative',
      }}>
        {/* Back to landing (mobile only) */}
        <a
          href="/"
          style={{
            position: 'absolute', top: 24, left: 24,
            fontFamily: 'var(--font-mono)', fontSize: 12,
            color: 'var(--text-muted)', textDecoration: 'none',
          }}
          className="lg:hidden"
        >
          ← CIRCULENS
        </a>

        <div style={{ width: '100%', maxWidth: 380 }}>

          {/* ── Tabs ──────────────────────────────────────── */}
          <div style={{
            display: 'flex', marginBottom: 32,
            borderBottom: '1px solid var(--border-dim)',
          }}>
            {[['signin', 'Sign In'], ['create', 'Create Account']].map(([id, label]) => (
              <button
                key={id}
                onClick={() => switchTab(id)}
                style={{
                  flex: 1, padding: '12px 0',
                  fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 500,
                  color: activeTab === id ? 'var(--text-primary)' : 'var(--text-secondary)',
                  opacity: activeTab === id ? 1 : 0.4,
                  background: 'none', border: 'none',
                  borderBottom: activeTab === id ? '2px solid var(--teal-light)' : '2px solid transparent',
                  cursor: 'pointer', transition: 'all 0.2s', marginBottom: -1,
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {/* ── Tab content ───────────────────────────────── */}
          <AnimatePresence mode="wait">

            {/* ── SIGN IN ──────────────────────────────────── */}
            {activeTab === 'signin' && (
              <motion.div
                key="signin"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <form onSubmit={handleSignIn} noValidate>

                  {/* Email field */}
                  <div style={{ marginBottom: 16 }}>
                    <label style={{
                      display: 'block', fontFamily: 'var(--font-mono)', fontSize: 11,
                      color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.08em',
                    }}>
                      EMAIL
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={e => { setEmail(e.target.value); if (fieldErrors.email) setFieldErrors(prev => ({ ...prev, email: undefined })) }}
                      placeholder="your@email.com"
                      style={inputStyle(!!fieldErrors.email)}
                      onFocus={e => (e.target.style.borderColor = 'var(--teal)')}
                      onBlur={e => (e.target.style.borderColor = fieldErrors.email ? 'var(--danger)' : 'var(--border)')}
                    />
                    {fieldErrors.email && <FieldError>{fieldErrors.email}</FieldError>}
                  </div>

                  {/* Password field */}
                  <div style={{ marginBottom: 8 }}>
                    <label style={{
                      display: 'block', fontFamily: 'var(--font-mono)', fontSize: 11,
                      color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.08em',
                    }}>
                      PASSWORD
                    </label>
                    <div style={{ position: 'relative' }}>
                      <input
                        type={showPassword ? 'text' : 'password'}
                        value={password}
                        onChange={e => { setPassword(e.target.value); if (fieldErrors.password) setFieldErrors(prev => ({ ...prev, password: undefined })) }}
                        placeholder="demo"
                        style={{ ...inputStyle(!!fieldErrors.password), paddingRight: 42 }}
                        onFocus={e => (e.target.style.borderColor = 'var(--teal)')}
                        onBlur={e => (e.target.style.borderColor = fieldErrors.password ? 'var(--danger)' : 'var(--border)')}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword(v => !v)}
                        style={{
                          position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)',
                          background: 'none', border: 'none', cursor: 'pointer',
                          color: 'var(--text-muted)', display: 'flex', padding: 0,
                        }}
                        aria-label={showPassword ? 'Hide password' : 'Show password'}
                      >
                        {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                      </button>
                    </div>
                    {fieldErrors.password && <FieldError>{fieldErrors.password}</FieldError>}
                  </div>

                  {/* Forgot password — decorative, does nothing */}
                  <div style={{ textAlign: 'right', marginBottom: 20 }}>
                    <button
                      type="button"
                      style={{
                        background: 'none', border: 'none', cursor: 'pointer',
                        fontFamily: 'var(--font-sans)', fontSize: 12,
                        color: 'var(--text-muted)',
                      }}
                    >
                      Forgot password?
                    </button>
                  </div>

                  {/* Global error — slides in from top */}
                  <AnimatePresence>
                    {globalError && (
                      <motion.div
                        initial={{ opacity: 0, y: -10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, height: 0 }}
                        style={{
                          display: 'flex', alignItems: 'center', gap: 8,
                          padding: '10px 12px', borderRadius: 8, marginBottom: 16,
                          background: 'var(--danger-dim)', color: 'var(--danger)',
                          fontFamily: 'var(--font-sans)', fontSize: 13,
                        }}
                      >
                        <AlertCircle size={13} />
                        {globalError}
                      </motion.div>
                    )}
                  </AnimatePresence>

                  {/* Primary sign-in button */}
                  <motion.button
                    type="submit"
                    whileTap={{ scale: 0.97 }}
                    disabled={loading}
                    style={{
                      width: '100%', padding: '12px', borderRadius: 10, border: 'none',
                      background: 'var(--teal)', color: '#fff',
                      fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 600,
                      cursor: loading ? 'not-allowed' : 'pointer',
                      display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                      opacity: loading ? 0.7 : 1, transition: 'opacity 0.2s',
                    }}
                  >
                    {loading ? (
                      <>
                        <motion.span
                          animate={{ rotate: 360 }}
                          transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                          style={{ display: 'inline-flex' }}
                        >
                          <Loader2 size={16} />
                        </motion.span>
                        Signing in…
                      </>
                    ) : (
                      <>Sign In <ArrowRight size={14} /></>
                    )}
                  </motion.button>
                </form>

                {/* Divider */}
                <div style={{
                  display: 'flex', alignItems: 'center', gap: 12,
                  margin: '24px 0 20px',
                }}>
                  <div style={{ flex: 1, height: 1, background: 'var(--border-dim)' }} />
                  <span style={{
                    fontFamily: 'var(--font-mono)', fontSize: 11,
                    color: 'var(--text-muted)', whiteSpace: 'nowrap',
                  }}>
                    or continue with demo accounts
                  </span>
                  <div style={{ flex: 1, height: 1, background: 'var(--border-dim)' }} />
                </div>

                {/* Demo account quick-select buttons */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {DEMO_ACCOUNTS.map(({ role, email: demoEmail, Icon, color }) => (
                    <motion.button
                      key={demoEmail}
                      type="button"
                      whileTap={{ scale: 0.97 }}
                      onClick={() => handleDemoLogin(demoEmail)}
                      disabled={loading}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12,
                        padding: '12px 16px', borderRadius: 10,
                        border: '1px solid var(--border)', background: 'var(--card)',
                        cursor: loading ? 'not-allowed' : 'pointer',
                        textAlign: 'left', transition: 'border-color 0.2s',
                        opacity: loading ? 0.5 : 1,
                      }}
                      onMouseEnter={e => { if (!loading) e.currentTarget.style.borderColor = `${color}60` }}
                      onMouseLeave={e => (e.currentTarget.style.borderColor = 'var(--border)')}
                    >
                      {/* Role icon badge */}
                      <div style={{
                        width: 38, height: 38, borderRadius: 9, flexShrink: 0,
                        background: `${color}15`, border: `1px solid ${color}30`,
                        display: 'flex', alignItems: 'center', justifyContent: 'center',
                      }}>
                        <Icon size={17} color={color} />
                      </div>

                      {/* Label + email */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{
                          fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 500,
                          color: 'var(--text-primary)', marginBottom: 2,
                        }}>
                          {role} Demo
                        </div>
                        <div style={{
                          fontFamily: 'var(--font-mono)', fontSize: 11,
                          color: 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap',
                        }}>
                          {demoEmail}
                        </div>
                      </div>

                      <ChevronRight size={14} color="var(--text-muted)" />
                    </motion.button>
                  ))}
                </div>
              </motion.div>
            )}

            {/* ── CREATE ACCOUNT ───────────────────────────── */}
            {activeTab === 'create' && (
              <motion.div
                key="create"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <AnimatePresence mode="wait">
                  {createSuccess ? (
                    /* Success state — checkmark springs in */
                    <motion.div
                      key="success"
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      style={{ textAlign: 'center', padding: '56px 24px' }}
                    >
                      <motion.div
                        initial={{ scale: 0 }}
                        animate={{ scale: 1 }}
                        transition={{ type: 'spring', stiffness: 220, damping: 16, delay: 0.1 }}
                        style={{ display: 'inline-flex', marginBottom: 20 }}
                      >
                        <CheckCircle size={52} color="var(--success)" />
                      </motion.div>
                      <div style={{
                        fontFamily: 'var(--font-serif)', fontSize: 22, fontWeight: 700,
                        color: 'var(--text-primary)', marginBottom: 10,
                      }}>
                        Request received
                      </div>
                      <div style={{
                        fontFamily: 'var(--font-sans)', fontSize: 14,
                        color: 'var(--text-secondary)', lineHeight: 1.6,
                      }}>
                        We'll be in touch shortly.
                      </div>
                    </motion.div>
                  ) : (
                    /* Create account form */
                    <motion.form
                      key="form"
                      onSubmit={handleCreate}
                      noValidate
                      style={{ display: 'flex', flexDirection: 'column', gap: 14 }}
                    >
                      <CreateField
                        label="FULL NAME" type="text"
                        value={createForm.name} onChange={v => updateCreateField('name', v)}
                        placeholder="Your name" error={createErrors.name}
                      />
                      <CreateField
                        label="EMAIL" type="email"
                        value={createForm.email} onChange={v => updateCreateField('email', v)}
                        placeholder="your@email.com" error={createErrors.email}
                      />
                      <CreateField
                        label="ORGANISATION" type="text"
                        value={createForm.org} onChange={v => updateCreateField('org', v)}
                        placeholder="Company or facility name" error={createErrors.org}
                      />

                      {/* Role dropdown */}
                      <div>
                        <label style={{
                          display: 'block', fontFamily: 'var(--font-mono)', fontSize: 11,
                          color: 'var(--text-muted)', marginBottom: 6, letterSpacing: '0.08em',
                        }}>
                          ROLE
                        </label>
                        <select
                          value={createForm.role}
                          onChange={e => updateCreateField('role', e.target.value)}
                          style={{ ...inputStyle(false), cursor: 'pointer' }}
                        >
                          {ROLE_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                        </select>
                      </div>

                      <CreateField
                        label="PASSWORD" type="password"
                        value={createForm.password} onChange={v => updateCreateField('password', v)}
                        placeholder="Choose a password" error={createErrors.password}
                      />
                      <CreateField
                        label="CONFIRM PASSWORD" type="password"
                        value={createForm.confirmPassword} onChange={v => updateCreateField('confirmPassword', v)}
                        placeholder="Repeat password" error={createErrors.confirmPassword}
                      />

                      <motion.button
                        type="submit"
                        whileTap={{ scale: 0.97 }}
                        disabled={createLoading}
                        style={{
                          marginTop: 8, width: '100%', padding: '12px',
                          borderRadius: 10, border: 'none',
                          background: 'var(--teal)', color: '#fff',
                          fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 600,
                          cursor: createLoading ? 'not-allowed' : 'pointer',
                          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
                          opacity: createLoading ? 0.7 : 1,
                        }}
                      >
                        {createLoading ? (
                          <>
                            <motion.span
                              animate={{ rotate: 360 }}
                              transition={{ repeat: Infinity, duration: 0.8, ease: 'linear' }}
                              style={{ display: 'inline-flex' }}
                            >
                              <Loader2 size={16} />
                            </motion.span>
                            Submitting…
                          </>
                        ) : 'Request Access'}
                      </motion.button>
                    </motion.form>
                  )}
                </AnimatePresence>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  )
}
