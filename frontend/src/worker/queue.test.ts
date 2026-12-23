import { beforeEach, expect, test, vi } from 'vitest'
import { rememberUser } from '../app/session'
import { binFrom, enqueue, flush, type Waiting } from './queue'

const item = (ref: string, worker = 1): Waiting => ({ worker, binName: 'Dadar', body: { client_ref: ref, bin_id: 'BIN-077', material: 'MIXED', estimated_kg: 40 } })
const saved = () => JSON.parse(localStorage.getItem('circulens-queue') ?? '[]') as Waiting[]
const reply = (status: number, body: object = {}) => new Response(JSON.stringify(body), { status })
beforeEach(() => localStorage.clear())

test('sends what is waiting and forgets it', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => reply(200)))
  enqueue(item('a')); enqueue(item('b'))
  expect(await flush(1)).toBe(2)
  expect(saved()).toEqual([])
})
test('keeps everything when there is no connection or the sign-in has ended', async () => {
  enqueue(item('a')); enqueue(item('b'))
  vi.stubGlobal('fetch', vi.fn(async () => { throw new TypeError('offline') }))
  await flush(1)
  vi.stubGlobal('fetch', vi.fn(async () => reply(401, { message: 'Sign in to continue.' })))
  await flush(1)
  expect(saved().map((i) => i.error)).toEqual([undefined, undefined])
})
test('a refused pickup is kept with the reason and does not block the next', async () => {
  vi.stubGlobal('fetch', vi.fn().mockResolvedValueOnce(reply(404, { message: 'There is no active bin.' })).mockResolvedValueOnce(reply(200)))
  enqueue(item('a')); enqueue(item('b'))
  expect(await flush(1)).toBe(1)
  expect(saved()).toMatchObject([{ body: { client_ref: 'a' }, error: 'There is no active bin.' }])
})
test('never sends one worker’s pickups under another’s name', async () => {
  const fetch = vi.fn(async () => reply(200)); vi.stubGlobal('fetch', fetch)
  enqueue(item('a', 2))
  await flush(1)
  expect(fetch).not.toHaveBeenCalled(); expect(saved()).toHaveLength(1)
})
test('says who made each scan, so the server can refuse a changed sign-in', async () => {
  const fetch = vi.fn(async (...sent: [string, RequestInit]) => reply(sent.length ? 200 : 500)); vi.stubGlobal('fetch', fetch)
  enqueue(item('a', 7))
  await flush(7)
  expect(JSON.parse(String(fetch.mock.calls[0]?.[1].body))).toMatchObject({ client_ref: 'a', worker_id: 7 })
})
test('signing out clears what the plant sent, and keeps unsent pickups', () => {
  localStorage.setItem('circulens-pickups-1', '[]'); localStorage.setItem('circulens-bins', '[]')
  enqueue(item('a'))
  rememberUser(null)
  expect(Object.keys(localStorage)).toEqual(['circulens-queue'])
})
test.each([['https://plant.example/scan?bin=BIN-042', 'BIN-042'], ['42', 'BIN-042'], ['bin 7', 'BIN-007'], ['BIN-1234', 'BIN-1234'], ['https://evil.example/42', null], ['hello', null]])('reads %s', (text, bin) => {
  expect(binFrom(text)).toBe(bin)
})
