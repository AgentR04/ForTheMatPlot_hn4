import { useState } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { AlertCircle, Eye, EyeOff } from 'lucide-react'
import { useAuth } from '../context/AuthContext.jsx'
import Button from '../components/ui/Button.jsx'

const ROLE_HOME = { manager: '/dashboard', worker: '/tasks', brand: '/verify' }

const quickLogins = [
  { label: 'Plant Manager', email: 'manager@circulens.app', color: 'var(--teal-light)' },
  { label: 'Field Worker',  email: 'worker@circulens.app',  color: '#60A5FA' },
  { label: 'Brand / Reg.', email: 'brand@circulens.app',   color: 'var(--amber)' },
]

export default function Login() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = location.state?.from?.pathname

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    await new Promise((r) => setTimeout(r, 400))
    const result = login(email, password)
    setLoading(false)
    if (result.success) {
      navigate(from ?? ROLE_HOME[result.role] ?? '/dashboard', { replace: true })
    } else {
      setError(result.error)
    }
  }

  const handleQuickLogin = (quickEmail) => {
    setEmail(quickEmail)
    setPassword('demo')
    setError('')
  }

  return (
    <div
      className="min-h-screen flex items-center justify-center px-4"
      style={{ background: 'var(--bg)' }}
    >
      {/* Back to landing */}
      <a
        href="/"
        className="absolute top-6 left-8 text-sm"
        style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)', textDecoration: 'none' }}
      >
        ← CIRCULENS
      </a>

      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4 }}
        className="w-full max-w-sm"
      >
        {/* Header */}
        <div className="mb-8">
          <h1
            style={{ fontFamily: 'var(--font-serif)', fontSize: 30, fontWeight: 900, color: 'var(--text-primary)', letterSpacing: '-0.8px', margin: '0 0 8px' }}
          >
            Sign in
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: 14 }}>
            Use one of the demo accounts below.
          </p>
        </div>

        {/* Quick-fill buttons */}
        <div className="grid grid-cols-3 gap-2 mb-6">
          {quickLogins.map((q) => (
            <button
              key={q.email}
              type="button"
              onClick={() => handleQuickLogin(q.email)}
              className="py-2 px-2 rounded-lg text-xs text-center transition-all hover:opacity-80"
              style={{ background: 'var(--card)', border: '1px solid var(--border)', color: q.color, fontFamily: 'var(--font-mono)', cursor: 'pointer' }}
            >
              {q.label}
            </button>
          ))}
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              EMAIL
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@circulens.app"
              required
              className="w-full px-4 py-2.5 rounded-lg text-sm outline-none transition-all"
              style={{
                background: 'var(--card)',
                border: '1px solid var(--border)',
                color: 'var(--text-primary)',
                fontFamily: 'var(--font-mono)',
              }}
              onFocus={(e) => (e.target.style.borderColor = 'var(--teal)')}
              onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
            />
          </div>

          <div>
            <label className="block text-xs mb-1.5" style={{ color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
              PASSWORD
            </label>
            <div className="relative">
              <input
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="demo"
                required
                className="w-full px-4 py-2.5 pr-10 rounded-lg text-sm outline-none transition-all"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  color: 'var(--text-primary)',
                  fontFamily: 'var(--font-mono)',
                }}
                onFocus={(e) => (e.target.style.borderColor = 'var(--teal)')}
                onBlur={(e) => (e.target.style.borderColor = 'var(--border)')}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)', background: 'none', border: 'none', cursor: 'pointer' }}
              >
                {showPassword ? <EyeOff size={14} /> : <Eye size={14} />}
              </button>
            </div>
          </div>

          <AnimatePresence>
            {error && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                className="flex items-center gap-2 text-xs px-3 py-2 rounded-lg"
                style={{ background: 'var(--danger-dim)', color: 'var(--danger)' }}
              >
                <AlertCircle size={13} />
                {error}
              </motion.div>
            )}
          </AnimatePresence>

          <Button type="submit" className="w-full justify-center" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in →'}
          </Button>
        </form>

        <p className="mt-5 text-center text-xs" style={{ color: 'var(--text-muted)', fontFamily: 'var(--font-mono)' }}>
          All passwords: <span style={{ color: 'var(--teal-light)' }}>demo</span>
        </p>
      </motion.div>
    </div>
  )
}
