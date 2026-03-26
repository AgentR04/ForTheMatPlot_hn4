import { useState } from 'react'
import { Link } from 'react-router-dom'

export default function Contact() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')
  const [status, setStatus] = useState('idle') // idle | sent

  const canSubmit = name.trim().length > 1 && email.includes('@') && message.trim().length > 5

  const handleSubmit = (e) => {
    e.preventDefault()
    if (!canSubmit) return

    // Demo app: we don't have a backend to deliver messages.
    // We still provide a usable UI so footer links don't bounce to /login.
    setStatus('sent')
  }

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', color: 'var(--text-primary)' }}>
      <div className="max-w-3xl mx-auto px-6 py-16">
        <div style={{ marginBottom: 10 }}>
          <Link
            to="/"
            style={{ color: 'var(--teal-light)', textDecoration: 'none', fontSize: 13, fontFamily: 'var(--font-mono)' }}
          >
            ← Back to Home
          </Link>
        </div>

        <h1
          style={{
            fontFamily: 'var(--font-serif)',
            fontSize: 28,
            fontWeight: 900,
            color: 'var(--text-primary)',
            margin: '0 0 10px',
            letterSpacing: '-0.8px',
          }}
        >
          Contact
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, fontFamily: 'var(--font-mono)', margin: '0 0 22px' }}>
          Last updated: 2026
        </p>

        <div
          style={{
            background: 'var(--card)',
            border: '1px solid var(--border)',
            borderRadius: 16,
            padding: 18,
            boxShadow: 'var(--shadow-md)',
          }}
        >
          {status === 'sent' ? (
            <div>
              <div
                style={{
                  background: 'var(--teal-dim)',
                  border: '1px solid var(--teal)',
                  color: 'var(--teal-light)',
                  padding: 14,
                  borderRadius: 12,
                  fontFamily: 'var(--font-mono)',
                  fontSize: 12,
                  marginBottom: 14,
                }}
              >
                Message submitted (demo). We’ll get back to you.
              </div>
              <button
                type="button"
                onClick={() => {
                  setStatus('idle')
                  setName('')
                  setEmail('')
                  setMessage('')
                }}
                style={{
                  background: 'var(--teal-dim)',
                  border: '1px solid var(--teal)',
                  color: 'var(--teal-light)',
                  cursor: 'pointer',
                  borderRadius: 12,
                  padding: '10px 14px',
                  fontSize: 13,
                  fontFamily: 'var(--font-mono)',
                }}
              >
                Send another message
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <div style={{ display: 'grid', gap: 14 }}>
                <div>
                  <label style={{ display: 'block', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                    Name
                  </label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border)',
                      background: 'var(--surface)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                    Email
                  </label>
                  <input
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border)',
                      background: 'var(--surface)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontFamily: 'var(--font-mono)', fontSize: 11, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.08em', marginBottom: 8 }}>
                    Message
                  </label>
                  <textarea
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    placeholder="How can we help?"
                    rows={5}
                    style={{
                      width: '100%',
                      padding: '12px 14px',
                      borderRadius: 12,
                      border: '1px solid var(--border)',
                      background: 'var(--surface)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                      resize: 'vertical',
                    }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={!canSubmit}
                  style={{
                    background: canSubmit ? 'var(--teal)' : 'var(--teal-dim)',
                    border: `1px solid ${canSubmit ? 'var(--teal)' : 'var(--border)'}`,
                    color: canSubmit ? '#fff' : 'var(--text-muted)',
                    cursor: canSubmit ? 'pointer' : 'not-allowed',
                    borderRadius: 12,
                    padding: '12px 16px',
                    fontSize: 13,
                    fontFamily: 'var(--font-mono)',
                    fontWeight: 700,
                    letterSpacing: '0.02em',
                  }}
                >
                  Submit message →
                </button>

                <p style={{ color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.6, margin: 0 }}>
                  This is a front-end demo form (no backend). It exists so the footer “Contact” link is usable without login.
                </p>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}

