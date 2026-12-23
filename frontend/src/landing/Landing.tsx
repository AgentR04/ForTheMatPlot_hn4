import { type FormEvent, type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { type S, useApi } from '../api/client'
import { useDark } from '../app/theme'
import { kg, materialLabel } from '../lib/format'
import { Public } from '../pages/passport/Public'
import { Evidence } from '../ui/Evidence'
import { Button, Field } from '../ui/kit'
import { MassBar, type Part } from '../ui/MassBar'
import type { BaleScene } from './scene'

/** One worked example runs through the whole page, so every number has to add up. */
const LOAD = 180, SORTED = { PET: 120, HDPE: 28, CARDBOARD: 14, ALUMINIUM: 12 }, REJECTED = 6, PRESSED = 104
const material = (key: string, weight: number): Part => ({ key, kg: weight, kind: 'material', material: key })
const lost = (weight: number): Part => ({ key: 'lost', kg: weight, kind: 'lost' })
const sealed = { bar: [material('PET', PRESSED)], says: `${PRESSED} kg of PET, sealed` }
const STEPS: { still: string; bar: Part[]; says: string }[] = [
  { still: 'sealed', ...sealed },
  { still: 'loose', bar: [material('MIXED', LOAD)], says: `${LOAD} kg, mixed` },
  { still: 'sorted', bar: [...Object.entries(SORTED).map(([m, w]) => material(m, w)), lost(REJECTED)], says: `${Object.entries(SORTED).map(([m, w]) => `${w} ${m === 'PET' || m === 'HDPE' ? m : materialLabel[m as keyof typeof SORTED].toLowerCase()}`).join(', ')}, ${REJECTED} thrown out` },
  { still: 'pressed', bar: [material('PET', PRESSED), lost(SORTED.PET - PRESSED)], says: `${PRESSED} kg of PET, ${SORTED.PET - PRESSED} kg lost` },
  { still: 'sealed', ...sealed },
]
const EXAMPLE = { rule: 'EXCESSIVE_LOSS', material: 'PET', evidence: { loss_pct: 35.4, usual_pct: 13.4, limit_pct: 19.5 } } as unknown as S['AnomalyOut']

function canRender() {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return false
  if ((navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return false
  try { return !!document.createElement('canvas').getContext('webgl2') } catch { return false }
}

export default function Landing() {
  const [live, setLive] = useState(canRender)
  const config = useApi('/api/config')
  const demo = config.data?.demo !== false
  const steps: ReactNode[] = [
    <>
      <h1 className="num whitespace-normal! text-[clamp(3.1rem,7.4vw,7.75rem)]">What is in this bale, and who says so?</h1>
      <p className="mt-6 max-w-[42ch] text-lg">CircuLens weighs recyclables at every hand-over, from the street bin to the factory that buys them, and seals the record when they are sold.</p>
      <div className="mt-7 flex flex-wrap items-center gap-3">
        <Link to="/login" className="btn btn-strap">{demo ? 'Open the demo plant' : 'Sign in to the plant'}</Link>
        <Link to="/verify" className="btn">Check a passport</Link>
      </div>
    </>,
    <Copy key="1" title="It came in as 180 kg of everything">A worker scans the bin and logs the pickup, even with no signal. At the gate the load goes on the scale, and what was guessed at the bin is kept beside what it really weighed.</Copy>,
    <Copy key="2" title="Sorting makes four batches of one">Each pile is weighed and becomes a batch of its own, still tied to the load it came from. The {REJECTED} kg that was thrown out is written down too.</Copy>,
    <Copy key="3" title="The press takes its share">{SORTED.PET} kg of PET goes in and {PRESSED} kg comes out. CircuLens has learned what PET normally loses here. If far more goes missing, the batch cannot be sold until someone looks into it.</Copy>,
    <Copy key="4" title="Strapped, signed and sold">At the sale, the whole history is signed with the plant’s own key. The tag on the bale opens its passport, and any browser can check it without an account.</Copy>,
  ]
  return (
    <Public>
      {live ? <Story steps={steps} fail={() => setLive(false)} /> : <Stills steps={steps} />}

      <section className="on-bottle bg-bottle text-on-bottle">
        <div className="gutter grid gap-x-16 gap-y-14 py-16 lg:grid-cols-2 lg:py-24">
          <div>
            <h2 className="num num-xl whitespace-normal!">What the seal proves</h2>
            <p className="mt-6 max-w-[52ch] text-lg">That this plant signed the history, and that nobody has changed a weight, a date or a name in it since. Every step carries a fingerprint of the one before, so a missing or altered step breaks the chain in front of you.</p>
          </div>
          <div>
            <h2 className="num num-xl whitespace-normal!">What it cannot prove</h2>
            <p className="mt-6 max-w-[52ch] text-lg">That a weight was true when someone typed it. No ledger can. So CircuLens compares each reading with what the plant normally sees, and asks about the ones that do not add up.</p>
          </div>
        </div>
      </section>

      <section className="gutter grid items-center gap-x-16 gap-y-8 py-16 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:py-24">
        <div>
          <h2 className="head text-[clamp(2.125rem,3.6vw,3.25rem)]">Like this batch, which lost too much</h2>
          <p className="mt-4 max-w-[46ch] text-lg text-muted">An example of what the plant manager sees. The green part is what PET normally loses. The red part needs a reason.</p>
        </div>
        <Evidence flag={EXAMPLE} />
      </section>

      <Check />
      <footer className="gutter flex flex-wrap items-baseline justify-between gap-x-10 gap-y-3 border-t border-line py-8 text-muted">
        <p className="max-w-[60ch]">The bale and its weights on this page are a worked example.{demo && ' The demo plant, its people and all of its records are simulated.'}</p>
        <Link to="/login" className="link flex min-h-11 items-center">{demo ? 'Open the demo plant' : 'Sign in'}</Link>
      </footer>
    </Public>
  )
}

const Copy = ({ title, children }: { title: string; children: ReactNode }) => (
  <>
    <h2 className="num whitespace-normal! text-[clamp(2.4rem,5vw,5rem)]">{title}</h2>
    <p className="mt-4 max-w-[40ch] lg:mt-6 lg:text-lg">{children}</p>
  </>
)

const Weight = ({ step }: { step: number }) => {
  const { bar, says } = STEPS[step]!
  return (
    <div className="gutter pb-4 lg:pb-7">
      <p className="mb-2.5 flex items-end gap-3 lg:mb-3"><span className="num text-[2.1rem] lg:text-[3.25rem]">{kg(bar.reduce((t, p) => t + (p.kind === 'material' ? p.kg : 0), 0))}<small>kg</small></span><span className="text-sm leading-tight lg:text-base">{says.replace(/^\d+ kg,? (of )?/, '')}</span></p>
      <MassBar scale={LOAD} parts={bar} height={34} sealed={step === 0 || step === 4} label={says} />
    </div>
  )
}

/** The scene stays put while the copy scrolls. Each move happens between two pieces of copy, never behind one. */
function Story({ steps, fail }: { steps: ReactNode[]; fail: () => void }) {
  const track = useRef<HTMLDivElement>(null), stage = useRef<HTMLDivElement>(null), canvas = useRef<HTMLCanvasElement>(null)
  const [step, setStep] = useState(0), [ready, setReady] = useState(false)
  const dark = useDark()
  const onFail = useRef(fail)
  useLayoutEffect(() => { onFail.current = fail })

  useEffect(() => {
    const box = stage.current!, el = canvas.current!, sections = [...track.current!.querySelectorAll<HTMLElement>('[data-step]')]
    let scene: BaleScene | undefined, stopped = false, frame = 0, seen = true
    let at = -1, last = 0, slow = 0, ratio = Math.min(devicePixelRatio, 1.5), swing = 0, speed = 0, turn = 0, aim = 0

    const target = () => {
      // A step is held for as long as its copy is pinned, and the next move fills the rest of the way.
      const line = innerWidth >= 1024 ? 0 : box.offsetHeight
      for (let i = 0; i < sections.length - 1; i++) {
        const copy = sections[i]!.firstElementChild as HTMLElement, from = sections[i]!.getBoundingClientRect()
        const hold = from.height - copy.offsetHeight, moved = line - from.top - hold * 0.85
        if (moved < copy.offsetHeight + hold * 0.15) return i + Math.max(0, moved / (copy.offsetHeight + hold * 0.15))
      }
      return sections.length - 1
    }
    const size = () => {
      const wide = innerWidth >= 1024
      scene?.resize(box.clientWidth, box.clientHeight, ratio, wide ? { x: 0.68, y: 0.44, room: 0.6, roomH: 0.8 } : { x: 0.5, y: 0.43, room: 0.92, roomH: 0.72 })
    }
    const tick = (now: number) => {
      frame = 0
      if (!scene || !seen || document.hidden) { last = 0; return }
      const dt = last ? Math.min((now - last) / 1000, 0.05) : 1 / 60, goal = target()
      if (last && ratio > 1) { slow = now - last > 30 ? slow + 1 : Math.max(0, slow - 1); if (slow > 12) { ratio = 1; slow = 0; size() } }
      last = now
      const before = at
      at = at < 0 ? goal : at + (goal - at) * (1 - Math.exp(-dt * 8))
      if (Math.abs(goal - at) < 0.0008) at = goal
      // The tag is a pendulum: it is pushed by the bale moving and settles on its own.
      speed += (-swing * 60 - speed * 2.6) * dt + (before < 0 ? 1.1 : (at - before) * 9); swing += speed * dt
      turn += (aim - turn) * (1 - Math.exp(-dt * 5))
      scene.render(at, swing, turn); setStep(Math.min(4, Math.round(at)))
      if (at !== goal || Math.abs(speed) + Math.abs(swing) > 0.004 || Math.abs(aim - turn) > 0.0005) frame = requestAnimationFrame(tick); else last = 0
    }
    const wake = () => { if (!frame) frame = requestAnimationFrame(tick) }
    const point = (e: PointerEvent) => { if (e.pointerType === 'mouse') { aim = (e.clientX / innerWidth - 0.6) * 0.16; wake() } }
    const lose = (e: Event) => { e.preventDefault(); onFail.current() }
    const resized = new ResizeObserver(() => { size(); wake() }), visible = new IntersectionObserver(([entry]) => { seen = entry!.isIntersecting; if (seen) wake() })

    import('./scene').then(({ createScene }) => stopped ? undefined : createScene(el, { kg: String(PRESSED), dark })).then((made) => {
      if (!made) return
      if (stopped) return made.dispose()
      scene = made; size(); at = -1; tick(performance.now()); setReady(true)
      resized.observe(box); visible.observe(box)
      addEventListener('scroll', wake, { passive: true }); addEventListener('pointermove', point, { passive: true }); document.addEventListener('visibilitychange', wake); el.addEventListener('webglcontextlost', lose)
    }).catch(() => { if (!stopped) onFail.current() })
    return () => {
      stopped = true; cancelAnimationFrame(frame); resized.disconnect(); visible.disconnect()
      removeEventListener('scroll', wake); removeEventListener('pointermove', point); document.removeEventListener('visibilitychange', wake); el.removeEventListener('webglcontextlost', lose)
      scene?.dispose()
    }
  }, [dark])

  return (
    <div ref={track} className="relative">
      <div ref={stage} className="sticky top-0 z-10 h-[56svh] overflow-hidden bg-steel max-lg:border-b max-lg:border-line lg:h-dvh">
        <img src="/bale/sealed.webp" alt="" fetchPriority="high" width={1200} height={800} className={`absolute left-1/2 top-[43%] w-[102%] max-w-none -translate-x-1/2 -translate-y-1/2 transition-opacity duration-500 lg:left-[68%] lg:top-[44%] lg:w-[66.7%] ${ready ? 'opacity-0' : ''}`} />
        <canvas key={String(dark)} ref={canvas} aria-hidden className={`absolute inset-0 size-full transition-opacity duration-500 ${ready ? '' : 'opacity-0'}`} />
        <div className="absolute inset-x-0 bottom-0 lg:hidden"><Weight step={step} /></div>
      </div>
      <div className="relative z-0 lg:pointer-events-none lg:z-10 lg:-mt-[100dvh]">
        {steps.map((copy, i) => (
          <section key={i} data-step={i} className="h-[92svh] last:h-[52svh] lg:h-[185dvh] lg:last:h-[130dvh]">
            <div className="gutter flex min-h-[40svh] flex-col justify-start pb-6 pt-6 lg:sticky lg:top-0 lg:h-dvh lg:justify-center lg:pb-36 lg:pt-0 max-lg:sticky max-lg:top-[56svh]">
              <div className="max-w-[min(100%,40rem)] lg:pointer-events-auto lg:w-[35%] xl:w-[42%]">{copy}</div>
            </div>
          </section>
        ))}
      </div>
      {/* Its own opaque strip, so copy arriving from below passes behind it. */}
      <div className="sticky bottom-0 z-20 bg-steel pt-2 max-lg:hidden"><Weight step={step} /></div>
    </div>
  )
}

/** The same story as pictures, for reduced motion, data saving and browsers without WebGL. */
function Stills({ steps }: { steps: ReactNode[] }) {
  return (
    <div>
      {steps.map((copy, i) => (
        <section key={i} className="border-b border-line">
          <div className="gutter grid items-center gap-x-10 gap-y-4 py-10 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
            <div>{copy}</div>
            <img src={`/bale/${STEPS[i]!.still}.webp`} alt="" loading={i ? 'lazy' : 'eager'} width={1200} height={800} className="w-full" />
          </div>
          <Weight step={i} />
        </section>
      ))}
    </div>
  )
}

const SHAPE = /^B-\d{8}-[A-Z0-9]{4}$/
function Check() {
  const navigate = useNavigate()
  const [error, setError] = useState<string | null>(null)
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const id = String(new FormData(event.currentTarget).get('batch')).trim().toUpperCase()
    if (SHAPE.test(id)) navigate(`/passport/${id}`); else setError('A batch number starts with B, then a date and four characters.')
  }
  return (
    <section className="border-t-4 border-ink bg-plate">
      <form onSubmit={submit} noValidate className="gutter grid items-end gap-x-16 gap-y-6 py-14 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.6fr)] lg:py-20">
        <h2 className="num num-xl whitespace-normal!">Holding a bale?</h2>
        <div className="grid items-end gap-4 sm:grid-cols-[1fr_auto]">
          <Field label="Batch number on its tag" error={error}>
            {(c) => <input {...c} name="batch" onChange={() => setError(null)} autoCapitalize="characters" autoComplete="off" spellCheck={false} className="input input-kg uppercase text-[clamp(1.4rem,3vw,2.4rem)]!" />}
          </Field>
          <Button type="submit" className={error ? 'sm:mb-7' : ''}>Check its passport</Button>
        </div>
      </form>
    </section>
  )
}
