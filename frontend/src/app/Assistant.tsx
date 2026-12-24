import { useQueryClient } from '@tanstack/react-query'
import { ArrowUp, Mic, Square } from 'lucide-react'
import { type FormEvent, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link } from 'react-router'
import { type S, useApi, useSend } from '../api/client'
import { Button, Empty, Failed, FormError, Loading } from '../ui/kit'
import { useFrameCopy } from '../worker/copy'
import { useUser } from './session'

type Turn = S['TurnOut']
const TRY = {
  manager: ['Rajan se 250 kilo botal kharida', 'Which vendor lost the most last month?', 'What will 500 kg of HDPE from Mehta give?', 'What is lying in the plant right now?'],
  worker: ['Picked up 40 kg PET from BIN-042', 'BIN-064 se 90 kg kachra uthaya', 'बिन 42 से 40 किलो बोतल उठाया'],
}

/* The browser's own speech recognition. Chrome, Edge and Safari have it; elsewhere the button is not shown. */
type Recognition = { lang: string; interimResults: boolean; start(): void; stop(): void; onresult: ((e: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null }
const Speech = (() => {
  const w = window as unknown as Record<string, (new () => Recognition) | undefined>
  return w.SpeechRecognition ?? w.webkitSpeechRecognition
})()
const VOICES = [['en-IN', 'English'], ['hi-IN', 'हिन्दी'], ['mr-IN', 'मराठी']] as const

export default function Assistant({ close }: { close: () => void }) {
  const user = useUser()
  const { lang, t } = useFrameCopy(user.role === 'worker')
  const client = useQueryClient()
  const history = useApi('/api/assistant')
  const send = useSend('post', '/api/assistant')
  const [text, setText] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const [spoken, setSpoken] = useState(false)
  const end = useRef<HTMLDivElement>(null)
  const turns = history.data ?? []

  useLayoutEffect(() => { end.current?.scrollIntoView({ block: 'end' }) }, [turns.length, asked])

  function say(words: string, voice = false) {
    if (!words.trim() || send.isPending) return
    setAsked(words); setText(''); setSpoken(false)
    send.mutate({ body: { text: words.trim(), channel: voice ? 'VOICE' : 'WEBCHAT' } }, {
      onSuccess: (turn) => client.setQueryData<Turn[]>(['/api/assistant', null, null], (old) => [...(old ?? []).filter((t) => t.id !== turn.id), turn]),
      onError: () => setText(words),
      onSettled: () => setAsked(null),
    })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-4" tabIndex={0} role="log" aria-label="Conversation">
        {history.isPending ? <Loading /> : history.isError ? <Failed error={history.error} retry={() => history.refetch()} /> : (
          <>
            {turns.length === 0 && !asked && (
              <div lang={lang}><Empty title={t.sayIt}>
                {user.role === 'manager' ? 'Record a purchase, a processing result or a sale, or ask about your records. English, Hindi, Marathi or a mix. Nothing is saved until you confirm it.' : t.sayHelp}
              </Empty></div>
            )}
            <ol className="grid gap-7 pt-2">
              {turns.map((turn, i) => <Exchange key={turn.id} turn={turn} last={i === turns.length - 1} close={close} />)}
              {asked && <li><Said>{asked}</Said><p role="status" lang={lang} className="mt-3 text-muted">{t.reading}<span aria-hidden>…</span></p></li>}
            </ol>
          </>
        )}
        <div ref={end} />
      </div>

      <div className="border-t border-line px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3">
        <FormError error={send.error} />
        {turns.length < 3 && !text && !asked && (
          <ul aria-label="Examples" className="mb-3 grid gap-1">
            {TRY[user.role === 'worker' ? 'worker' : 'manager'].map((example) => <li key={example}><button type="button" onClick={() => setText(example)} className="link min-h-9 text-start font-normal!">{example}</button></li>)}
          </ul>
        )}
        <form onSubmit={(e: FormEvent) => { e.preventDefault(); say(text, spoken) }} className="flex items-end gap-2">
          <label className="flex-1"><span lang={lang} className="sr-only">{t.message}</span>
            <textarea rows={2} maxLength={1000} value={text} autoFocus onChange={(e) => { setText(e.target.value); setSpoken(false) }} className="input block resize-none"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); say(text, spoken) } }} />
          </label>
          <Button type="submit" kind="strap" lang={lang} aria-label={t.send} disabled={!text.trim() || send.isPending} className="size-14 px-0!"><ArrowUp aria-hidden /></Button>
        </form>
        {Speech && <Voice heard={(words) => { setText(words); setSpoken(true) }} />}
      </div>
    </div>
  )
}

function Voice({ heard }: { heard: (text: string) => void }) {
  const { lang: shown, t } = useFrameCopy(useUser().role === 'worker')
  const [lang, setLang] = useState<string>(localStorage.getItem('voice-lang') ?? `${shown}-IN`)
  const [on, setOn] = useState(false)
  const [problem, setProblem] = useState('')
  const active = useRef<Recognition>(null)
  useEffect(() => () => active.current?.stop(), [])
  function toggle() {
    if (on) { active.current?.stop(); return }
    if (!Speech) return
    const r = new Speech()
    active.current = r
    r.lang = lang; r.interimResults = true
    r.onresult = (e) => heard(Array.from(e.results, (part) => part[0]?.transcript ?? '').join(''))
    r.onerror = (e) => setProblem(e.error === 'not-allowed' ? t.micOff : e.error === 'no-speech' ? t.notHeard : t.speechOff)
    r.onend = () => setOn(false)
    setProblem(''); setOn(true); r.start()
  }
  return (
    <div lang={shown} className="mt-2 flex flex-wrap items-center gap-2">
      <Button onClick={toggle} aria-pressed={on} className={on ? 'bg-loss! text-steel!' : ''}>{on ? <Square aria-hidden className="size-4" /> : <Mic aria-hidden className="size-5" />}{on ? t.stop : t.speak}</Button>
      <label className="flex items-center gap-2"><span className="sr-only">{t.speakIn}</span>
        <select value={lang} disabled={on} onChange={(e) => { setLang(e.target.value); localStorage.setItem('voice-lang', e.target.value) }} className="input w-auto">{VOICES.map(([code, name]) => <option key={code} value={code}>{name}</option>)}</select>
      </label>
      <p role="status" className="text-sm text-muted">{problem || (on ? t.listening : t.whoHears)}</p>
    </div>
  )
}

const Said = ({ children }: { children: string }) => <p className="ms-10 justify-self-end bg-bottle px-4 py-2.5 text-on-bottle [overflow-wrap:anywhere]">{children}</p>

function Exchange({ turn, last, close }: { turn: Turn; last: boolean; close: () => void }) {
  const confirm = useSend('post', '/api/assistant/{turn_id}/confirm')
  const cancel = useSend('post', '/api/assistant/{turn_id}/cancel')
  const { lang, t } = useFrameCopy(useUser().role === 'worker')
  const { reply } = turn
  const path = { turn_id: turn.id }
  const open = reply.kind === 'draft' && turn.draft_status === 'PENDING'
  const busy = confirm.isPending || cancel.isPending
  return (
    <li className="grid">
      {turn.reader !== 'confirmation' && <Said>{turn.text}</Said>}
      {reply.kind === 'draft' ? (
        /* A draft is a weighbridge slip that has not been stamped yet. */
        <section aria-label="Draft" className={`mt-3 bg-plate ${open ? 'border-s-6 border-strap' : 'opacity-75'}`}>
          <p className="head px-4 pb-3 pt-4 text-xl leading-tight!">{reply.text}</p>
          <dl className="px-4">{reply.fields?.map((f) => (
            <div key={f.key} className="flex justify-between gap-4 border-t border-line py-2"><dt className="text-muted">{f.label}</dt><dd className="text-end font-semibold">{f.value}</dd></div>))}
          </dl>
          <div lang={lang} className="px-4 pb-4 pt-3">
            {open ? <>
              <div className="flex gap-2">
                <Button kind="strap" pending={confirm.isPending} disabled={busy} onClick={() => confirm.mutate({ path })}>{t.record}</Button>
                <Button kind="quiet" pending={cancel.isPending} disabled={busy} onClick={() => cancel.mutate({ path })}>{t.discard}</Button>
              </div>
              <div className="mt-2"><FormError error={confirm.error ?? cancel.error} /></div>
            </> : <p className="font-semibold text-muted">{turn.draft_status === 'DONE' ? t.recorded : t.discarded}</p>}
          </div>
        </section>
      ) : (
        <div role={last ? 'status' : undefined} className={`mt-3 max-w-prose ${reply.kind === 'done' ? 'border-s-6 border-strap ps-4 font-semibold' : ''}`}>
          <p className={reply.kind === 'answer' && !reply.rows?.length ? 'text-lg' : ''}>{reply.text}</p>
          {!!reply.rows?.length && (
            <table className="data mt-3">
              <thead><tr>{reply.columns?.map((c, i) => <th key={c} className={i ? 'r' : ''}>{c}</th>)}</tr></thead>
              <tbody>{reply.rows.map((row, i) => <tr key={i}>{row.map((cell, j) => <td key={j} className={j ? 'r' : 'font-semibold'}>{cell}</td>)}</tr>)}</tbody>
            </table>
          )}
          {reply.link && <Link to={reply.link} onClick={close} className="link mt-1 inline-flex min-h-11 items-center">Open it</Link>}
        </div>
      )}
    </li>
  )
}
