import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { Menu, X, Sun, Moon } from 'lucide-react'
import { useTheme } from '../../context/ThemeContext.jsx'

const navLinks = [
  { label: 'How It Works', href: '#how-it-works' },
  { label: 'The System',   href: '#the-system' },
  { label: 'Impact',       href: '#impact' },
  { label: 'For Brands',   href: '#for-brands' },
]

export default function LandingNav() {
  const navigate = useNavigate()
  const { isDark, toggleTheme } = useTheme()
  const [scrolled, setScrolled]   = useState(false)
  const [menuOpen, setMenuOpen]   = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 60)
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const scrollTo = (href) => {
    setMenuOpen(false)
    const id = href.replace('#', '')
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <>
      <nav
        className="fixed top-0 left-0 right-0 z-50 transition-all duration-300"
        style={{
          background: scrolled ? 'var(--glass)' : 'transparent',
          backdropFilter: scrolled ? 'blur(16px)' : 'none',
          borderBottom: scrolled ? '1px solid var(--glass-border)' : '1px solid transparent',
        }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          {/* Logo */}
          <button
            onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
            style={{ background: 'none', border: 'none', cursor: 'pointer' }}
            className="flex items-center gap-2.5"
          >
            <img
              src="/logo.svg"
              alt="Logo"
              style={{ width: 32, height: 32, objectFit: 'contain' }}
            />
            <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--teal-light)', fontSize: 18, fontWeight: 800, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              CIRCULENS
            </span>
          </button>

          {/* Desktop links */}
          <div className="hidden md:flex items-center gap-8">
            {navLinks.map((l) => (
              <button
                key={l.label}
                onClick={() => scrollTo(l.href)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)', fontSize: 14 }}
              >
                {l.label}
              </button>
            ))}
          </div>

          {/* CTA + theme */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={toggleTheme}
              className="p-2 rounded-xl"
              style={{ color: 'var(--text-secondary)', background: 'none', border: 'none', cursor: 'pointer' }}
              title={isDark ? 'Light mode' : 'Dark mode'}
            >
              {isDark ? <Sun size={17} /> : <Moon size={17} />}
            </button>
            <button
              onClick={() => navigate('/login')}
              className="px-4 py-2 rounded-xl text-sm transition-all"
              style={{ background: 'transparent', border: '1px solid var(--border)', color: 'var(--text-secondary)', cursor: 'pointer' }}
            >
              Sign In
            </button>
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => navigate('/login')}
              className="px-4 py-2 rounded-xl text-sm font-medium"
              style={{ background: 'var(--teal)', color: '#fff', border: 'none', cursor: 'pointer', boxShadow: 'var(--shadow-sm)' }}
            >
              Get Access
            </motion.button>
          </div>

          {/* Mobile menu */}
          <div className="flex md:hidden items-center gap-2">
            <button
              onClick={toggleTheme}
              className="p-2"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
            >
              {isDark ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button
              className="p-2"
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {menuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>
      </nav>

      {/* Mobile drawer */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="fixed top-16 left-0 right-0 z-40 md:hidden py-4 glass-panel"
          >
            {navLinks.map((l) => (
              <button
                key={l.label}
                onClick={() => scrollTo(l.href)}
                className="block w-full text-left px-6 py-3 text-sm"
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-secondary)' }}
              >
                {l.label}
              </button>
            ))}
            <div className="px-6 pt-3 pb-2 flex flex-col gap-2">
              <button onClick={() => navigate('/login')} className="w-full py-2.5 rounded-xl text-sm" style={{ background: 'var(--card)', color: 'var(--text-primary)', border: '1px solid var(--border)', cursor: 'pointer' }}>
                Sign In
              </button>
              <button onClick={() => navigate('/login')} className="w-full py-2.5 rounded-xl text-sm font-medium" style={{ background: 'var(--teal)', color: '#fff', border: 'none', cursor: 'pointer' }}>
                Get Access
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  )
}
