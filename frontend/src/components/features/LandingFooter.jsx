import { useNavigate } from 'react-router-dom'

const footerLinkGroups = {
  Explore: [
    { label: 'How It Works', href: '#how-it-works' },
    { label: 'The System',   href: '#the-system' },
    { label: 'Impact',       href: '#impact' },
    { label: 'For Brands',   href: '#for-brands' },
  ],
  Legal: [
    { label: 'Privacy Policy', href: '/privacy-policy' },
    { label: 'Terms of Use',    href: '/terms-of-use' },
    { label: 'Data Policy',     href: '/data-policy' },
    { label: 'Contact',         href: '/contact' },
  ],
}

export default function LandingFooter() {
  const navigate = useNavigate()

  const scrollToId = (id) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })
  }

  return (
    <footer
      style={{
        background: `
          radial-gradient(700px 320px at 12% -10%, rgba(20,212,168,0.14), transparent 68%),
          radial-gradient(620px 320px at 88% 110%, rgba(96,165,250,0.12), transparent 68%),
          var(--bg)
        `,
        position: 'relative',
      }}
    >
      {/* Teal gradient top line */}
      <div style={{ height: 1, background: 'linear-gradient(to right, transparent 0%, var(--teal) 30%, var(--teal-light) 50%, var(--teal) 70%, transparent 100%)' }} />

      <div className="max-w-6xl mx-auto px-6 py-16">
        <div className="grid grid-cols-2 md:grid-cols-3 gap-10 mb-12">
          {/* Brand column */}
          <div className="col-span-2 md:col-span-1">
            <div className="mb-4">
              <span style={{ fontFamily: 'var(--font-serif)', color: 'var(--teal-light)', fontSize: 20, fontWeight: 900, letterSpacing: '-0.5px' }}>
                CIRCULENS
              </span>
            </div>
            <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.65, marginBottom: 16, maxWidth: 200 }}>
              Traceability infrastructure for India's EPR recycling ecosystem.
            </p>
            <p style={{ color: 'var(--text-muted)', fontSize: 11, fontFamily: 'var(--font-mono)' }}>
              Built for India's EPR ecosystem
            </p>
          </div>

          {/* Link columns */}
          {Object.entries(footerLinkGroups).map(([category, links]) => (
            <div key={category}>
              <p
                style={{
                  color: 'var(--text-primary)',
                  fontSize: 12,
                  fontWeight: 600,
                  marginBottom: 14,
                  fontFamily: 'var(--font-mono)',
                  textTransform: 'uppercase',
                  letterSpacing: '0.08em',
                }}
              >
                {category}
              </p>
              <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                {links.map((link) => (
                  <li key={link.href} style={{ marginBottom: 10 }}>
                    <a
                      href={link.href}
                      onClick={(e) => {
                        // Landing page links should stay public: scroll within the same page.
                        if (link.href.startsWith('#')) {
                          e.preventDefault()
                          scrollToId(link.href.slice(1))
                        }
                      }}
                      style={{
                        color: 'var(--text-muted)',
                        fontSize: 13,
                        textDecoration: 'none',
                        display: 'inline-block',
                        cursor: 'pointer',
                      }}
                      onMouseEnter={(e) => {
                        e.currentTarget.style.color = 'var(--text-primary)'
                      }}
                      onMouseLeave={(e) => {
                        e.currentTarget.style.color = 'var(--text-muted)'
                      }}
                    >
                      {link.label}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        {/* Bottom bar */}
        <div
          className="flex flex-col md:flex-row items-center justify-between gap-4 pt-6"
          style={{ borderTop: '1px solid var(--border-dim)' }}
        >
          <p style={{ color: 'var(--text-muted)', fontSize: 12, fontFamily: 'var(--font-mono)' }}>
            © 2026 CIRCULENS · Every kilogram provable.
          </p>
          <div className="flex items-center gap-3">
            <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>PWM Rules 2022 Compliant</span>
            <div style={{ width: 1, height: 12, background: 'var(--border-dim)' }} />
            <span style={{ color: 'var(--text-muted)', fontSize: 11 }}>Made in India</span>
            <div style={{ width: 1, height: 12, background: 'var(--border-dim)' }} />
            <button
              onClick={() => navigate('/login')}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--teal-light)', fontSize: 12 }}
            >
              Sign in →
            </button>
          </div>
        </div>
      </div>
    </footer>
  )
}
