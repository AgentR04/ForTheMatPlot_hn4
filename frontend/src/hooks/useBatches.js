import { useMemo } from 'react'
import { batches } from '../data/batches.js'

/**
 * Returns filtered + sorted batch list.
 * @param {Object} filters
 * @param {string} [filters.status]        - Filter by status enum
 * @param {string} [filters.material_type] - Filter by material type
 * @param {string} [filters.vendor_id]     - Filter by vendor
 * @param {boolean} [filters.anomaly_only] - Show only flagged batches
 * @param {string} [filters.search]        - Search by batch_id substring
 */
export function useBatches(filters = {}) {
  const result = useMemo(() => {
    let list = [...batches]

    if (filters.status) {
      list = list.filter((b) => b.status === filters.status)
    }
    if (filters.material_type) {
      list = list.filter((b) => b.material_type === filters.material_type)
    }
    if (filters.vendor_id) {
      list = list.filter((b) => b.vendor_id === filters.vendor_id)
    }
    if (filters.anomaly_only) {
      list = list.filter((b) => b.anomaly_flag)
    }
    if (filters.search) {
      const q = filters.search.toLowerCase()
      list = list.filter((b) => b.batch_id.toLowerCase().includes(q))
    }

    // Most recently updated first
    list.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at))

    return list
  }, [filters.status, filters.material_type, filters.vendor_id, filters.anomaly_only, filters.search])

  return {
    batches: result,
    count: result.length,
    flaggedCount: result.filter((b) => b.anomaly_flag).length,
  }
}
