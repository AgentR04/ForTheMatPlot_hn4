import { Link } from 'react-router-dom'

function PolicySection({ title, children }) {
  return (
    <section style={{ marginTop: 22 }}>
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
      <div style={{ color: 'var(--text-secondary)', fontSize: 13, lineHeight: 1.8 }}>
        {children}
      </div>
    </section>
  )
}

export default function PrivacyPolicy() {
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
          Privacy Policy
        </h1>
        <p style={{ color: 'var(--text-muted)', fontSize: 13, fontFamily: 'var(--font-mono)', margin: '0 0 22px' }}>
          Last updated: 2026
        </p>

        <PolicySection title="Overview">
          This page explains how CIRCULENS handles personal information. If you’re accessing the platform as a
          demo user or via the public material passport flow, your actions may generate records used to provide
          and verify traceability features.
        </PolicySection>

        <PolicySection title="What we may collect">
          We may collect identifiers (for example, account email), operational metadata (for example, timestamps and
          device/session context), and traceability inputs necessary to compute and display chain-of-custody and
          impact information.
        </PolicySection>

        <PolicySection title="How we use information">
          Information is used to authenticate access to role-based sections, render dashboards, verify material
          passports, calculate carbon impact indicators, and maintain an audit trail for user-facing workflows.
        </PolicySection>

        <PolicySection title="Public passport verification">
          Material passport pages are intended to be publicly viewable. Where available, data shown on these pages
          is used to provide verification and transparency to auditors and stakeholders.
        </PolicySection>

        <PolicySection title="Contact & questions">
          If you have questions about this policy, use the `Contact` page link in the footer.
        </PolicySection>

        <div style={{ marginTop: 26, paddingTop: 16, borderTop: '1px solid var(--border-dim)' }}>
          <p style={{ color: 'var(--text-muted)', fontSize: 12, lineHeight: 1.7 }}>
            Note: This is sample policy text for the demo app. Replace it with your organization’s legally reviewed
            privacy policy before production use.
          </p>
        </div>
      </div>
    </div>
  )
}

