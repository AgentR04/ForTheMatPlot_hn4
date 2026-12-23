import { expect, it } from 'vitest'
import type { S } from '../../api/client'
import { judgeOutput } from './NextStep'

const p = { yield_pct: 87, low_pct: 82, high_pct: 92 } as S['PredictionOut']

it('warns before saving when the weight is impossible, too heavy or too light', () => {
  expect(judgeOutput(900, 100, p)).toEqual({ bad: true, text: '900 kg cannot come out of 100 kg. Check the reading.' })
  expect(judgeOutput(104, 100, p)).toMatchObject({ bad: true, text: expect.stringContaining('4 kg more than went in') })
  expect(judgeOutput(70, 100, p)).toMatchObject({ bad: true, text: expect.stringContaining('12 kg below') })
})
it('stays calm inside and above the expected range, and at its edges', () => {
  for (const ok of [82, 87, 92, 97]) expect(judgeOutput(ok, 100, p).bad).toBe(false)
})
it('works before the model has a prediction', () => {
  expect(judgeOutput(null, 100, null).bad).toBe(false)
  expect(judgeOutput(50, 100, null)).toEqual({ bad: false, text: '50% kept.' })
})
