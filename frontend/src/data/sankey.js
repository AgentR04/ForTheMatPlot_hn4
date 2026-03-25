/**
 * Sankey diagram data — exact node/link values from Master Context
 * Represents material flow for the current month (~3,080 kg total intake)
 */
import { materialColors } from '../theme/materialTheme.js'

// Simplified color scheme for flow clarity
const COLORS = {
  vendor:  '#CBD5E1', // Slate 300 (Neutral background)
  process: '#6366F1', // Indigo (The operational active path)
  output:  '#10B981', // Emerald (The "win" / successful recovery)
  waste:   '#EF4444', // Red (The loss / rejections)
}

export const sankeyNodes = [
  { id: 0,  label: 'Rajan Traders',       color: COLORS.vendor, group: 'vendor' },
  { id: 1,  label: 'Mehta Scrap',          color: COLORS.vendor, group: 'vendor' },
  { id: 2,  label: 'Anand Recyclers',      color: COLORS.vendor, group: 'vendor' },
  { id: 3,  label: 'Priya Waste Co.',      color: COLORS.vendor, group: 'vendor' },
  { id: 4,  label: 'Collection Sorting',   color: COLORS.process, group: 'process' },
  { id: 5,  label: 'Segregation',          color: COLORS.process, group: 'process' },
  { id: 6,  label: 'PET Processing',       color: materialColors.PET, group: 'process' },
  { id: 7,  label: 'HDPE Processing',      color: materialColors.HDPE, group: 'process' },
  { id: 8,  label: 'Mixed Processing',     color: materialColors.MIXED, group: 'process' },
  { id: 9,  label: 'PET Flakes Output',    color: COLORS.output,  group: 'output' },
  { id: 10, label: 'HDPE Pellets Output',  color: COLORS.output,  group: 'output' },
  { id: 11, label: 'Rejected / Waste',     color: COLORS.waste,   group: 'waste' },
]

export const sankeyLinks = [
  // Vendor → Collection Sorting (Neutral Entry)
  { source: 0, target: 4, value: 1200, label: '1,200 kg', color: 'rgba(203, 213, 225, 0.4)' },
  { source: 1, target: 4, value: 850,  label: '850 kg',  color: 'rgba(203, 213, 225, 0.4)' },
  { source: 2, target: 4, value: 640,  label: '640 kg',  color: 'rgba(203, 213, 225, 0.4)' },
  { source: 3, target: 4, value: 390,  label: '390 kg',  color: 'rgba(203, 213, 225, 0.4)' },

  // Collection Sorting → Segregation / Waste
  { source: 4, target: 5,  value: 2900, label: '2,900 kg', color: 'rgba(99, 102, 241, 0.2)' },
  { source: 4, target: 11, value: 180,  label: '180 kg rejected', color: 'rgba(239, 68, 68, 0.3)' },

  // Segregation → Processing stages / Waste
  { source: 5, target: 6,  value: 1320, label: '1,320 kg PET', color: 'rgba(99, 102, 241, 0.2)' },
  { source: 5, target: 7,  value: 820,  label: '820 kg HDPE', color: 'rgba(99, 102, 241, 0.2)' },
  { source: 5, target: 8,  value: 540,  label: '540 kg Mixed', color: 'rgba(99, 102, 241, 0.2)' },
  { source: 5, target: 11, value: 220,  label: '220 kg rejected', color: 'rgba(239, 68, 68, 0.3)' },

  // PET Processing → Output / Waste
  { source: 6, target: 9,  value: 1135, label: '1,135 kg flakes', color: 'rgba(16, 185, 129, 0.3)' },
  { source: 6, target: 11, value: 185,  label: '185 kg waste', color: 'rgba(239, 68, 68, 0.3)' },

  // HDPE Processing → Output / Waste
  { source: 7, target: 10, value: 672, label: '672 kg pellets', color: 'rgba(16, 185, 129, 0.3)' },
  { source: 7, target: 11, value: 148, label: '148 kg waste', color: 'rgba(239, 68, 68, 0.3)' },

  // Mixed Processing → PET Flakes / Waste
  { source: 8, target: 9,  value: 280, label: '280 kg recovered PET', color: 'rgba(16, 185, 129, 0.3)' },
  { source: 8, target: 11, value: 260, label: '260 kg waste', color: 'rgba(239, 68, 68, 0.3)' },
]

/** Formatted for Plotly Sankey */
export const plotlySankeyData = {
  type: 'sankey',
  orientation: 'h',
  arrangement: 'perpendicular', // Strict flow for clarity
  node: {
    pad: 30,
    thickness: 15,
    line: { color: 'rgba(0,0,0,0.05)', width: 1 },
    label: sankeyNodes.map((n) => n.label),
    color: sankeyNodes.map((n) => n.color),
    hovertemplate: '%{label}<br>%{value} kg<extra></extra>',
  },
  link: {
    source: sankeyLinks.map((l) => l.source),
    target: sankeyLinks.map((l) => l.target),
    value:  sankeyLinks.map((l) => l.value),
    color:  sankeyLinks.map((l) => l.color),
    hovertemplate: '%{source.label} → %{target.label}<br>%{value} kg<extra></extra>',
  },
}

/** Summary stats derived from sankey */
export const sankeyStats = {
  totalIntake:  3080,
  totalOutput:  1135 + 672 + 280,   // 2087 kg useful output
  totalWaste:   180 + 220 + 185 + 148 + 260, // 993 kg waste
  overallYield: ((2087 / 3080) * 100).toFixed(1), // ~67.8%
}
