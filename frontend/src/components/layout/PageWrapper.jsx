import { motion } from 'framer-motion'

/**
 * Page content wrapper — used inside AppLayout's <Outlet>.
 *
 * Responsibilities:
 *   • Applies page-level enter / exit animations (opacity + vertical slide).
 *     Works in concert with AnimatePresence in AppLayout which is keyed on
 *     the current pathname — when the route changes the old motion.div plays
 *     its exit variant before the new one enters.
 *   • Provides consistent padding and max-width for all authenticated pages.
 *   • Optionally renders a title + subtitle header above page content.
 *
 * Note: the sidebar and topbar are NOT rendered here — AppLayout owns them.
 * PageWrapper is purely a content-layer concern.
 */

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: 0.25, ease: [0.4, 0, 0.2, 1] },
  },
  exit: {
    opacity: 0,
    y: -8,
    transition: { duration: 0.2 },
  },
}

export default function PageWrapper({ children, title, subtitle }) {
  return (
    <motion.div
      variants={pageVariants}
      initial="initial"
      animate="animate"
      exit="exit"
      className="px-5 py-6 md:px-8 md:py-8 max-w-7xl"
    >
      {(title || subtitle) && (
        <div className="mb-8">
          {title && (
            <h1
              style={{
                fontFamily: 'var(--font-sans)',
                color: 'var(--text-primary)',
                fontSize: 22,
                fontWeight: 600,
                margin: 0,
                letterSpacing: '-0.3px',
              }}
            >
              {title}
            </h1>
          )}
          {subtitle && (
            <p style={{ color: 'var(--text-secondary)', fontSize: 14, marginTop: 4 }}>
              {subtitle}
            </p>
          )}
        </div>
      )}

      {children}
    </motion.div>
  )
}
