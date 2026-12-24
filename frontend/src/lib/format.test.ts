import { expect, it } from 'vitest'
import { change, day, kg, kgFine, monthsAgo, ticks, today } from './format'

it('keeps a decimal where it matters and groups digits the Indian way', () => {
  expect([kg(0.3), kg(99.55), kg(201.5), kg(123456)]).toEqual(['0.3', '99.6', '202', '1,23,456'])
  expect(kgFine(201.5)).toBe('201.5')
})
it('labels an axis in round steps for a sliver and for a truck', () => {
  expect(ticks(0.3)).toEqual([0, 0.1, 0.2, 0.3])
  expect(ticks(900)).toEqual([0, 200, 400, 600, 800])
  expect(ticks(0)).toEqual([0])
})
it('says nothing about change when there is nothing to compare with', () => {
  expect(change(10, 0)).toBeNull()
  expect(change(10, null)).toBeNull()
  expect(change(150, 100)).toBe('50% more than')
})
it('keeps the plant’s calendar wherever the reader is', () => {
  // 00:30 on 1 January in Mumbai is still 31 December in London and New York.
  const now = new Date('2025-12-31T19:00:00Z')
  expect(today(now)).toBe('2026-01-01')
  expect([monthsAgo(0, now), monthsAgo(1, now), monthsAgo(12, now)]).toEqual(['2026-01', '2025-12', '2025-01'])
  expect(day('2025-12-31T19:00:00Z')).toBe('1 Jan 2026')
  expect(day('2026-01-01')).toBe('1 Jan 2026')
})
