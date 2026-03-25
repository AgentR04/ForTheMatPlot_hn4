import { Link } from 'react-router-dom'

function PolicyItem({ title, body }) {
  return (
    <div style={{ marginTop: 18 }}>
      <h2
        style={{
          fontFamily: 'var(--font-serif)',
          fontSize: 16,
          fontWeight: 800,
          color: 'var(--text-primary)',
          margin: '0 0 8px',
          letterSpacing: '-0.2px',
        }}
      >
        {title}
      </h2>
      <div style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.8 }}>{body}</div>
    </div>
  )
}

export default function DataPolicy() {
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
          Data Policy
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, fontFamily: 'var(--font-mono)', margin: '0 0 22px' }}>
          Last updated: 2026
        </p>

        <PolicyItem
          title="Data retention"
          body="We retain data to support verification, auditability, and the time-bound operational needs of the application.
          Replace this text with your actual retention schedule and deletion policy."
        />

        <PolicyItem
          title="Data access controls"
          body="Role-based dashboards require authentication. Public passport pages expose verification data intended for
          auditors and stakeholders."
        />

        <PolicyItem
          title="Security"
          body="We use industry standard practices to protect information. Replace this with your actual security controls,
          incident response details, and any data residency commitments."
        />

        <div style={{ marginTop: 26, paddingTop: 16, borderTop: '1px solid var(--border-dim)' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.7 }}>
            Note: This is sample policy text for the demo app. Replace it with legally reviewed content before
            production use.
          </p>
        </div>
      </div>
    </div>
  )
}

