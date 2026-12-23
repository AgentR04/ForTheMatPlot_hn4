import { AlertTriangle, X } from 'lucide-react'
import { createContext, useCallback, useContext, useEffect, useId, useRef, useState } from 'react'
import type { ButtonHTMLAttributes, ComponentProps, ReactNode } from 'react'
import { ApiError } from '../api/client'

export function Button({ kind = 'plain', pending = false, className = '', children, disabled, type = 'button', ...rest }: ButtonHTMLAttributes<HTMLButtonElement> & {
  kind?: 'plain' | 'strap' | 'quiet'; pending?: boolean
}) {
  return (
    <button type={type} disabled={disabled || pending} aria-busy={pending || undefined}
      className={`btn ${kind === 'strap' ? 'btn-strap' : kind === 'quiet' ? 'btn-quiet' : ''} ${className}`} {...rest}>
      {children}{pending && <span aria-hidden className="tab">…</span>}
    </button>
  )
}

type Control = { id: string; 'aria-invalid'?: boolean; 'aria-describedby'?: string }
/** Label above, one line of help or error below. The error replaces the help. */
export function Field({ label, hint, error, optional, className = '', children }: {
  label: string; hint?: ReactNode; error?: string | null; optional?: boolean; className?: string; children: (control: Control) => ReactNode
}) {
  const id = useId()
  const note = error || hint
  return (
    <div className={className}>
      <label htmlFor={id} className="mb-1 block font-semibold">
        {label}{optional && <span className="font-normal text-muted"> (optional)</span>}
      </label>
      {children({ id, 'aria-invalid': error ? true : undefined, 'aria-describedby': note ? `${id}-note` : undefined })}
      {note && (
        <p id={`${id}-note`} className={`mt-1 text-sm ${error ? 'font-semibold text-loss' : 'text-muted'}`}>
          {error && <AlertTriangle aria-hidden className="me-1 inline size-4 align-[-3px]" />}{note}
        </p>
      )}
    </div>
  )
}

/** The server names the field at fault; everything else is shown above the submit button. */
export const fieldError = (error: ApiError | null, field: string) => (error?.field === field ? error.message : null)
export function FormError({ error, fields = [] }: { error: ApiError | null; fields?: string[] }) {
  if (!error || (error.field && fields.includes(error.field))) return null
  return <p role="alert" className="flex gap-2 font-semibold text-loss"><AlertTriangle aria-hidden className="mt-0.5 size-5 shrink-0" />{error.message}</p>
}

export function Failed({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <div role="alert" className="border-s-6 border-loss py-3 ps-4">
      <p className="head text-xl">This did not load</p>
      <p className="mt-1 text-muted">{error.message}</p>
      <Button className="mt-3" onClick={retry}>Try again</Button>
    </div>
  )
}
/** A quiet stand-in with the shape of what is coming: bars of different weights. */
export function Loading({ rows = 5, label = 'Loading' }: { rows?: number; label?: string }) {
  return (
    <div role="status" aria-label={label} className="grid gap-4 py-4">
      {Array.from({ length: rows }, (_, i) => (
        <span key={i} className="h-6 bg-well" style={{ width: `${[82, 46, 64, 28, 53, 38][i % 6]}%`, animation: 'blink 1.6s ease-in-out infinite', animationDelay: `${i * 90}ms` }} />
      ))}
    </div>
  )
}
export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="border-s-6 border-line py-3 ps-4">
      <p className="head text-xl">{title}</p>
      {children && <div className="mt-1 max-w-prose text-muted">{children}</div>}
    </div>
  )
}

/** Native dialog: focus trap, Escape and background inertness come from the browser. */
export function Dialog({ open, onClose, title, variant = 'modal', children }: {
  open: boolean; onClose: () => void; title: string; variant?: 'modal' | 'sheet'; children: ReactNode
}) {
  const ref = useRef<HTMLDialogElement>(null)
  const titleId = useId()
  useEffect(() => {
    const node = ref.current
    if (open && node && !node.open) node.showModal()
    if (!open && node?.open) node.close()
  }, [open])
  return (
    <dialog ref={ref} aria-labelledby={titleId} className={variant} onClose={onClose}
      onClick={(event) => { if (event.target === ref.current) onClose() }}>
      {open && (
        <div className={variant === 'sheet' ? 'flex h-full flex-col' : 'p-5'}>
          <div className={`flex items-start justify-between gap-4 ${variant === 'sheet' ? 'p-4 pb-2' : 'mb-4'}`}>
            <h2 id={titleId} className="head text-2xl">{title}</h2>
            <button type="button" onClick={onClose} aria-label="Close" className="-m-1 grid size-11 shrink-0 place-items-center hover:bg-well"><X aria-hidden /></button>
          </div>
          {children}
        </div>
      )}
    </dialog>
  )
}

const ToastContext = createContext<(message: string) => void>(() => {})
export const useToast = () => useContext(ToastContext)
export function ToastProvider({ children }: { children: ReactNode }) {
  const [message, setMessage] = useState('')
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const show = useCallback((text: string) => {
    clearTimeout(timer.current)
    setMessage(text)
    timer.current = setTimeout(() => setMessage(''), Math.max(5000, text.length * 90))
  }, [])
  return (
    <ToastContext value={show}>
      {children}
      <div role="status" aria-live="polite" className="no-print pointer-events-none fixed inset-x-0 bottom-20 z-50 grid justify-items-center px-4 lg:bottom-6">
        {message && <p key={message} className="bg-ink px-5 py-3 font-semibold text-steel" style={{ animation: 'rise 180ms ease-out' }}>{message}</p>}
      </div>
    </ToastContext>
  )
}

export function Logo({ className = '' }: ComponentProps<'span'>) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <svg viewBox="0 0 34 28" className="h-[1.05em] w-auto" aria-hidden>
        <path fill="currentColor" d="M0 3h34v22H0z" /><path fill="var(--strap)" d="M7 0h5v28H7zM21 0h5v28h-5z" />
      </svg>
      <span className="head tracking-tight" style={{ fontWeight: 800 }}>CircuLens</span>
    </span>
  )
}
