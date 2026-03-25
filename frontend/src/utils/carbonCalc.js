import { emissionFactors } from '../data/carbon.js'

/**
 * Calculate CO2 saved by recycling `weight` kg of `material`
 * vs producing virgin material
 */
export const calcCarbonSaved = (weightKg, material) => {
  const factor = emissionFactors[material] ?? emissionFactors.MIXED
  return weightKg * factor
}

/**
 * Convert kg of CO2 to tree-equivalent (trees × 1 year)
 * 1 tonne CO2 = 50 trees for 1 year
 */
export const carbonToTrees = (kgCO2) => Math.round((kgCO2 / 1000) * 50)

/**
 * Convert kg CO2 to km not driven in a petrol car
 * 1 tonne CO2 = 4,500 km
 */
export const carbonToKm = (kgCO2) => Math.round((kgCO2 / 1000) * 4500)

/**
 * Convert kg CO2 to smartphones charged for a year
 * 1 tonne CO2 = 500 smartphones
 */
export const carbonToPhones = (kgCO2) => Math.round((kgCO2 / 1000) * 500)

/** All three equivalents at once */
export const allEquivalents = (kgCO2) => ({
  trees:  carbonToTrees(kgCO2),
  km:     carbonToKm(kgCO2),
  phones: carbonToPhones(kgCO2),
})
