import { type FormEvent, type Ref, useState } from 'react'
import { type S, useSend } from '../../api/client'
import { useLocked } from '../../app/session'
import { dateTime } from '../../lib/format'
import { Evidence } from '../../ui/Evidence'
import { Button, Field, fieldError, FormError, useToast } from '../../ui/kit'

export const severityWord: Record<S['Severity'], string> = { HIGH: 'Serious', MEDIUM: 'Worth checking', LOW: 'Minor' }
type Verdict = S['ReviewIn']['status']

export function ReviewForm({ flag, onDone, noteRef, verdict, setVerdict }: {
  flag: S['AnomalyOut']; onDone?: () => void; noteRef?: Ref<HTMLTextAreaElement>; verdict?: Verdict | null; setVerdict?: (v: Verdict) => void
}) {
  const send = useSend('post', '/api/anomalies/{anomaly_id}/review')
  const toast = useToast()
  const locked = useLocked()
  const [own, setOwn] = useState<Verdict | null>(null)
  const [missing, setMissing] = useState(false)
  const chosen = verdict !== undefined ? verdict : own
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!chosen) return setMissing(true)
    const note = String(new FormData(event.currentTarget).get('note'))
    send.mutate({ path: { anomaly_id: flag.id }, body: { status: chosen, note } }, {
      onSuccess: () => { toast(chosen === 'CONFIRMED' ? 'Recorded as a real problem' : 'Recorded as a false alarm'); onDone?.() },
    })
  }
  return (
    <form onSubmit={submit} className="grid content-start gap-3">
      <fieldset>
        <legend className="mb-1.5 font-semibold">What did you find?</legend>
        <div className="grid grid-cols-2 border-2 border-ink">
          {([['CONFIRMED', 'Real problem'], ['DISMISSED', 'False alarm']] as const).map(([value, text]) => (
            <label key={value} className="relative grid min-h-11 cursor-pointer place-items-center px-2 text-center font-semibold not-first:border-s-2 not-first:border-ink has-checked:bg-ink has-checked:text-steel has-focus-visible:outline-3 has-focus-visible:outline-offset-2">
              <input type="radio" name={`verdict-${flag.id}`} checked={chosen === value} onChange={() => { (setVerdict ?? setOwn)(value); setMissing(false) }} className="absolute inset-0 cursor-pointer opacity-0" />{text}
            </label>
          ))}
        </div>
        {missing && !chosen && <p role="alert" className="mt-1 text-sm font-semibold text-loss">Choose what you found first.</p>}
      </fieldset>
      <Field label="What you checked" error={fieldError(send.error, 'note')} hint={locked ? 'Notes are not kept in this shared demo.' : 'Kept with the batch for good.'}>
        {(c) => <textarea {...c} ref={noteRef} name="note" required minLength={3} maxLength={500} rows={2} className="input" />}
      </Field>
      <FormError error={send.error} fields={['note']} />
      <Button type="submit" kind={noteRef ? 'strap' : 'plain'} pending={send.isPending} className="justify-self-start">Record the review</Button>
    </form>
  )
}

/** A flag shown at the step that raised it: the drawing first, then the sentence, then the review. */
export function FlagAtStep({ flag }: { flag: S['AnomalyOut'] }) {
  const open = flag.status === 'OPEN'
  return (
    <li id={`flag-${flag.id}`} className={`scroll-mt-20 border-s-8 ps-5 ${open ? 'my-6 border-loss py-3' : 'my-3 border-line py-2'}`}>
      <h3 className="flex flex-wrap items-baseline gap-x-3"><span className="head text-xl">{flag.label}</span> <span className={`font-semibold ${open ? 'text-loss' : 'text-muted'}`}>
        {open ? severityWord[flag.severity] : flag.status === 'CONFIRMED' ? 'Reviewed, a real problem' : 'Reviewed, a false alarm'}</span></h3>
      <div className={`mt-1 grid gap-x-10 gap-y-5 ${open ? 'xl:grid-cols-[1.4fr_1fr]' : ''}`}>
        <div className="min-w-0">
          {open && <Evidence flag={flag} />}
          <p className="mt-3 max-w-[62ch]">{flag.explanation}</p>
          {flag.note && <p className="mt-2 max-w-[62ch]"><q>{flag.note}</q> <span className="text-muted">{flag.reviewed_by}{flag.reviewed_at && `, ${dateTime(flag.reviewed_at)}`}</span></p>}
        </div>
        {open && <ReviewForm flag={flag} />}
      </div>
    </li>
  )
}
