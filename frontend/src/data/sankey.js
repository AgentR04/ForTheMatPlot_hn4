/**
 * Sankey diagram data — exact node/link values from Master Context
 * Represents material flow for the current month (~3,080 kg total intake)
 */
export const sankeyNodes = [
  { id: 0,  label: 'Rajan Traders',       color: '#3B82F6', group: 'vendor' },
  { id: 1,  label: 'Mehta Scrap',          color: '#8B5CF6', group: 'vendor' },
  { id: 2,  label: 'Anand Recyclers',      color: '#06B6D4', group: 'vendor' },
  { id: 3,  label: 'Priya Waste Co.',      color: '#F97316', group: 'vendor' },
  { id: 4,  label: 'Collection Sorting',   color: '#0A7E6E', group: 'process' },
  { id: 5,  label: 'Segregation',          color: '#0A7E6E', group: 'process' },
  { id: 6,  label: 'PET Processing',       color: '#3B82F6', group: 'process' },
  { id: 7,  label: 'HDPE Processing',      color: '#10B981', group: 'process' },
  { id: 8,  label: 'Mixed Processing',     color: '#8B5CF6', group: 'process' },
  { id: 9,  label: 'PET Flakes Output',    color: '#60A5FA', group: 'output' },
  { id: 10, label: 'HDPE Pellets Output',  color: '#34D399', group: 'output' },
  { id: 11, label: 'Rejected / Waste',     color: '#C0392B', group: 'waste' },
]

export const sankeyLinks = [
  // Vendor → Collection Sorting
  { source: 0, target: 4, value: 1200, label: '1,200 kg' },
  { source: 1, target: 4, value: 850,  label: '850 kg' },
  { source: 2, target: 4, value: 640,  label: '640 kg' },
  { source: 3, target: 4, value: 390,  label: '390 kg' },

  // Collection Sorting → Segregation / Waste
  { source: 4, target: 5,  value: 2900, label: '2,900 kg' },
  { source: 4, target: 11, value: 180,  label: '180 kg rejected' },

  // Segregation → Processing stages / Waste
  { source: 5, target: 6,  value: 1320, label: '1,320 kg PET' },
  { source: 5, target: 7,  value: 820,  label: '820 kg HDPE' },
  { source: 5, target: 8,  value: 540,  label: '540 kg Mixed' },
  { source: 5, target: 11, value: 220,  label: '220 kg rejected' },

  // PET Processing → Output / Waste
  { source: 6, target: 9,  value: 1135, label: '1,135 kg flakes' },
  { source: 6, target: 11, value: 185,  label: '185 kg waste' },

  // HDPE Processing → Output / Waste
  { source: 7, target: 10, value: 672, label: '672 kg pellets' },
  { source: 7, target: 11, value: 148, label: '148 kg waste' },

  // Mixed Processing → PET Flakes / Waste
  { source: 8, target: 9,  value: 280, label: '280 kg recovered PET' },
  { source: 8, target: 11, value: 260, label: '260 kg waste' },
]

/** Formatted for Plotly Sankey */
export const plotlySankeyData = {
  type: 'sankey',
  orientation: 'h',
  arrangement: 'snap',
  node: {
    pad: 20,
    thickness: 18,
    line: { color: 'rgba(10,126,110,0.3)', width: 0.5 },
    label: sankeyNodes.map((n) => n.label),
    color: sankeyNodes.map((n) => n.color),
    hovertemplate: '%{label}<br>%{value} kg<extra></extra>',
  },
  link: {
    source: sankeyLinks.map((l) => l.source),
    target: sankeyLinks.map((l) => l.target),
    value:  sankeyLinks.map((l) => l.value),
    color:  sankeyLinks.map((l) => 'rgba(10,126,110,0.18)'),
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
