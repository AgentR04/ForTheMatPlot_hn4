// @vitest-environment node
import { expect, test } from 'vitest'
import { forge, hex, verify } from './verify'

async function sealed() {
  const pair = await crypto.subtle.generateKey({ name: 'Ed25519' }, true, ['sign', 'verify']) as CryptoKeyPair
  const step = (type: string, input_kg: number | null, output_kg: number, more = {}) => ({ batch_id: 'B-1', type, input_kg, output_kg, ...more })
  const payload = JSON.stringify({
    batch_id: 'B-1', mass: { dispatched_kg: 264.0, entered_kg: 300, lost_kg: 36 }, buyer: 'थाणे Polyfibre',
    steps: [step('COLLECTED', null, 340, { estimated: true }), step('RECEIVED', null, 300), step('PROCESSED', 300, 264), step('DISPATCHED', 264, 264)],
  })
  const raw = new TextEncoder().encode(payload)
  const b64 = (b: ArrayBuffer) => btoa(String.fromCharCode(...new Uint8Array(b)))
  return {
    batch_id: 'B-1', payload, sha256: hex(await crypto.subtle.digest('SHA-256', raw)), key_id: 'k', sealed_at: '', ledger_matches: true, ledger_problem: null,
    signature: b64(await crypto.subtle.sign({ name: 'Ed25519' }, pair.privateKey, raw)), public_key: b64(await crypto.subtle.exportKey('raw', pair.publicKey)),
  }
}
const marks = (checks: Awaited<ReturnType<typeof verify>>) => Object.fromEntries(checks.map((c) => [c.key, c.ok]))

test('an untouched passport passes every check', async () => {
  expect(marks(await verify(await sealed()))).toEqual({ hash: true, signature: true, weights: true, ledger: true })
})
test('changing one weight breaks the fingerprint, the signature and the sums', async () => {
  const p = await sealed()
  expect(marks(await verify(p, forge(p.payload, 299)))).toEqual({ hash: false, signature: false, weights: false, ledger: true })
})
test('recalculating the fingerprint does not help a forger', async () => {
  const p = await sealed()
  const payload = p.payload.replaceAll('264', '290').replace('"lost_kg":36', '"lost_kg":10')
  const sha256 = hex(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(payload)))
  expect(marks(await verify({ ...p, payload, sha256 }))).toEqual({ hash: true, signature: false, weights: true, ledger: true })
})
test('an unknown key fails instead of passing quietly', async () => {
  expect(marks(await verify({ ...await sealed(), public_key: '' })).signature).toBe(false)
})
