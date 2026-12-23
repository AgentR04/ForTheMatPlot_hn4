import type { S } from '../../api/client'

/** The signed text, parsed. Written by backend/app/custody.py, _seal. */
export type Body = {
  batch_id: string; root_id: string; material: S['Material']; grade: string; plant: string; buyer: string; sealed_at: string
  mass: { entered_kg: number; dispatched_kg: number; lost_kg: number; loss_pct: number }
  co2e_avoided_kg: number; co2e_factor: number; demo: boolean; head_hash: string
  trust: { score: number; factors: S['TrustFactor'][] }
  checks: { rule: string; label: string; severity: string; status: string }[]
  steps: { batch_id: string; type: S['EventType']; at: string; input_kg: number | null; output_kg: number | null; hash: string; place?: string; estimated?: boolean; reject_kg?: number; grade?: string }[]
}
/** `ok` is null when this browser cannot run the check. */
export type Check = { key: 'hash' | 'signature' | 'weights' | 'ledger'; ok: boolean | null; title: string; detail: string }

const bytes = (base64: string) => Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))
export const hex = (buffer: ArrayBuffer) => Array.from(new Uint8Array(buffer), (b) => b.toString(16).padStart(2, '0')).join('')
const near = (a: number, b: number) => Math.abs(a - b) < 0.05

/** The first pair of weights in the text that do not agree, in words, or null. */
export function weightProblem(body: Body): string | null {
  const { entered_kg, dispatched_kg, lost_kg } = body.mass
  if (!near(entered_kg - dispatched_kg, lost_kg)) return `${entered_kg} kg in, less ${lost_kg} kg lost, is not ${dispatched_kg} kg.`
  const last = new Map<string, number>()
  for (const s of body.steps) {
    const before = last.get(s.batch_id)
    if (before !== undefined && s.input_kg !== null && !near(before, s.input_kg)) return `A step starts at ${s.input_kg} kg, but the one before it ended at ${before} kg.`
    if (s.output_kg !== null && !s.estimated) last.set(s.batch_id, s.output_kg)
  }
  const final = last.get(body.batch_id)
  return final !== undefined && !near(final, dispatched_kg) ? `The last step weighed ${final} kg, but the passport says ${dispatched_kg} kg.` : null
}

/** Checks `text` against the passport's fingerprint and signature, in this browser. */
export async function verify(p: S['PassportOut'], text = p.payload): Promise<Check[]> {
  const problem = weightProblem(JSON.parse(text) as Body)
  const weights: Check = { key: 'weights', ok: problem === null, title: 'The weights add up', detail: problem ?? 'Each step starts with the weight the step before it ended with.' }
  const ledger: Check = {
    key: 'ledger', ok: p.ledger_matches, title: 'The plant’s records still match',
    detail: p.ledger_problem ?? 'The plant server compared its current records with this passport just now. This is the one check you take on its word.',
  }
  if (!globalThis.crypto?.subtle) {
    const detail = 'Browsers only allow this check on a secure (https) address.'
    return [{ key: 'hash', ok: null, title: 'The text matches its fingerprint', detail }, { key: 'signature', ok: null, title: 'The plant signed it', detail }, weights, ledger]
  }
  const raw = new TextEncoder().encode(text)
  const digest = hex(await crypto.subtle.digest('SHA-256', raw))
  const hash: Check = {
    key: 'hash', ok: digest === p.sha256, title: 'The text matches its fingerprint',
    detail: digest === p.sha256 ? `Your browser worked out ${digest.slice(0, 12)}…, the same as on the seal.` : `Your browser worked out ${digest.slice(0, 12)}…, but the seal says ${p.sha256.slice(0, 12)}…`,
  }
  const signature: Check = { key: 'signature', ok: null, title: 'The plant signed it', detail: 'This browser cannot check Ed25519 signatures. A current Chrome, Edge, Firefox or Safari can.' }
  let key: CryptoKey | null = null
  try { key = p.public_key ? await crypto.subtle.importKey('raw', bytes(p.public_key), { name: 'Ed25519' }, false, ['verify']) : null } catch { return [hash, signature, weights, ledger] }
  signature.ok = key !== null && await crypto.subtle.verify({ name: 'Ed25519' }, key, bytes(p.signature), raw)
  signature.detail = !key ? 'It was signed with a key this plant does not recognise.'
    : signature.ok ? `The signature fits this text and the plant’s public key ${p.key_id}.` : 'The signature does not fit this text.'
  return [hash, signature, weights, ledger]
}

/** The same text with a different weight sold, as a forger would write it. */
export const forge = (text: string, kg: number) => text.replace(/"dispatched_kg":[\d.]+/, `"dispatched_kg":${kg}`)
