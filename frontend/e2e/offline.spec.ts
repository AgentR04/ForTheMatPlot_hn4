import { expect, test } from '@playwright/test'
import { signIn } from './people'

test('a pickup made without a connection survives a closed page and is sent later', async ({ page, context }) => {
  await signIn(context, 'worker')
  await page.goto('/scan?bin=BIN-058')
  await expect(page.getByRole('heading', { name: 'Sion Circle' })).toBeVisible()
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready
    while (!(await (await caches.open('circulens-2')).keys()).some((r) => r.url.includes('/assets/Scan'))) await new Promise((r) => setTimeout(r, 100))
  })

  await context.setOffline(true)
  await page.goto('/scan?bin=BIN-058')
  await expect(page.getByText('No connection. Pickups are kept on this phone.')).toBeVisible()
  await page.getByLabel('About how many kg?').fill('77.7')
  await page.getByRole('button', { name: 'Save pickup' }).click()
  await expect(page.getByText(/Saved on this phone/)).toBeVisible()
  await page.goto('/pickups')
  await expect(page.getByText('waiting to send')).toBeVisible()

  await context.setOffline(false)
  await expect(page.getByText('waiting to send')).toBeHidden({ timeout: 40_000 })
  const mine = await (await context.request.get('/api/pickups?limit=200')).json() as { estimated_kg: number }[]
  expect(mine.filter((p) => p.estimated_kg === 77.7)).toHaveLength(1)
})

test('signing out leaves no plant data on a shared phone', async ({ page, context }) => {
  await signIn(context, 'worker')
  await page.goto('/pickups')
  await expect.poll(() => page.evaluate(() => Object.keys(localStorage).some((k) => k.startsWith('circulens-pickups-')))).toBe(true)
  await page.getByRole('button', { name: /^Account and settings/ }).click()
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page).toHaveURL(/\/login|\/$/)
  expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /^circulens-(user|pickups|bins)/.test(k)))).toEqual([])
})
