import AxeBuilder from '@axe-core/playwright'
import { expect, test } from '@playwright/test'
import { signIn, watch, type Who } from './people'

const SCREENS: [Who | null, string][] = [
  [null, '/'], [null, '/login'], [null, '/verify'], [null, '/passport/SEALED'], [null, '/passport/B-20200101-XXXX'],
  ['manager', '/overview'], ['manager', '/intake'], ['manager', '/batches'], ['manager', '/batches/OPEN'], ['manager', '/batches/SEALED'], ['manager', '/flags'],
  ['manager', '/reports'], ['manager', '/network'], ['manager', '/network?show=bins'], ['manager', '/network?show=buyers'], ['manager', '/network?show=accounts'], ['manager', '/labels'], ['manager', '/model'],
  ['worker', '/pickups'], ['worker', '/scan'], ['worker', '/scan?bin=BIN-042'],
  ['buyer', '/lots'], ['buyer', '/purchases'], ['brand', '/verified'], ['brand', '/reports'],
]
const VIEWS = [{ name: 'desktop, light', width: 1440, height: 900, theme: 'light' }, { name: 'phone, dark', width: 375, height: 740, theme: 'dark' }, { name: 'tablet, light', width: 768, height: 1024, theme: 'light' }]

let ids: { OPEN: string; SEALED: string }
test.beforeAll(async ({ browser }) => {
  const context = await browser.newContext()
  await signIn(context, 'manager')
  const first = async (query: string) => { const l = await (await context.request.get(`/api/batches?${query}&limit=1`)).json() as { items: { id: string }[] }; return l.items[0]?.id ?? '' }
  ids = { OPEN: await first('status=READY'), SEALED: await first('status=DISPATCHED') }
  expect(ids.OPEN && ids.SEALED).toBeTruthy()
  await context.close()
})

for (const view of VIEWS) {
  for (const [who, path] of SCREENS) {
    test(`${who ?? 'anyone'} ${path} on a ${view.name}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport: view, reducedMotion: 'reduce' })
      // Map pictures come from outside. The tests must not depend on that server, or load it.
      await context.route(/tile\.openstreetmap\.org/, (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>' }))
      await context.addInitScript((theme) => localStorage.setItem('theme', theme), view.theme)
      if (who) await signIn(context, who)
      const page = await context.newPage()
      const problems = watch(page, path.includes('XXXX') ? /404/ : undefined)
      await page.goto(path.replace('OPEN', ids.OPEN).replace('SEALED', ids.SEALED))
      await page.waitForLoadState('networkidle')
      await page.waitForTimeout(700)
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'sideways scroll').toBeLessThanOrEqual(0)
      const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze()
      expect(violations.map((v) => `${v.id}: ${v.nodes.slice(0, 3).map((n) => `${n.target.join(' ')} ${n.any[0]?.message ?? ''}`).join(' | ')}`)).toEqual([])
      expect(problems).toEqual([])
      await context.close()
    })
  }
}

test('each role is kept to its own screens', async ({ page, context }) => {
  await signIn(context, 'worker')
  await page.goto('/reports')
  await expect(page).toHaveURL(/\/pickups$/)
})

for (const [who, path] of [['manager', '/overview'], ['manager', '/intake'], ['manager', '/batches'], ['manager', '/batches/OPEN'], ['manager', '/flags'], ['manager', '/reports'], ['manager', '/network'], ['manager', '/model'], ['buyer', '/lots'], ['buyer', '/purchases'], ['brand', '/verified'], [null, '/passport/SEALED']] as [Who | null, string][]) {
  test(`${path} says so when the server fails, and recovers`, async ({ page, context }) => {
    if (who) await signIn(context, who)
    let down = true
    await context.route(/\/api\/(?!me$|config$|login$)/, (route) => down ? route.fulfill({ status: 503, contentType: 'text/plain', body: 'down' }) : route.fallback())
    await page.goto(path.replace('OPEN', ids.OPEN).replace('SEALED', ids.SEALED))
    const retry = page.getByRole('main').getByRole('button', { name: 'Try again' })
    await expect(retry.first()).toBeVisible({ timeout: 20_000 })
    down = false
    // A page can hold several failed parts. Pressing each one must bring all of them back.
    while (await retry.count()) { await retry.first().click(); await page.waitForTimeout(400) }
    await expect(page.getByRole('main').getByRole('heading').first()).toBeVisible()
  })
}
