import type { S } from '../api/client'
import { MATERIALS } from './format'

export type Flow = { nodes: S['FlowNode'][]; links: S['FlowLink'][] }
export type Totals = { received: number; sold: number; stock: number; lost: number }
type Row = S['BatchRow']

const sum = (links: S['FlowLink'][], test: (l: S['FlowLink']) => boolean) => links.filter(test).reduce((t, l) => t + l.kg, 0)

export function totals(links: S['FlowLink'][]): Totals {
  return {
    received: sum(links, (l) => l.source.startsWith('v:')),
    sold: sum(links, (l) => l.target.startsWith('s:')),
    stock: sum(links, (l) => l.target === 'i:stock'),
    lost: sum(links, (l) => l.target.startsWith('x:')),
  }
}

/** Everything that touches one material as it arrived. */
export function materialPath(links: S['FlowLink'][], id: string) {
  return links.filter((l) => l.source === id || l.target === id)
}

/**
 * One vendor's path, rebuilt from their batches. The overview endpoint does not split outcomes by
 * vendor, but every kilogram a load brought in ends in exactly one leaf batch or is lost.
 */
export function vendorPath(vendorId: string, rows: Row[], since: number): S['FlowLink'][] {
  const roots = new Map(rows.filter((r) => !r.parent_id && new Date(r.created_at).getTime() >= since).map((r) => [r.id, r]))
  const links = new Map<string, number>()
  const add = (source: string, target: string, kg: number) => links.set(`${source}|${target}`, (links.get(`${source}|${target}`) ?? 0) + kg)
  const left = new Map<string, number>()
  for (const root of roots.values()) {
    add(`v:${vendorId}`, `m:${root.material}`, root.intake_kg)
    left.set(root.id, root.intake_kg)
  }
  for (const row of rows) {
    const root = roots.get(row.root_id)
    if (!root || row.status === 'SPLIT' || row.status === 'REJECTED') continue
    add(`m:${root.material}`, row.status === 'DISPATCHED' ? `s:${row.material}` : 'i:stock', row.current_kg)
    left.set(root.id, (left.get(root.id) ?? 0) - row.current_kg)
  }
  for (const root of roots.values()) {
    const lost = left.get(root.id) ?? 0
    if (lost > 0.05) add(`m:${root.material}`, 'x:lost', lost)
  }
  return [...links].map(([key, kg]) => { const [source, target] = key.split('|') as [string, string]; return { source, target, kg } })
}

export type Block = { id: string; label: string; kind: string; kg: number; x: number; y: number; h: number; column: number }
export type Ribbon = { key: string; source: string; target: string; kg: number; width: number; path: string; kind: 'in' | 'sold' | 'stock' | 'lost' }
export type Layout = { blocks: Block[]; ribbons: Ribbon[]; stubs: { material: string; x: number; y: number; h: number; kg: number }[]; height: number; bottom: number; chute: { x: number; width: number } | null; midX: number }

/**
 * Vendors on the left edge, materials in the middle, buyers on the right edge. Band thickness is
 * kilograms throughout. Only sold material reaches the right: stock stops short at its material
 * because it has not left, and loss turns down behind the rest and leaves through the floor.
 */
export function layoutFlow(flow: Flow, width: number, opts: { compact: boolean; body: number; tail: number; gap: number }): Layout {
  const { compact, body, tail, gap } = opts
  const order = (id: string) => MATERIALS.indexOf(id.slice(2) as (typeof MATERIALS)[number])
  const byOrder = (a: S['FlowNode'], b: S['FlowNode']) => order(a.id) - order(b.id)
  // Each vendor sits level with the average position of what they bring, which keeps crossings low.
  const centre = (id: string) => {
    const own = flow.links.filter((l) => l.source === id)
    return own.reduce((t, l) => t + order(l.target) * l.kg, 0) / Math.max(own.reduce((t, l) => t + l.kg, 0), 1)
  }
  const vendors = compact ? [] : flow.nodes.filter((n) => n.kind === 'vendor').sort((a, b) => centre(a.id) - centre(b.id))
  const materials = flow.nodes.filter((n) => n.kind === 'material').sort(byOrder)
  const ends = flow.nodes.filter((n) => n.kind === 'sold').sort(byOrder)
  const total = (nodes: S['FlowNode'][]) => nodes.reduce((t, n) => t + n.kg, 0)
  const k = Math.max(0, Math.min(...[vendors, materials, ends].filter((c) => c.length).map((c) => (body - gap * c.length) / Math.max(total(c), 1))))
  const midX = compact ? 0 : Math.round(width * 0.4)

  const blocks: Block[] = []
  const block = new Map<string, Block>()
  const stack = (nodes: S['FlowNode'][], column: number, x: number, floor?: (n: S['FlowNode']) => number | undefined) => {
    const spare = nodes.length > 1 && !floor ? Math.max(0, (body - total(nodes) * k - gap * nodes.length) / (nodes.length - 1)) : 0
    let y = 0
    for (const n of nodes) {
      y = Math.max(y + gap, floor?.(n) ?? 0)
      const b = { id: n.id, label: n.label, kind: n.kind, kg: n.kg, x, y, h: Math.max(n.kg * k, 2), column }
      blocks.push(b); block.set(n.id, b)
      y += b.h + (column === 0 ? spare : 0)
    }
  }
  stack(vendors, 0, 0)
  stack(materials, 1, midX)
  // Buyers' side starts level with the same material, so most sold bands run flat.
  stack(ends, 2, width, (n) => block.get(`m:${n.id.slice(2)}`)?.y)
  const bottom = Math.max(...blocks.map((b) => b.y + b.h), 0)
  const height = bottom + tail

  const used = new Map<string, number>()
  const take = (side: string, b: Block, w: number) => {
    const at = used.get(side + b.id) ?? b.y
    used.set(side + b.id, at + w)
    return at + w / 2
  }
  const index = (id: string) => blocks.findIndex((b) => b.id === id)
  const ribbons: Ribbon[] = []
  const inbound = flow.links.filter((l) => block.get(l.source)?.kind === 'vendor').sort((a, b) => index(a.source) - index(b.source) || index(a.target) - index(b.target))
  for (const l of inbound) {
    const s = block.get(l.source), t = block.get(l.target)
    if (!s || !t) continue
    const w = l.kg * k
    ribbons.push({ key: `${l.source}|${l.target}`, source: l.source, target: l.target, kg: l.kg, width: w, kind: 'in', path: curve(s.x, take('out', s, w), t.x, take('in', t, w)) })
  }

  const lostKg = flow.links.filter((l) => l.target.startsWith('x:')).reduce((t, l) => t + l.kg, 0)
  const chuteWidth = lostKg ? Math.max(lostKg * k, 2) : 0
  const chuteRight = compact ? width * 0.55 : midX + (width - midX) * 0.36
  const stubEnd = midX + (compact ? 64 : 104)
  let cursor = chuteRight
  const stubs: Layout['stubs'] = []
  for (const m of blocks.filter((b) => b.kind === 'material')) {
    const out = flow.links.filter((l) => l.source === m.id)
    for (const l of out.filter((o) => o.target.startsWith('s:')).sort((a, b) => index(a.target) - index(b.target))) {
      const t = block.get(l.target)
      if (!t) continue
      const w = l.kg * k
      ribbons.push({ key: `${l.source}|${l.target}`, source: l.source, target: l.target, kg: l.kg, width: w, kind: 'sold', path: curve(m.x, take('out', m, w), t.x, take('in', t, w)) })
    }
    const stock = out.find((o) => o.target === 'i:stock')
    if (stock) {
      const w = stock.kg * k, y = take('out', m, w)
      ribbons.push({ key: `${m.id}|i:stock`, source: m.id, target: 'i:stock', kg: stock.kg, width: w, kind: 'stock', path: `M${m.x},${y}H${stubEnd}` })
      stubs.push({ material: m.id, x: stubEnd, y: y - w / 2, h: Math.max(w, 2), kg: stock.kg })
    }
    // Whichever step lost it, loss from one material falls as one band.
    const lost = out.filter((o) => o.target.startsWith('x:')).reduce((t, o) => t + o.kg, 0)
    if (lost) {
      const w = Math.max(lost * k, 1.5), y = take('out', m, w)
      // Upper materials turn furthest out, so falling bands nest and never cross each other.
      const x = cursor - w / 2, r = Math.min(w / 2 + 18, 48)
      cursor -= w
      ribbons.push({ key: `${m.id}|x:lost`, source: m.id, target: 'x:lost', kg: lost, width: w, kind: 'lost', path: `M${m.x},${y}H${x - r}Q${x},${y} ${x},${y + r}V${height}` })
    }
  }
  return { blocks, ribbons, stubs, height, bottom, midX, chute: lostKg ? { x: chuteRight - chuteWidth, width: chuteWidth } : null }
}

function curve(x0: number, y0: number, x1: number, y1: number) {
  const mid = (x0 + x1) / 2
  return `M${x0},${y0}C${mid},${y0} ${mid},${y1} ${x1},${y1}`
}
