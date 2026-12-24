import { expect, type Page, test } from '@playwright/test'
import { signIn } from './people'

/** Problems a person ran into while trying the finished product. */

test('an address that does not exist says so', async ({ page }) => {
  await page.goto('/no/such/page')
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible()
  await expect(page).toHaveTitle(/not here|not found|no such/i)
  expect((await page.request.get('/assets/old-release.js')).status()).toBe(404)
  for (const file of ['/robots.txt', '/favicon.ico', '/apple-touch-icon.png']) expect((await page.request.get(file)).headers()['content-type'], file).not.toContain('html')
})

test('a sign-in that ran out leads to the sign-in page and back', async ({ page, context }) => {
  await signIn(context, 'manager')
  await page.goto('/batches')
  await expect(page.getByRole('heading', { name: 'Batches' })).toBeVisible()
  await context.clearCookies()
  await page.getByLabel('Open flags only').click()
  await expect(page).toHaveURL(/\/login\?next=%2Fbatches/)
  await page.getByRole('button', { name: /Plant manager/ }).click()
  await expect(page).toHaveURL(/\/batches/)
})

test('two quick clicks weigh a load in once', async ({ page, context }) => {
  await signIn(context, 'manager')
  const count = async () => (await (await context.request.get('/api/batches?limit=1&q=Mehta')).json() as { total: number }).total
  const before = await count()
  await page.goto('/intake?from=gate')
  await page.getByLabel('Vendor').selectOption({ label: await page.getByRole('option', { name: /Mehta/ }).innerText() })
  await page.getByLabel('Material').selectOption('PET')
  await page.getByLabel(/Weight in kilograms/).fill('91')
  // Both in one go, before the page can disable the button.
  await page.getByRole('button', { name: 'Weigh it in' }).evaluate((b: HTMLButtonElement) => { b.click(); b.click() })
  await expect(page).toHaveURL(/\/batches\/B-/)
  expect(await count()).toBe(before + 1)
})

const covers = async (page: Page, a: string, b: string) => {
  const [x, y] = [await page.getByText(a).first().boundingBox(), await page.getByText(b).first().boundingBox()]
  return !!x && !!y && x.x < y.x + y.width && y.x < x.x + x.width && x.y < y.y + y.height && y.y < x.y + x.height
}
for (const width of [768, 900, 1023]) {
  test(`the overview’s words do not run into each other at ${width} px`, async ({ page, context }) => {
    await signIn(context, 'manager')
    await page.setViewportSize({ width, height: 900 })
    await page.goto('/overview')
    await expect(page.getByTestId('sold')).toBeVisible()
    expect(await covers(page, 'still in the plant', 'Point at a vendor')).toBe(false)
    expect(await covers(page, 'of it sold so far', 'came through the gate')).toBe(false)
  })
}

test('a printed report lists every batch', async ({ page, context }) => {
  await signIn(context, 'manager')
  await page.goto('/reports')
  const rows = page.locator('a[href^="/passport/"]')
  await expect(rows.first()).toBeVisible()
  const all = await rows.count()
  expect(all).toBeGreaterThan(25)
  expect(await rows.filter({ visible: true }).count()).toBe(25)
  await page.emulateMedia({ media: 'print' })
  expect(await rows.filter({ visible: true }).count()).toBe(all)
})

test('a yearly target of nothing is refused before it is sent', async ({ page, context }) => {
  await signIn(context, 'manager')
  await page.goto('/reports')
  await page.getByRole('button', { name: 'Set a target' }).click()
  const kilos = page.getByLabel(/Target for the whole year/)
  for (const value of ['', '0']) {
    await kilos.fill(value)
    await page.getByRole('button', { name: 'Save target' }).click()
    expect(await kilos.evaluate((i: HTMLInputElement) => i.validity.valid)).toBe(false)
    await expect(kilos).toBeVisible()
  }
})

test('one very long name does not push the page sideways', async ({ page, context }) => {
  await signIn(context, 'manager')
  const long = 'X'.repeat(80)
  await context.route(/\/api\/(vendors|bins|partners|users)$/, async (route) => {
    const response = await route.fetch()
    const rows = await response.json() as Record<string, unknown>[]
    await route.fulfill({ response, json: rows.map((r) => ({ ...r, name: long, address: long, area: long, city: long })) })
  })
  await page.setViewportSize({ width: 375, height: 740 })
  for (const path of ['/network', '/network?show=bins', '/network?show=buyers', '/network?show=accounts', '/labels']) {
    await page.goto(path)
    await expect(page.getByText(long).first()).toBeVisible()
    const inside = await page.getByText(long).evaluateAll((all) => all.every((e) => e.getBoundingClientRect().right <= innerWidth))
    expect(inside, path).toBe(true)
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0)
  }
})

test('a shared demo offers no change it would refuse', async ({ page, context }) => {
  await signIn(context, 'manager')
  // The server's side of the lock is tested in backend/tests/test_access.py.
  await context.route('**/api/config', async (route) => { const r = await route.fetch(); await route.fulfill({ response: r, json: { ...await r.json() as object, locked: true } }) })
  for (const show of ['vendors', 'bins', 'buyers', 'accounts']) {
    await page.goto(`/network?show=${show}`)
    await expect(page.getByText(/Many people share this demo/)).toBeVisible()
    await expect(page.getByRole('main').getByRole('listitem').first()).toBeVisible()
    await expect(page.getByRole('main').getByRole('button', { name: /^(Edit|Add|New password|Stop access)/ })).toHaveCount(0)
  }
})

test('a worker’s language covers the menus and a refused pickup', async ({ page, context }) => {
  await signIn(context, 'worker')
  await context.addInitScript(() => localStorage.setItem('worker-lang', 'mr'))
  await page.setViewportSize({ width: 390, height: 844 })
  await context.route('**/api/pickups/collect', (route) => route.fulfill({ status: 404, json: { message: 'There is no active bin BIN-042.', field: null } }))
  await page.goto('/scan?bin=BIN-042')
  await page.getByLabel('सुमारे किती किलो?').fill('12')
  await page.getByRole('button', { name: 'पिकअप सेव्ह करा' }).click()
  await expect(page.getByRole('alert')).toContainText('हा बिन आता वापरात नाही.')
  await expect(page.getByRole('navigation').getByRole('link', { name: 'स्कॅन' })).toBeVisible()
  await page.getByRole('button', { name: /^खाते आणि सेटिंग/ }).click()
  await expect(page.getByRole('button', { name: 'साइन आउट करा' })).toBeVisible()
})
