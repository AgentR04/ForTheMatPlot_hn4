import { CloudUpload, WifiOff } from 'lucide-react'
import { type ReactNode, useEffect } from 'react'
import { Outlet } from 'react-router'
import { useUser } from '../app/session'
import { plural } from '../lib/format'
import { LANGS, setLang, useCopy } from './copy'
import { discard, flush, useOnline, useSending, useWaiting } from './queue'

/** Around both worker screens: language, connection, and whatever this phone still has to send. */
export default function Frame() {
  const user = useUser()
  const { lang, t } = useCopy()
  const online = useOnline(), sending = useSending()
  const mine = useWaiting().filter((i) => i.worker === user.id)
  const waiting = mine.filter((i) => !i.error)

  useEffect(() => {
    const send = () => { if (navigator.onLine) void flush(user.id) }
    send()
    addEventListener('online', send)
    const timer = setInterval(send, 30_000)  // phones often say "online" before the network works
    return () => { removeEventListener('online', send); clearInterval(timer) }
  }, [user.id])

  useEffect(() => { if (import.meta.env.PROD) void navigator.serviceWorker?.register('/sw.js') }, [])

  return (
    <div lang={lang} className="mx-auto w-full max-w-xl">
      <div role="group" aria-label={t.language} className="flex border-b border-line">
        {LANGS.map((l) => (
          <button key={l.code} type="button" lang={l.code} aria-pressed={lang === l.code} onClick={() => setLang(l.code)}
            className={`min-h-12 flex-1 font-semibold ${lang === l.code ? 'shadow-[inset_0_-4px_0_var(--ink)]' : 'text-muted'}`}>{l.name}</button>
        ))}
      </div>
      {!online && <Notice icon={<WifiOff aria-hidden className="size-5 shrink-0" />}>{t.offline}</Notice>}
      {waiting.length > 0 && (
        <Notice icon={<CloudUpload aria-hidden className="size-5 shrink-0" />}>
          <span className="flex-1"><span className="num text-xl">{waiting.length}</span> {t.waiting}</span>
          {online && <button type="button" className="min-h-11 px-2 underline underline-offset-4" disabled={sending} onClick={() => flush(user.id)}>{sending ? t.sending : t.sendNow}</button>}
        </Notice>
      )}
      {mine.filter((i) => i.error).map((i) => (
        <div key={i.body.client_ref} role="alert" className="flex items-start gap-3 border-s-6 border-loss bg-plate p-4">
          <p className="flex-1"><strong>{t.refused}</strong>: {i.binName}, {plural(i.body.estimated_kg, 'kg', 'kg')}. {i.code === 404 ? t.goneBin : <>{t.showManager} <span lang="en">{i.error}</span></>}</p>
          <button type="button" className="btn" onClick={() => discard(i.body.client_ref)}>{t.remove}</button>
        </div>
      ))}
      <Outlet />
    </div>
  )
}
const Notice = ({ icon, children }: { icon: ReactNode; children: ReactNode }) => (
  <div role="status" className="flex min-h-13 items-center gap-3 bg-strap px-4 font-semibold text-on-strap">{icon}{children}</div>
)
