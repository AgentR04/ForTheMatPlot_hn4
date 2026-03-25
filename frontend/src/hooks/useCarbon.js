import { useMemo } from 'react'
import { totalCarbonSavedKg, monthlyCarbon, carbonByMaterial, ytdCarbon } from '../data/carbon.js'
import { allEquivalents } from '../utils/carbonCalc.js'

/**
 * Returns aggregated carbon impact data ready for display.
 */
export function useCarbon() {
  return useMemo(() => {
    const equivalents = allEquivalents(totalCarbonSavedKg)

    const monthTrend = monthlyCarbon.map((m) => ({
      ...m,
      tonnes: (m.kg_saved / 1000).toFixed(2),
    }))

    return {
      totalKg: totalCarbonSavedKg,
      totalTonnes: (totalCarbonSavedKg / 1000).toFixed(2),
      equivalents,
      monthTrend,
      byMaterial: carbonByMaterial,
      ytd: ytdCarbon,
    }
  }, [])
}
