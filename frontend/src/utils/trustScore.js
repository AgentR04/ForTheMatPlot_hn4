/**
 * Returns CSS color var for a trust score
 * ≥85 → success (green), ≥70 → amber, <70 → danger (red)
 */
export const trustColor = (score) => {
  if (score >= 85) return 'var(--success)'
  if (score >= 70) return 'var(--amber)'
  return 'var(--danger)'
}

/** Human-readable label for a trust score tier */
export const trustLabel = (score) => {
  if (score >= 85) return 'Verified'
  if (score >= 70) return 'Moderate'
  return 'At Risk'
}

/** Background dim color matching the tier */
export const trustBg = (score) => {
  if (score >= 85) return 'var(--success-dim)'
  if (score >= 70) return 'var(--amber-dim)'
  return 'var(--danger-dim)'
}
