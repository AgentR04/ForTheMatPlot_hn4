import { expect, it } from 'vitest'
import { baled, HALF, pile } from './items'

it('gives every bottle a place inside the bale', () => {
  const places = baled(580, 0.27, 5)
  expect(places).toHaveLength(580)
  for (const { p } of places) {
    expect(Math.abs(p.x)).toBeLessThanOrEqual(HALF.x); expect(Math.abs(p.z)).toBeLessThanOrEqual(HALF.z)
    expect(p.y).toBeGreaterThanOrEqual(0); expect(p.y).toBeLessThanOrEqual(HALF.y * 2)
  }
})
it('stacks a pile upwards from the floor, the same way every time', () => {
  const items = Array.from({ length: 80 }, () => ({ length: 0.28, radius: 0.046 }))
  const heap = pile(items, 0.5, 0.5, 1)
  expect(Math.min(...heap.map(({ p }) => p.y))).toBeGreaterThanOrEqual(0.045)
  expect(Math.max(...heap.map(({ p }) => p.y))).toBeGreaterThan(0.15)
  expect(pile(items, 0.5, 0.5, 1)[79]!.p).toEqual(heap[79]!.p)
})
