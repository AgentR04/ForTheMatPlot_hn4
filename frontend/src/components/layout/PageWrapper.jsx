import { motion } from 'framer-motion'
import Sidebar from './Sidebar.jsx'

const pageVariants = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.4, 0, 0.2, 1] } },
  exit:    { opacity: 0, y: -8, transition: { duration: 0.2 } },
}

/**
 * Wraps all authenticated pages with the sidebar layout + page transition.
 */
export default function PageWrapper({ children, title, subtitle }) {
  return (
    <div className="flex min-h-screen" style={{ background: 'var(--bg)' }}>
      <Sidebar />
      <main className="flex-1 ml-56 min-h-screen">
        <motion.div
          variants={pageVariants}
          initial="initial"
          animate="animate"
          exit="exit"
          className="px-8 py-8 max-w-7xl"
        >
          {(title || subtitle) && (
            <div className="mb-8">
              {title && (
                <h1 style={{ fontFamily: 'var(--font-sans)', color: 'var(--text-primary)', fontSize: 24, fontWeight: 600, margin: 0, letterSpacing: '-0.3px' }}>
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
      </main>
    </div>
  )
}
