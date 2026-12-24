import { useQuery } from '@tanstack/react-query'
import { useMemo, useState, useSyncExternalStore } from 'react'
import { Link, useSearchParams } from 'react-router'
import { call, type S, useApi } from '../api/client'
import { ago, change, co2e, kg, materialColor, pct, plural } from '../lib/format'
import { type Block, layoutFlow, type Ribbon, materialPath, totals, vendorPath } from '../lib/flow'
import { useWidth } from '../lib/useSize'
import { Empty, Failed, Loading } from '../ui/kit'

const PERIODS = [7, 30, 90] as const

export default function Overview() {
  const [params, setParams] = useSearchParams()
  const asked = Number(params.get('days'))
  const days = PERIODS.find((d) => d === asked) ?? 30
  const overview = useApi('/api/overview', { query: { days } }, { keep: true, refetchInterval: 60_000 })
  const data = overview.data

  return (
    <div className={overview.isPlaceholderData ? 'opacity-60 transition-opacity' : 'transition-opacity'}>
      <h1 className="sr-only">Material flow</h1>
      {overview.isError && !data ? <div className="gutter py-10"><Failed error={overview.error} retry={() => overview.refetch()} /></div>
        : !data ? <div className="gutter py-10"><Loading rows={7} label="Loading the material flow" /></div>
          : <>
              <FlowMap data={data} days={days} setDays={(d) => setParams({ days: String(d) }, { replace: true })} />
              <Waiting items={data.attention} />
              <Departures data={data} days={days} />
              {data.flow_links.length > 0 && <FlowTable data={data} />}
            </>}
    </div>
  )
}

function FlowMap({ data, days, setDays }: { data: S['Overview']; days: number; setDays: (d: number) => void }) {
  const [ref, width] = useWidth<HTMLDivElement>()
  const tall = useSyncExternalStore((l) => { addEventListener('resize', l); return () => removeEventListener('resize', l) }, () => innerHeight)
  const [hover, setHover] = useState<string | null>(null)
  const [pinned, setPinned] = useState<string | null>(null)
  const nodes = data.flow_nodes
  const active = [hover, pinned].find((id) => id && nodes.some((n) => n.id === id)) ?? null
  const compact = width < 768
  const layout = useMemo(() => width ? layoutFlow({ nodes, links: data.flow_links }, width, compact
    ? { compact, body: 600, tail: 190, gap: 36 }
    // Sized so that loss, the last figure, still lands above the fold on a 900 px screen.
    : { compact, body: Math.max(430, Math.min(700, tall - 420)), tail: 138, gap: 26 }) : null, [nodes, data.flow_links, width, compact, tall])

  const vendorId = active?.startsWith('v:') ? active.slice(2) : null
  const vendor = useQuery({
    queryKey: ['vendor-flow', vendorId, days, data.generated_at],
    enabled: vendorId !== null,
    staleTime: Infinity,
    queryFn: async () => {
      const rows: S['BatchRow'][] = []
      for (;;) {
        const page = await call('get', '/api/batches', { query: { vendor_id: vendorId, limit: 100, offset: rows.length } })
        rows.push(...page.items)
        if (rows.length >= page.total || page.items.length === 0) break
      }
      return vendorPath(vendorId!, rows, new Date(data.generated_at).getTime() - days * 86_400_000)
    },
  })
  const path = active === null ? null : vendorId ? vendor.data ?? null : materialPath(data.flow_links, active)
  const shown = totals(path ?? data.flow_links)
  const who = path ? nodes.find((n) => n.id === active)?.label : null
  const compare = change(data.received_kg.value, data.received_kg.previous)

  const isolated = useMemo(() => {
    if (!path) return null
    const map = new Map<string, number>()
    for (const l of path) {
      const key = `${l.source}|${l.target.startsWith('x:') ? 'x:lost' : l.target}`
      map.set(key, (map.get(key) ?? 0) + l.kg)
    }
    return map
  }, [path])

  if (totals(data.flow_links).received === 0) {
    return (
      <div className="gutter py-10">
        <Period days={days} setDays={setDays} />
        <p className="num num-hero mt-8 text-muted">0<small>kg</small></p>
        <div className="mt-6"><Empty title={`Nothing has come through the gate in ${days} days`}>
          <p>Weigh in a load and it will appear here as a band as wide as it is heavy. <Link className="link" to="/intake">Weigh in a load</Link></p>
        </Empty></div>
      </div>
    )
  }

  const paint = (kind: Ribbon['kind'], layer: 'base' | 'lit') => layout?.ribbons.filter((r) => r.kind === kind).map((r) => {
    const kgs = layer === 'lit' ? isolated?.get(r.key) ?? 0 : r.kg
    if (!kgs) return null
    // Scrap is grey until the plant knows what it is; sorted material takes the colour it became.
    const material = materialColor((r.kind === 'sold' || (r.kind === 'in' && layer === 'lit') ? r.target : r.source).slice(2))
    const w = Math.max(r.width * Math.min(kgs / r.kg, 1), 1)
    const stroke = kind === 'lost' ? 'url(#loss-hatch)' : kind === 'in' && layer === 'base' ? 'var(--muted)' : kind === 'stock' ? `color-mix(in oklab, ${material} 42%, var(--steel))` : material
    return (
      <g key={r.key}>
        {kind === 'sold' && layer === 'base' && <path d={r.path} strokeWidth={w + 5} stroke="var(--steel)" />}
        <path d={r.path} strokeWidth={w} stroke={stroke} strokeOpacity={kind === 'in' ? (layer === 'lit' ? 0.8 : 0.17) : 1} />
      </g>
    )
  })

  const [first] = data.attention
  return (
    <section aria-label="Material flow, in kilograms">
      <div className="gutter grid items-start gap-x-8 gap-y-5 pb-3 pt-6 md:grid-cols-[1fr_auto] lg:grid-cols-[auto_minmax(0,1fr)_auto]">
        <div aria-live="polite">
          <p className="num num-hero" data-testid="received">{kg(shown.received)}<small>kg</small></p>
          <p className="mt-2 max-w-[30ch] text-lg font-semibold leading-snug">{who ? (vendorId ? `brought in by ${who}` : `of ${who === 'Mixed' ? 'mixed scrap' : who} came in`) : 'came through the gate'}
            {!who && compare && <span className="font-normal text-muted">, {compare} the {days} days before</span>}</p>
        </div>
        <div className="min-w-0 justify-self-center max-lg:w-full max-lg:justify-self-start md:max-lg:order-1 md:max-lg:col-span-2 lg:max-w-[27rem]">
          <Period days={days} setDays={setDays} />
          {first && (
            <Link to={first.link} className="group mt-3 block bg-strap p-4 pt-5 text-on-strap" style={{ boxShadow: 'inset 0 4px 0 var(--strap-deep), inset 0 -4px 0 var(--strap-deep)' }}>
              <span className="head block text-xl">{first.title}</span>
              <span className="mt-1 block leading-snug">{first.detail.split(/(?<=[a-z]\.) /)[0]}</span>
              <span className="mt-1.5 inline-block font-bold underline decoration-2 underline-offset-4">{VERB[first.kind]}</span>
            </Link>
          )}
        </div>
        <div className="text-end max-md:hidden">
          <p className="num num-hero" data-testid="sold">{kg(shown.sold)}<small>kg</small></p>
          <p className="mt-2 ms-auto max-w-[30ch] text-lg font-semibold leading-snug">of it sold so far<span className="font-normal text-muted">, {pct((shown.sold / Math.max(shown.received, 0.1)) * 100)} by weight</span></p>
        </div>
      </div>

      <div ref={ref} className="relative overflow-hidden" style={{ height: layout?.height ?? 620 }} onMouseLeave={() => setHover(null)}>
        {layout && (
          <>
            <svg aria-hidden width={width} height={layout.height} className="absolute inset-0">
              <defs>
                <pattern id="loss-hatch" width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                  <rect width="8" height="8" fill="var(--loss-wash)" /><rect width="2.6" height="8" fill="var(--loss)" />
                </pattern>
              </defs>
              {(['base', 'lit'] as const).map((layer) => (layer === 'base' || isolated) && (
                <g key={layer} fill="none" style={{ opacity: layer === 'base' && isolated ? 0.17 : 1, transition: 'opacity 160ms' }}>
                  {paint('in', layer)}{paint('lost', layer)}{paint('stock', layer)}{paint('sold', layer)}
                </g>
              ))}
              {layout.stubs.map((s) => <rect key={s.material} x={s.x} y={s.y} width={4} height={s.h} fill="var(--ink)" opacity={isolated && !isolated.has(`${s.material}|i:stock`) ? 0.2 : 1} />)}
              {layout.blocks.map((b) => (
                <rect key={b.id} x={b.column === 2 ? b.x - 8 : b.column === 1 && !compact ? b.x - 5 : 0} y={b.y} width={b.column === 1 ? 10 : 8} height={b.h}
                  fill={b.kind === 'vendor' ? 'var(--ink)' : materialColor(b.id.slice(2))} opacity={path && active !== b.id && !path.some((l) => l.source === b.id || l.target === b.id) ? 0.25 : 1} />
              ))}
            </svg>

            {layout.blocks.map((b) => <Tag key={b.id} b={b} compact={compact} width={width} active={active} path={path}
              hover={(on) => setHover(on ? b.id : null)} pin={() => setPinned(pinned === b.id ? null : b.id)} pinned={pinned === b.id} />)}

            <div className="absolute" style={{ left: compact ? 16 : layout.midX - 5, top: layout.bottom + (compact ? 96 : 26), maxWidth: layout.chute ? layout.chute.x - layout.midX - (compact ? 20 : 4) : undefined }}>
              <p className={`num ${compact ? 'num-md' : 'num-lg'}`}>{kg(shown.stock)}<small>kg</small></p>
              {/* The swatch is a key: this is what a pale band that stops short means. */}
              <p className="mt-1.5 leading-tight"><span aria-hidden className="me-2 inline-block h-3.5 w-7 border-e-4 border-ink align-[-2px]" style={{ background: 'color-mix(in oklab, var(--m-pet) 42%, var(--steel))' }} />still in the plant</p>
            </div>
            {layout.chute && (
              <div className="absolute whitespace-nowrap text-loss" style={{ left: layout.chute.x + layout.chute.width + (compact ? 12 : 24), top: layout.bottom + 26 }}>
                <p className="num num-xl" data-testid="lost">{kg(shown.lost)}<small>kg</small></p>
                <p className="mt-1.5 whitespace-normal text-lg font-semibold leading-snug">lost on the way<span className="font-normal text-muted">, {pct((shown.lost / Math.max(shown.received, 0.1)) * 100)}{!compact && ' by weight'}</span></p>
              </div>
            )}
            <div className="absolute left-4 md:hidden" style={{ top: layout.bottom + 20 }}>
              <p className="num num-lg">{kg(shown.sold)}<small>kg</small></p><p className="mt-1 leading-tight">sold so far</p>
            </div>
            {!compact && (
              <p className="gutter absolute left-0 text-muted" style={{ top: layout.bottom + 34, maxWidth: `min(36ch, ${layout.midX - 16}px)` }}>
                {pinned ? <button type="button" className="link min-h-11 text-ink" onClick={() => setPinned(null)}>Show the whole plant again</button> : 'Point at a vendor or a material to follow it through. Click to keep it.'}
              </p>
            )}
          </>
        )}
      </div>
    </section>
  )
}

/** What left in the window, which is not the same set of loads as the flow above it. */
function Departures({ data, days }: { data: S['Overview']; days: number }) {
  const carbon = co2e(data.co2e_kg.value)
  const compare = change(data.dispatched_kg.value, data.dispatched_kg.previous)
  if (!data.dispatched_kg.value && !data.dispatched_kg.previous) return null
  return (
    <section aria-labelledby="left-gate" className="on-bottle bg-bottle text-on-bottle">
      <div className="gutter grid gap-x-12 gap-y-6 py-10 lg:grid-cols-[auto_1fr_auto]">
        <h2 id="left-gate" className="head max-w-[12ch] text-2xl">Out of the gate in {days} days</h2>
        <p className="max-w-[58ch] text-lg text-on-bottle-muted"><strong className="text-on-bottle">{kg(data.dispatched_kg.value)} kg left on trucks</strong>{compare && `, ${compare} the ${days} days before`}. This counts loads that arrived earlier and were sold now, so it differs from the flow above.
          {data.recovery_pct.value > 0 && ` Processing kept ${pct(data.recovery_pct.value)} of what was fed in${data.recovery_pct.previous ? `, against ${pct(data.recovery_pct.previous)} before` : ''}.`}</p>
        <p className="lg:text-end"><span className="num num-xl">{carbon.value}<small>{carbon.unit}</small></span><span className="mt-2 block">of CO₂e avoided against new material</span></p>
      </div>
    </section>
  )
}

function FlowTable({ data }: { data: S['Overview'] }) {
  return (
      <details className="gutter pb-4 text-sm">
        <summary className="inline-block min-h-11 py-3 font-semibold underline underline-offset-4">Read the flow as a table</summary>
        <div className="overflow-x-auto pb-4"><table className="data max-w-3xl text-base">
          <thead><tr><th>From</th><th>To</th><th className="r">Weight</th></tr></thead>
          <tbody>{data.flow_links.map((l) => <tr key={l.source + l.target}><td>{data.flow_nodes.find((n) => n.id === l.source)?.label}</td><td>{data.flow_nodes.find((n) => n.id === l.target)?.label}{l.target.startsWith('m:') && ' as it arrived'}</td><td className="r">{kg(l.kg)} kg</td></tr>)}</tbody>
        </table></div>
      </details>
  )
}

function Tag({ b, compact, width, active, path, hover, pin, pinned }: {
  b: Block; compact: boolean; width: number; active: string | null; path: S['FlowLink'][] | null; hover: (on: boolean) => void; pin: () => void; pinned: boolean
}) {
  const part = path && path.filter((l) => (b.kind === 'vendor' || (b.kind === 'material' && !path.some((x) => x.target === b.id)) ? l.source === b.id : l.target === b.id)).reduce((t, l) => t + l.kg, 0)
  const value = part ?? b.kg
  const dim = path !== null && !part && active !== b.id
  const end = b.column === 2
  const name = width < 360 ? b.label.replace(/ sold$/, '') : b.label
  const text = (
    <><span className="font-semibold">{name}</span> <span className="num text-xl leading-none">{kg(value)}</span></>
  )
  const style = {
    top: b.y - 25, height: b.h + 27, opacity: dim ? 0.35 : 1,
    ...(end ? { right: compact ? 16 : 'clamp(1rem, 3.2vw, 3rem)' } : { left: b.column === 1 && !compact ? b.x - 5 : compact ? 16 : 'clamp(1rem, 3.2vw, 3rem)' }),
    maxWidth: compact ? width * 0.46 : 300,
  }
  const cls = 'halo absolute flex items-start gap-2 whitespace-nowrap text-base leading-6 transition-opacity'
  // Bands from mixed scrap cross in front of these words, so the words bring their own ground.
  if (end) return <p className={cls} style={style}><span className="flex h-[23px] items-baseline gap-2 bg-steel ps-1.5">{text}</span></p>
  return (
    <button type="button" aria-pressed={pinned} aria-label={`${b.label}, ${kg(b.kg)} kg. Show only this path`} className={cls} style={style}
      onMouseEnter={() => hover(true)} onFocus={() => hover(true)} onBlur={() => hover(false)} onClick={pin}>
      <span className={`flex items-baseline gap-2 ${pinned ? 'bg-ink px-1.5 text-steel' : ''}`}>{text}</span>
    </button>
  )
}

function Period({ days, setDays }: { days: number; setDays: (d: number) => void }) {
  return (
    <fieldset className="flex items-center">
      <legend className="sr-only">Period</legend>
      <span aria-hidden className="me-2 text-muted">Last</span>
      {PERIODS.map((d) => (
        <label key={d} className="relative grid min-h-11 cursor-pointer place-items-center px-3 font-semibold has-checked:bg-ink has-checked:text-steel has-focus-visible:outline-3 has-focus-visible:outline-offset-2">
          <input type="radio" name="days" value={d} checked={d === days} onChange={() => setDays(d)} className="absolute inset-0 cursor-pointer opacity-0" />{d} days
        </label>
      ))}
    </fieldset>
  )
}

const VERB: Record<S['AttentionItem']['kind'], string> = { flag: 'Check it', arrival: 'Weigh it in', request: 'Answer', ready: 'Find a buyer' }
/** The first item is strapped into the top of the page; the rest queue here. */
function Waiting({ items }: { items: S['AttentionItem'][] }) {
  const rest = items.slice(1)
  if (!items.length) return <div className="gutter border-t-4 border-ink py-6"><h2 className="head text-xl">Nothing is waiting for you</h2><p className="text-muted">No open flags, arrivals or buyer requests.</p></div>
  if (!rest.length) return null
  return (
    <section aria-labelledby="waiting" className="gutter border-t-4 border-ink pb-8 pt-6">
      <h2 id="waiting" className="head text-2xl">{plural(rest.length, 'more thing')} waiting for you</h2>
      <ul className="ruled mt-3 border-t-0!">
        {rest.map((item) => (
          <li key={item.kind + item.link + item.title}>
            <Link to={item.link} className="group grid gap-x-10 gap-y-1 py-4 lg:grid-cols-[1fr_1fr_7rem_7rem]">
              <span className="text-lg font-semibold leading-snug">{item.title}</span>
              <span className="text-muted">{item.detail}</span>
              <span className="text-muted lg:text-end">{ago(item.at)}</span>
              <span className="font-semibold underline underline-offset-4 group-hover:decoration-2 lg:text-end">{VERB[item.kind]}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
