/** Format a weight value with unit */
export const fmtKg = (kg, decimals = 0) => {
  if (kg == null) return '—'
  if (kg >= 1000) return `${(kg / 1000).toFixed(1)} t`
  return `${Number(kg).toFixed(decimals)} kg`
}

/** Format a percentage */
export const fmtPct = (val, decimals = 1) => {
  if (val == null) return '—'
  return `${Number(val).toFixed(decimals)}%`
}

/** Truncate a batch/event ID for display */
export const truncateId = (id, chars = 12) => {
  if (!id) return '—'
  return id.length > chars ? id.slice(0, chars) + '…' : id
}

/** Format a timestamp as a readable date string */
export const fmtDate = (iso, opts = {}) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    ...opts,
  })
}

/** Format a timestamp as date + time */
export const fmtDateTime = (iso) => {
  if (!iso) return '—'
  const d = new Date(iso)
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  })
}

/** Relative time (e.g. "2 hours ago") */
export const fmtRelative = (iso) => {
  if (!iso) return '—'
  const diff = Date.now() - new Date(iso).getTime()
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins}m ago`
  const hrs = Math.floor(mins / 60)
  if (hrs < 24) return `${hrs}h ago`
  return `${Math.floor(hrs / 24)}d ago`
}

/** Format large numbers with commas */
export const fmtNumber = (n, decimals = 0) => {
  if (n == null) return '—'
  return Number(n).toLocaleString('en-IN', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })
}
