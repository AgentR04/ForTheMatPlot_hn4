import { useSyncExternalStore } from 'react'
import { ApiError, call, queryClient, type S } from '../api/client'

/** Pickups saved on this phone until the plant has them. The server records each client_ref once, so sending twice is safe. */
export type Waiting = { worker: number; body: S['CollectIn'] & { client_ref: string }; binName: string; error?: string; code?: number }
const KEY = 'circulens-queue'

let cache: Waiting[] = load()
let sending = false
const listeners = new Set<() => void>()
function load(): Waiting[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]') as Waiting[] } catch { return [] }
}
function write(next: Waiting[]) {
  localStorage.setItem(KEY, JSON.stringify(next))
  cache = next
  listeners.forEach((l) => l())
}
// Read again before each change: another tab may have sent something meanwhile.
const change = (edit: (items: Waiting[]) => Waiting[]) => write(edit(load()))

export const enqueue = (item: Waiting) => change((items) => [...items, item])
export const discard = (ref: string) => change((items) => items.filter((i) => i.body.client_ref !== ref))

/** Sends everything this worker has waiting. Stops at the first sign of no connection. */
export async function flush(worker: number): Promise<number> {
  if (sending) return 0
  sending = true
  listeners.forEach((l) => l())
  let sent = 0
  try {
    for (const item of load().filter((i) => i.worker === worker && !i.error)) {
      try {
        // The server compares this with the sign-in: someone else may have signed in on this phone since the scan.
        await call('post', '/api/pickups/collect', { body: { ...item.body, worker_id: item.worker } })
        discard(item.body.client_ref)
        sent++
      } catch (error) {
        // Only a refusal of the pickup itself is final. Signed out, rate limited or offline: keep it and try later.
        if (!(error instanceof ApiError) || ![404, 409, 422].includes(error.status)) {
          if (error instanceof ApiError && error.status === 401) void queryClient.invalidateQueries({ queryKey: ['session'] })
          break
        }
        change((items) => items.map((i) => i.body.client_ref === item.body.client_ref ? { ...i, error: error.message, code: error.status } : i))
      }
    }
  } finally {
    sending = false
    listeners.forEach((l) => l())
  }
  if (sent) void queryClient.invalidateQueries({ queryKey: ['/api/pickups'] })
  return sent
}

const subscribe = (l: () => void) => {
  const other = (e: StorageEvent) => { if (e.key === KEY) { cache = load(); l() } }
  listeners.add(l); addEventListener('storage', other)
  return () => { listeners.delete(l); removeEventListener('storage', other) }
}
export const useWaiting = () => useSyncExternalStore(subscribe, () => cache)
export const useSending = () => useSyncExternalStore(subscribe, () => sending)
export const useOnline = () => useSyncExternalStore(
  (l) => { addEventListener('online', l); addEventListener('offline', l); return () => { removeEventListener('online', l); removeEventListener('offline', l) } }, () => navigator.onLine)

/** The last answer from the plant, kept so the list and bin names are there without a connection. */
export function remembered<T>(key: string, fresh: T | undefined): T | undefined {
  if (fresh !== undefined) { localStorage.setItem(`circulens-${key}`, JSON.stringify(fresh)); return fresh }
  try { return JSON.parse(localStorage.getItem(`circulens-${key}`) ?? 'null') as T ?? undefined } catch { return undefined }
}

/** BIN-042 from a label's address, from "BIN-042", or from a typed "42". */
export function binFrom(text: string): string | null {
  const m = /(?:^|[?&]bin=)\s*(?:BIN[-\s]?)?(\d{1,6})\s*$/i.exec(text.trim())
  return m?.[1] ? `BIN-${m[1].padStart(3, '0')}` : null
}
