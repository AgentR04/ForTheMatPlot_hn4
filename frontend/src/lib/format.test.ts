import { expect, it } from 'vitest'
import { change, kg, kgFine, ticks } from './format'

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
