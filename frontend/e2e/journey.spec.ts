import { expect, test } from '@playwright/test'
import { signIn, watch } from './people'

test('a load goes from a bin to a passport a stranger can check', async ({ browser }) => {
  // The worker follows the code on the bin, signs in, and lands back on that bin.
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, geolocation: { latitude: 19.1105, longitude: 72.8697 }, permissions: ['geolocation'] })
  await phone.goto('/scan?bin=BIN-042')
  await phone.getByRole('button', { name: /Field worker/ }).click()
  await expect(phone.getByRole('heading', { name: 'Andheri East' })).toBeVisible()
  await phone.getByLabel('About how many kg?').fill('412.5')
  await phone.getByText('Mixed', { exact: true }).click()
  await phone.getByRole('button', { name: 'Save pickup' }).click()
  await expect(phone.getByText('Pickup saved')).toBeVisible()

  const context = await browser.newContext()
  await signIn(context, 'manager')
  const office = await context.newPage()
  const problems = watch(office)
  const loads = await (await context.request.get('/api/pickups?status=COLLECTED&limit=200')).json() as { id: string; estimated_kg: number }[]
  const load = loads.find((p) => p.estimated_kg === 412.5)
  await office.goto(`/intake?pickup=${load?.id}`)
  await office.getByLabel(/Weight in kilograms/).fill('400')
  await office.getByLabel(/^Dirt/).fill('6')
  await office.getByRole('button', { name: 'Weigh it in' }).click()

  await office.getByLabel('PET', { exact: true }).fill('240')
  await office.getByLabel('Cardboard', { exact: true }).fill('130')
  await office.getByLabel('Rejected').fill('22')
  await expect(office.getByText(/8 kg unweighed/)).toBeVisible()
  await office.getByRole('button', { name: 'Record sorting' }).click()
  await expect(office.getByRole('button', { name: 'Record sorting' })).toBeHidden()

  // The load is now two batches. Follow the PET.
  const list = await (await context.request.get('/api/batches?material=PET&limit=50')).json() as { items: { id: string; current_kg: number }[] }
  const pet = list.items.find((b) => b.current_kg === 240)
  expect(pet).toBeTruthy()
  await office.goto(`/batches/${pet?.id}`)
  await office.getByLabel('Weight after, kg').fill('211')
  await office.getByRole('button', { name: 'Record processing' }).click()
  await office.getByRole('radio', { name: /^A/ }).check({ force: true })
  await office.getByLabel(/Asking price/).fill('38')
  await office.getByRole('button', { name: 'Record the grade' }).click()
  await office.getByRole('radio', { name: /^Fit/ }).first().check({ force: true })
  await office.getByRole('button', { name: 'Seal and send' }).click()
  await expect(office.getByRole('link', { name: /passport/i }).first()).toBeVisible()
  expect(problems).toEqual([])

  // Someone with no account checks it, then tries to forge it.
  const stranger = await (await browser.newContext()).newPage()
  const doubts = watch(stranger)
  await stranger.goto('/verify')
  await stranger.getByLabel('Batch number').fill(pet?.id ?? '')
  await stranger.getByRole('button', { name: 'Check this passport' }).click()
  await expect(stranger.getByRole('heading', { name: 'Nobody has changed this record' })).toBeVisible()
  await stranger.getByLabel('Say it weighed this much').fill('300')
  await expect(stranger.getByRole('heading', { name: /Caught/ })).toBeVisible()
  await stranger.getByRole('button', { name: 'Put the real weight back' }).click()
  await expect(stranger.getByRole('heading', { name: 'Nobody has changed this record' })).toBeVisible()
  await expect(stranger.locator('body')).not.toContainText(/Arvind|Deepika|Rajan/)
  expect(doubts).toEqual([])
})

test('a buyer asks for a lot, and can take it back', async ({ page, context }) => {
  await signIn(context, 'buyer')
  await page.goto('/lots')
  await page.getByRole('button', { name: 'Ask to buy' }).first().click()
  await page.getByLabel(/Your offer/).fill('31')
  await page.getByRole('button', { name: 'Send request' }).click()
  await expect(page.getByRole('button', { name: 'Send request' })).toBeHidden()
  await page.goto('/purchases')
  const waiting = page.getByRole('button', { name: 'Withdraw' })
  await expect(waiting.first()).toBeVisible()
  const before = await waiting.count()
  await waiting.first().click()
  await expect(waiting).toHaveCount(before - 1)
})

test('the plant declines a request, and the buyer sees it', async ({ browser }) => {
  const plant = await browser.newContext(), trade = await browser.newContext()
  await signIn(plant, 'manager'); await signIn(trade, 'buyer')
  const lots = await (await trade.request.get('/api/lots')).json() as { batch_id: string; requested: boolean; blocked_reason: string | null; fit: { blocked_reason: string | null } }[]
  let id = ''
  for (const lot of [...lots].reverse()) if ((await trade.request.post('/api/requests', { data: { batch_id: lot.batch_id } })).status() === 201) { id = lot.batch_id; break }
  expect(id).toBeTruthy()
  const page = await plant.newPage()
  await page.goto(`/batches/${id}`)
  await page.getByRole('button', { name: 'Decline' }).click()
  await expect(page.getByText(/^Declined .*request$/)).toBeVisible()
  await expect(page.getByRole('button', { name: 'Decline' })).toBeHidden()
  const mine = await (await trade.request.get('/api/requests')).json() as { batch_id: string; status: string }[]
  expect(mine.find((r) => r.batch_id === id)?.status).toBe('DECLINED')
})

test('the assistant records nothing until a person confirms', async ({ page, context }) => {
  await signIn(context, 'manager')
  const count = async () => (await (await context.request.get('/api/batches?q=Mehta&limit=1')).json() as { total: number }).total
  const before = await count()
  await page.goto('/overview')
  await page.getByRole('button', { name: /Ask or record/ }).click()
  await page.getByLabel('Message').fill('Received 180 kg cardboard from Mehta Scrap')
  await page.getByRole('button', { name: 'Send', exact: true }).click()
  const record = page.getByRole('button', { name: 'Record it' })
  await expect(record).toBeVisible()
  expect(await count()).toBe(before)
  await record.click()
  await expect(page.getByRole('log')).toContainText(/B-\d{8}-/)
  expect(await count()).toBe(before + 1)
})

test('a manager adds a bin and a worker, sends them there, and downloads the report', async ({ page, context }) => {
  await signIn(context, 'manager')
  await page.goto('/network?show=bins')
  await page.getByRole('button', { name: 'Add a bin' }).click()
  await page.getByLabel('Name').fill('Wadala Depot')
  await page.getByLabel('Where it stands').fill('Gate 3')
  await page.getByRole('button', { name: 'Save bin' }).click()
  await expect(page.getByLabel('Latitude')).toHaveAttribute('aria-invalid', 'true')
  await page.getByLabel('Latitude').fill('19.0178')
  await page.getByLabel('Longitude').fill('72.8478')
  await page.getByRole('button', { name: 'Save bin' }).click()
  await expect(page.getByRole('heading', { name: 'Wadala Depot' })).toBeVisible()

  await page.getByRole('button', { name: 'Accounts' }).click()
  await page.getByRole('button', { name: 'Add an account' }).click()
  await page.getByLabel('Name').fill('Meena Jadhav')
  await page.getByLabel('Email').fill('meena@staff.example')
  await page.getByLabel('First password').fill('a-long-password')
  await page.getByRole('button', { name: 'Add account' }).click()
  await expect(page.getByText('Meena Jadhav', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Bins', exact: true }).click()
  await page.getByRole('button', { name: 'Send someone to Wadala Depot' }).click()
  await page.getByLabel('Worker').selectOption({ label: 'Meena Jadhav' })
  await page.getByRole('button', { name: 'Assign pickup' }).click()
  await expect(page.getByText('Meena Jadhav will empty Wadala Depot')).toBeVisible()

  await page.goto('/reports')
  const file = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Download as CSV' }).click()
  expect((await file).suggestedFilename()).toMatch(/^epr-\d{4}-\d{2}-to-\d{4}-\d{2}\.csv$/)
})
