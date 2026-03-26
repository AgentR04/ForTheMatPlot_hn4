import { createContext, useContext, useState, useEffect } from 'react'

/**
 * Hardcoded accounts — role-based dummy auth.
 * No real backend; sessionStorage keeps state across page refreshes.
 */
const ACCOUNTS = {
  'worker@circulens.app':  { name: 'Arvind Singh',    role: 'worker',  worker_id: 'WRK-001', avatar: 'AS' },
  'manager@circulens.app': { name: 'Deepika Nair',    role: 'manager', avatar: 'DN' },
  'brand@circulens.app':   { name: 'Priya Analytics', role: 'brand',   avatar: 'PA' },
  'partner@circulens.app': { name: 'Rohan Gupta',    role: 'partner', avatar: 'RG' },
}
const DEMO_PASSWORD = 'demo'

const SESSION_KEY = 'circulens_auth'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const stored = sessionStorage.getItem(SESSION_KEY)
      return stored ? JSON.parse(stored) : null
    } catch {
      return null
    }
  })

  useEffect(() => {
    if (user) {
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(user))
    } else {
      sessionStorage.removeItem(SESSION_KEY)
    }
  }, [user])

  /**
   * Attempt login — returns { success: boolean, error?: string }
   */
  const login = (email, password) => {
    const account = ACCOUNTS[email.toLowerCase().trim()]
    if (!account) return { success: false, error: 'No account found for that email.' }
    if (password !== DEMO_PASSWORD) return { success: false, error: 'Incorrect password. (hint: demo)' }
    const userData = { email: email.toLowerCase().trim(), ...account }
    setUser(userData)
    return { success: true, role: account.role }
  }

  const logout = () => setUser(null)

  return (
    <AuthContext.Provider value={{ user, role: user?.role ?? null, login, logout }}>
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside <AuthProvider>')
  return ctx
}
