import { expect, test } from 'vitest'
import { csvCell } from './Reports'

test('CSV cells are quoted and cannot run as spreadsheet formulas', () => {
  expect(csvCell('Pune, "Alloy"')).toBe('"Pune, ""Alloy"""')
  expect(csvCell('=HYPERLINK("x")')).toBe('"\'=HYPERLINK(""x"")"')
  expect(csvCell(-3.5)).toBe('"-3.5"')
  expect(csvCell(null)).toBe('""')
})
