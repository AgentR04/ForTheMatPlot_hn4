import { describe, expect, it } from 'vitest'
import type { S } from '../api/client'
import { layoutFlow, totals, vendorPath } from './flow'

const row = (id: string, root: string, status: S['BatchStatus'], material: S['Material'], intake: number, current: number, created = '2026-12-20T06:00:00Z') =>
  ({ id, root_id: root, parent_id: id === root ? null : root, status, material, intake_kg: intake, current_kg: current, created_at: created }) as S['BatchRow']

describe('one vendor’s path', () => {
  const rows = [
    row('A', 'A', 'SPLIT', 'MIXED', 200, 200), row('A1', 'A', 'DISPATCHED', 'PET', 120, 104), row('A2', 'A', 'READY', 'HDPE', 60, 51), row('A3', 'A', 'REJECTED', 'CARDBOARD', 10, 10),
    row('B', 'B', 'DISPATCHED', 'PET', 50, 44), row('OLD', 'OLD', 'DISPATCHED', 'PET', 999, 900, '2026-10-01T06:00:00Z'),
  ]
  const path = vendorPath('V-01', rows, Date.parse('2026-12-01'))

  it('accounts for every kilogram that came in, and for nothing older', () => {
    const t = totals(path)
    expect(t).toEqual({ received: 250, sold: 148, stock: 51, lost: 51 })
    expect(t.sold + t.stock + t.lost).toBeCloseTo(t.received)
  })
  it('credits a sorted pile to the material it arrived as', () => {
    expect(path).toContainEqual({ source: 'm:MIXED', target: 's:PET', kg: 104 })
  })
})

describe('the flow drawing', () => {
  const node = (id: string, kind: string, kg: number) => ({ id, kind, kg, label: id }) as S['FlowNode']
  const flow = {
    nodes: [node('v:1', 'vendor', 900), node('v:2', 'vendor', 0.3), node('m:PET', 'material', 900), node('m:EWASTE', 'material', 0.3), node('s:PET', 'sold', 700)],
    links: [{ source: 'v:1', target: 'm:PET', kg: 900 }, { source: 'v:2', target: 'm:EWASTE', kg: 0.3 }, { source: 'm:PET', target: 's:PET', kg: 700 }, { source: 'm:PET', target: 'i:stock', kg: 100 }, { source: 'm:PET', target: 'x:process', kg: 100 }],
  }
  const drawn = layoutFlow(flow, 1200, { compact: false, body: 400, tail: 100, gap: 20 })
  const width = (key: string) => drawn.ribbons.find((r) => r.key === key)!.width

  it('uses one scale, so equal weights are equally thick and seven times the weight is seven times as thick', () => {
    expect(width('m:PET|x:lost')).toBeCloseTo(width('m:PET|i:stock'))
    expect(width('m:PET|s:PET') / width('m:PET|x:lost')).toBeCloseTo(7)
  })
  it('keeps a 0.3 kg sliver visible beside 900 kg', () => {
    expect(drawn.blocks.find((b) => b.id === 'v:2')!.h).toBeGreaterThanOrEqual(2)
  })
  it('draws an empty plant without a chute or a broken number', () => {
    const empty = layoutFlow({ nodes: [], links: [] }, 1200, { compact: false, body: 400, tail: 100, gap: 20 })
    expect(empty).toMatchObject({ ribbons: [], blocks: [], chute: null, bottom: 0 })
  })
})
