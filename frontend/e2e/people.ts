import { type BrowserContext, expect, type Page } from '@playwright/test'

export type Who = 'manager' | 'worker' | 'brand' | 'buyer'
export const signIn = async (context: BrowserContext, who: Who) => {
  const answer = await context.request.post('/api/login', { data: { email: `${who}@demo.circulens.app`, password: 'circulens-demo' } })
  expect(answer.ok()).toBe(true)
}
/** Fails the test on anything the browser reports: script errors, blocked files, failed requests. */
export function watch(page: Page, allow: RegExp = /$^/) {
  const problems: string[] = []
  page.on('console', (m) => { if (m.type() === 'error' && !allow.test(m.text())) problems.push(m.text()) })
  page.on('pageerror', (e) => problems.push(String(e)))
  return problems
}
