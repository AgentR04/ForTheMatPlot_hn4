/**
 * Role-scoped in-app notifications (demo / hardcoded).
 *
 * Each role only receives items intended for that persona. Manager items surface
 * plant anomalies and compliance; worker items are pickups and routes only;
 * brand items are verification and EPR exports — never cross-posted.
 */
import { flaggedBatches } from './batches.js'

/** Visual tag shown on each row (uppercase pill). */
export const NOTIFICATION_TAG_META = {
  ANOMALY: { label: 'ANOMALY', bg: 'var(--danger-dim)', color: 'var(--danger)' },
  TASK:    { label: 'TASK',    bg: 'var(--teal-dim)',  color: 'var(--teal-light)' },
  ROUTE:   { label: 'ROUTE',   bg: 'var(--amber-dim)', color: 'var(--amber)' },
  EPR:     { label: 'EPR',     bg: 'var(--blue-dim)',  color: 'var(--blue)' },
  VERIFY:  { label: 'VERIFY',  bg: 'rgba(99, 102, 241, 0.12)', color: '#818CF8' },
}

/**
 * @param {'manager'|'worker'|'brand'|null} role
 * @returns {Array<{ id: string, tag: keyof NOTIFICATION_TAG_META, title: string, body: string, navigateTo: string }>}
 */
export function getNotificationsForRole(role) {
  if (role === 'manager') {
    const fromBatches = flaggedBatches.slice(0, 5).map((b) => ({
      id: `anomaly-${b.batch_id}`,
      tag: 'ANOMALY',
      title: b.batch_id,
      body: (b.anomaly_reason ?? 'REVIEW_REQUIRED').replace(/_/g, ' '),
      navigateTo: '/anomalies',
    }))
    return [
      ...fromBatches,
      {
        id: 'manager-epr-draft',
        tag: 'EPR',
        title: 'PWM monthly draft',
        body: 'Review tonnage before MoEFCC export window',
        navigateTo: '/epr',
      },
      {
        id: 'manager-carbon',
        tag: 'TASK',
        title: 'Carbon summary updated',
        body: 'March avoidance figures refreshed on Carbon tab',
        navigateTo: '/carbon',
      },
    ]
  }

  if (role === 'worker') {
    return [
      {
        id: 'worker-bin042',
        tag: 'TASK',
        title: 'BIN-042 · PET pickup',
        body: 'Andheri East — confirm weight on arrival',
        navigateTo: '/tasks',
      },
      {
        id: 'worker-bin091',
        tag: 'TASK',
        title: 'BIN-091 · MIXED',
        body: 'Goregaon — second stop on today’s route',
        navigateTo: '/tasks',
      },
      {
        id: 'worker-route',
        tag: 'ROUTE',
        title: 'Suggested run order',
        body: '042 → 017 → 091 minimizes backtrack',
        navigateTo: '/tasks',
      },
      {
        id: 'worker-scan',
        tag: 'TASK',
        title: 'Ad-hoc collection',
        body: 'Use Scan when pickup is not on the task list',
        navigateTo: '/scan/BIN-042',
      },
    ]
  }

  if (role === 'brand') {
    return [
      {
        id: 'brand-passport',
        tag: 'VERIFY',
        title: 'Passport sealed',
        body: 'BCH-2025-D01 — open Passports to browse all batch passports',
        navigateTo: '/passports',
      },
      {
        id: 'brand-epr',
        tag: 'EPR',
        title: 'EPR export pack',
        body: 'Verified tonnage PDF + batch QR bundle',
        navigateTo: '/epr',
      },
    ]
  }

  return []
}
