import { useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import Spline from '@splinetool/react-spline'
import { useAuth } from '../context/AuthContext.jsx'
import { HardHat, BarChart2, ShieldCheck, ChevronRight, Users } from 'lucide-react'

/* ─── Google Fonts: Inter (scoped to right panel only) ─── */
const INTER_LINK = 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&display=swap'

const ROLE_HOME = { manager: '/dashboard', worker: '/tasks', brand: '/verify', partner: '/community' }

const DEMO_ACCOUNTS = [
  { role: 'Field Worker',      email: 'worker@circulens.app',  Icon: HardHat,    hint: 'worker tasks & scanning' },
  { role: 'Plant Manager',     email: 'manager@circulens.app', Icon: BarChart2,   hint: 'dashboard & batches' },
  { role: 'Brand / Regulator', email: 'brand@circulens.app',   Icon: ShieldCheck, hint: 'passport verification' },
  { role: 'Verified User/Partner', email: 'partner@circulens.app', Icon: Users, hint: 'community & awareness' },
]

/* ─── Leaf SVG icon ─── */
function LeafIcon() {
  return (
    <svg width="28" height="28" viewBox="0 0 28 28" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M14 3C14 3 5 7 5 15C5 20.523 9.477 25 15 25C15 25 15 18 22 12C22 12 18 22 15 25C20.523 25 25 20.523 25 15C25 8 19 3 14 3Z"
        fill="#2D6A4F"
      />
      <path
        d="M14 3C14 3 15 14 9 20"
        stroke="#52B788"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
    </svg>
  )
}

/* ─── Animated spinner for Spline loading ─── */
function SplineLoader({ visible }) {
  return (
    <div
      style={{
        position: 'absolute',
        inset: 0,
        background: '#0F1A12',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 10,
        opacity: visible ? 1 : 0,
        transition: 'opacity 0.6s ease',
        pointerEvents: visible ? 'auto' : 'none',
      }}
    >
      <svg width="32" height="32" viewBox="0 0 32 32" fill="none">
        <circle
          cx="16"
          cy="16"
          r="13"
          stroke="#2D6A4F"
          strokeWidth="2"
          strokeDasharray="60 22"
          strokeLinecap="round"
        >
          <animateTransform
            attributeName="transform"
            type="rotate"
            from="0 16 16"
            to="360 16 16"
            dur="1.1s"
            repeatCount="indefinite"
          />
        </circle>
      </svg>
    </div>
  )
}

/* ─── Dot pulse loading indicator for submit button ─── */
function LoadingDots() {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      {[0, 1, 2].map(i => (
        <span
          key={i}
          style={{
            width: 6,
            height: 6,
            borderRadius: '50%',
            background: '#fff',
            display: 'inline-block',
            animation: 'circulensDotPulse 0.9s ease-in-out infinite',
            animationDelay: `${i * 0.15}s`,
          }}
        />
      ))}
    </span>
  )
}

export default function Login() {
  const { login } = useAuth()
  const navigate   = useNavigate()

  const [email, setEmail]             = useState('')
  const [password, setPassword]       = useState('')
  const [loading, setLoading]         = useState(false)
  const [error, setError]             = useState('')
  const [splineLoaded, setSplineLoaded] = useState(false)
  const splineFallbackRef             = useRef(null)

  /* Spline onLoad — clear the loader, with a 2.5 s setTimeout as fallback */
  const handleSplineLoad = useCallback(() => {
    setSplineLoaded(true)
    if (splineFallbackRef.current) {
      clearTimeout(splineFallbackRef.current)
    }
  }, [])

  /* Start the fallback timer once the Spline component mounts */
  const handleSplineRef = useCallback((node) => {
    if (node && !splineFallbackRef.current) {
      splineFallbackRef.current = setTimeout(() => setSplineLoaded(true), 2500)
    }
  }, [])

  async function handleSignIn(e) {
    e.preventDefault()
    setError('')

    if (!email.includes('@')) { setError('Enter a valid email address.'); return }
    if (!password)            { setError('Password is required.'); return }

    setLoading(true)
    await new Promise(r => setTimeout(r, 900))
    const result = login(email, password)
    setLoading(false)

    if (result.success) {
      navigate(ROLE_HOME[result.role] ?? '/dashboard', { replace: true })
    } else {
      setError(result.error ?? 'Invalid credentials. Try a demo account below.')
    }
  }

  async function handleDemoLogin(demoEmail) {
    setError('')
    setEmail(demoEmail)
    setPassword('demo')
    setLoading(true)
    await new Promise(r => setTimeout(r, 800))
    const result = login(demoEmail, 'demo')
    setLoading(false)
    if (result.success) {
      navigate(ROLE_HOME[result.role] ?? '/dashboard', { replace: true })
    }
  }

  return (
    <>
      {/* ── Google Fonts: Inter (right panel only) ── */}
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link href={INTER_LINK} rel="stylesheet" />

      {/* ── Global keyframes for dot pulse ── */}
      <style>{`
        @keyframes circulensDotPulse {
          0%, 100% { transform: scale(0.6); opacity: 0.5; }
          50%       { transform: scale(1);   opacity: 1;   }
        }
        @keyframes circulensErrorFade {
          from { opacity: 0; transform: translateY(-4px); }
          to   { opacity: 1; transform: translateY(0);    }
        }
      `}</style>

      <div
        className="login-page-wrapper"
        style={{
          display: 'flex',
          width: '100vw',
          height: '100vh',
          overflow: 'hidden',
          flexDirection: 'row',
        }}
      >

        {/* ════════════════════════════════════════
            LEFT PANEL — Spline 3D scene
        ════════════════════════════════════════ */}
        <div
          style={{
            position: 'relative',
            width: '65%',
            height: '100vh',
            overflow: 'hidden',
            flexShrink: 0,
            borderRight: '1px solid rgba(82,183,136,0.15)',
            /* Mobile: full-width 40vh banner */
          }}
          className="login-left-panel"
        >
          {/* Spline scene — full bleed, pointer-events none */}
          <div
            ref={handleSplineRef}
            style={{
              position: 'absolute',
              inset: 0,
              width: '100%',
              height: '100%',
              pointerEvents: 'none',
              /* Recessive, earthy feel without editing the scene file */
              filter: 'brightness(0.72) saturate(0.82)',
            }}
          >
            <Spline
              scene="https://prod.spline.design/UzrsMZmXakRWaoH2/scene.splinecode"
              onLoad={handleSplineLoad}
              style={{ width: '100%', height: '100%' }}
            />
          </div>

          {/* Spline loading ring — fades out once scene is loaded */}
          <SplineLoader visible={!splineLoaded} />

          {/* Bottom gradient + wordmark overlay */}
          <div style={{
            position: 'absolute',
            inset: 0,
            background: 'linear-gradient(to top, rgba(0,0,0,0.52) 0%, rgba(0,0,0,0.18) 30%, transparent 60%)',
            pointerEvents: 'none',
            zIndex: 5,
          }} />

          <div style={{
            position: 'absolute',
            bottom: 32,
            left: 32,
            zIndex: 6,
            pointerEvents: 'none',
          }}>
            <div style={{
              fontFamily: '"Inter", system-ui, sans-serif',
              fontWeight: 600,
              fontSize: 14,
              letterSpacing: '0.18em',
              color: '#ffffff',
              textTransform: 'uppercase',
              lineHeight: 1,
              marginBottom: 6,
            }}>
              CIRCULENS
            </div>
            <div style={{
              fontFamily: '"Inter", system-ui, sans-serif',
              fontSize: 13,
              color: 'rgba(255,255,255,0.70)',
              letterSpacing: '0.02em',
              lineHeight: 1.4,
            }}>
              Every kilogram. Traced forever.
            </div>
          </div>
        </div>

        {/* ════════════════════════════════════════
            RIGHT PANEL — Login form
        ════════════════════════════════════════ */}
        <div
          style={{
            width: '35%',
            height: '100vh',
            background: '#0F1A12',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            flexShrink: 0,
            overflowY: 'auto',
            fontFamily: '"Inter", system-ui, sans-serif',
          }}
          className="login-right-panel"
        >
          <div style={{ width: '100%', maxWidth: 360, padding: '0 32px' }}>

            {/* ── Brand header ── */}
            <div style={{ textAlign: 'center', marginBottom: 36 }}>
              <div style={{ display: 'inline-flex', marginBottom: 10 }}>
                <LeafIcon />
              </div>
              <div style={{
                fontSize: 20,
                fontWeight: 500,
                letterSpacing: '0.2em',
                color: '#ffffff',
                marginTop: 8,
                marginBottom: 4,
                textTransform: 'uppercase',
              }}>
                CIRCULENS
              </div>
              <div style={{
                fontSize: 13,
                color: '#6B8F71',
                marginTop: 4,
              }}>
                Sign in
              </div>
            </div>

            {/* ── Form ── */}
            <form onSubmit={handleSignIn} noValidate style={{ display: 'flex', flexDirection: 'column', gap: 18 }}>

              {/* Email */}
              <div>
                <label style={labelStyle}>EMAIL</label>
                <input
                  type="email"
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError('') }}
                  placeholder="your@email.com"
                  style={inputBaseStyle}
                  onFocus={e => applyFocus(e.target)}
                  onBlur={e => removeFocus(e.target)}
                  autoComplete="email"
                />
              </div>

              {/* Password */}
              <div>
                <label style={labelStyle}>PASSWORD</label>
                <input
                  type="password"
                  value={password}
                  onChange={e => { setPassword(e.target.value); setError('') }}
                  placeholder="••••••••"
                  style={inputBaseStyle}
                  onFocus={e => applyFocus(e.target)}
                  onBlur={e => removeFocus(e.target)}
                  autoComplete="current-password"
                />
              </div>

              {/* Submit button */}
              <button
                type="submit"
                disabled={loading}
                style={{
                  width: '100%',
                  height: 44,
                  borderRadius: 8,
                  border: 'none',
                  background: loading ? '#2D6A4F' : '#2D6A4F',
                  color: '#fff',
                  fontFamily: '"Inter", system-ui, sans-serif',
                  fontWeight: 500,
                  fontSize: 14,
                  cursor: loading ? 'default' : 'pointer',
                  transition: 'background 0.2s ease',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  marginTop: 4,
                  position: 'relative',
                  overflow: 'hidden',
                }}
                onMouseEnter={e => { if (!loading) e.currentTarget.style.background = '#40916C' }}
                onMouseLeave={e => { e.currentTarget.style.background = '#2D6A4F' }}
              >
                {loading ? (
                  <LoadingDots />
                ) : (
                  <span style={{ transition: 'opacity 0.15s' }}>Sign in</span>
                )}
              </button>

              {/* Error message */}
              {error && (
                <div style={{
                  fontSize: 13,
                  color: '#F28B82',
                  textAlign: 'center',
                  animation: 'circulensErrorFade 0.2s ease forwards',
                  lineHeight: 1.4,
                }}>
                  {error}
                </div>
              )}
            </form>

            {/* ── Divider ── */}
            <div style={{ display: 'flex', alignItems: 'center', gap: 12, margin: '28px 0 20px' }}>
              <div style={{ flex: 1, height: 1, background: '#2D4A30' }} />
              <span style={{ fontSize: 11, color: '#4A7A4F', letterSpacing: '0.06em', whiteSpace: 'nowrap' }}>
                or try a demo account
              </span>
              <div style={{ flex: 1, height: 1, background: '#2D4A30' }} />
            </div>

            {/* ── Demo accounts ── */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {DEMO_ACCOUNTS.map(({ role, email: demoEmail, Icon, hint }) => (
                <button
                  key={demoEmail}
                  type="button"
                  onClick={() => handleDemoLogin(demoEmail)}
                  disabled={loading}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 12,
                    padding: '11px 14px',
                    borderRadius: 8,
                    border: '1px solid #2D4A30',
                    background: '#1A2E1D',
                    cursor: loading ? 'not-allowed' : 'pointer',
                    textAlign: 'left',
                    opacity: loading ? 0.5 : 1,
                    transition: 'border-color 0.2s, background 0.2s',
                    width: '100%',
                    fontFamily: '"Inter", system-ui, sans-serif',
                  }}
                  onMouseEnter={e => {
                    if (!loading) {
                      e.currentTarget.style.borderColor = 'rgba(82,183,136,0.5)'
                      e.currentTarget.style.background = '#1F3822'
                    }
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.borderColor = '#2D4A30'
                    e.currentTarget.style.background = '#1A2E1D'
                  }}
                >
                  <div style={{
                    width: 32,
                    height: 32,
                    borderRadius: 7,
                    background: 'rgba(82,183,136,0.12)',
                    border: '1px solid #2D4A30',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}>
                    <Icon size={15} style={{ color: '#52B788' }} />
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 500, color: '#E8F5E9', lineHeight: 1.3 }}>
                      {role}
                    </div>
                    <div style={{ fontSize: 11, color: '#4A7A4F', marginTop: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                      {hint}
                    </div>
                  </div>

                  <ChevronRight size={13} style={{ color: '#4A7A4F', flexShrink: 0 }} />
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── Responsive + placeholder styles ── */}
      <style>{`
        /* Placeholder color for all inputs in the right panel */
        .login-right-panel input::placeholder {
          color: #4A7A4F;
          opacity: 1;
        }
        .login-right-panel input::-webkit-input-placeholder { color: #4A7A4F; }
        .login-right-panel input::-moz-placeholder           { color: #4A7A4F; opacity: 1; }

        /* Mobile: stack panels vertically */
        @media (max-width: 767px) {
          .login-page-wrapper {
            flex-direction: column !important;
            height: auto !important;
            min-height: 100vh !important;
            overflow-y: auto !important;
          }
          .login-left-panel {
            width: 100vw !important;
            height: 40vh !important;
            flex-shrink: 0;
          }
          .login-right-panel {
            width: 100vw !important;
            height: auto !important;
            min-height: 60vh !important;
            padding: 36px 0 !important;
            border-radius: 20px 20px 0 0;
            position: relative;
            z-index: 1;
          }
        }
      `}</style>
    </>
  )
}

/* ─── Shared input styles (defined outside component to avoid recreation) ─── */
const labelStyle = {
  display: 'block',
  fontFamily: '"Inter", system-ui, sans-serif',
  fontSize: 11,
  color: '#6B8F71',
  letterSpacing: '0.08em',
  textTransform: 'uppercase',
  marginBottom: 7,
}

const inputBaseStyle = {
  width: '100%',
  padding: '12px 16px',
  borderRadius: 8,
  background: '#1A2E1D',
  border: '1px solid #2D4A30',
  color: '#E8F5E9',
  fontFamily: '"Inter", system-ui, sans-serif',
  fontSize: 14,
  outline: 'none',
  boxSizing: 'border-box',
  transition: 'border-color 0.2s, box-shadow 0.2s',
  caretColor: '#52B788',
}

function applyFocus(el) {
  el.style.borderColor = '#52B788'
  el.style.boxShadow   = '0 0 0 2px rgba(82,183,136,0.25)'
}

function removeFocus(el) {
  el.style.borderColor = '#2D4A30'
  el.style.boxShadow   = 'none'
}
