import { Link } from 'react-router-dom'

function Paragraph({ children }) {
  return <p style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.8, marginTop: 10 }}>{children}</p>
}

export default function TermsOfUse() {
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
          Terms of Use
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, fontFamily: 'var(--font-mono)', margin: '0 0 22px' }}>
          Last updated: 2026
        </p>

        <Paragraph>
          By using CIRCULENS, you agree to use the platform responsibly and for its intended purpose of providing
          traceability and verification functionality for EPR-related workflows.
        </Paragraph>
        <Paragraph>
          Access to role-based dashboards may require authentication. Public passport verification pages are
          designed to support transparency for stakeholders.
        </Paragraph>
        <Paragraph>
          You are responsible for ensuring that information you submit is accurate to the best of your knowledge.
          Any misuse, unauthorized access attempts, or interference with the service may result in access restriction.
        </Paragraph>
        <Paragraph>
          For questions about usage, please refer to the `Contact` page in the footer.
        </Paragraph>

        <div style={{ marginTop: 26, paddingTop: 16, borderTop: '1px solid var(--border-dim)' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.7 }}>
            Note: This is sample terms text for the demo app. Replace it with legally reviewed terms before
            production use.
          </p>
        </div>
      </div>
    </div>
  )
}

