import { useQueryClient } from '@tanstack/react-query'
import { type FormEvent, useState } from 'react'
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router'
import { ApiError, call, useApi } from '../api/client'
import { HOME, rememberUser, type Role, useSession } from '../app/session'
import { Button, Field, fieldError, FormError, Logo } from '../ui/kit'

const ROLE: Record<Role, string> = { manager: 'Plant manager', worker: 'Field worker', brand: 'Brand owner', partner: 'Buyer' }
const JOB: Record<Role, string> = {
  manager: 'Runs the plant: weighs in, processes, checks flags, sells',
  worker: 'Collects from the bins and scans each pickup',
  brand: 'Checks the recycled material sold on its behalf',
  partner: 'Buys sealed lots for a factory',
}

export default function Login() {
  const client = useQueryClient()
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const session = useSession({ probe: false })
  const config = useApi('/api/config')
  const [error, setError] = useState<ApiError | null>(null)
  const [pending, setPending] = useState<string | null>(null)
  // Only paths on this site: a link must not be able to send someone elsewhere after sign-in.
  const next = params.get('next')
  const safeNext = next && /^\/(?![/\\])/.test(next) ? next : null

  if (session.data && !pending) return <Navigate to={safeNext ?? HOME[session.data.role]} replace />

  async function signIn(email: string, password: string, key: string) {
    setPending(key); setError(null)
    try {
      const user = await call('post', '/api/login', { body: { email, password } })
      client.removeQueries({ predicate: (q) => q.queryKey[0] !== '/api/config' && q.queryKey[0] !== 'session' })
      rememberUser(user)
      client.setQueryData(['session'], user)
      navigate(safeNext ?? HOME[user.role], { replace: true })
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError('Sign in failed. Try again.', 0)); setPending(null)
    }
  }
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = new FormData(event.currentTarget)
    void signIn(String(form.get('email')), String(form.get('password')), 'form')
  }

  const demo = config.data?.demo ? config.data : null
  return (
    <main className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
      <div className="gutter py-8">
        <Link to="/" className="inline-flex text-2xl"><Logo /></Link>
        <form onSubmit={submit} className="mt-12 grid w-full max-w-sm gap-5 lg:mt-20">
          <h1 className="head text-2xl">Sign in to the plant</h1>
          <Field label="Email" error={fieldError(error, 'email')}>{(c) => <input {...c} name="email" type="email" autoComplete="username" required className="input" />}</Field>
          <Field label="Password" error={fieldError(error, 'password')}>{(c) => <input {...c} name="password" type="password" autoComplete="current-password" required className="input" />}</Field>
          <FormError error={error} fields={['email', 'password']} />
          <Button type="submit" kind="strap" pending={pending === 'form'} disabled={pending !== null} className="justify-self-start">Sign in</Button>
        </form>
      </div>
      <div className={`on-bottle relative flex flex-col overflow-hidden bg-bottle text-on-bottle ${demo ? '' : 'justify-end max-lg:hidden'}`}>
        {demo && <section aria-labelledby="demo" className="relative z-10 pt-8">
          <div className="gutter mt-6 lg:mt-[7.7rem]">
            <h2 id="demo" className="head text-2xl">Or try it as one of these people</h2>
            <p className="mt-2 max-w-prose text-on-bottle-muted">The plant, its people and every weight in it are simulated. Anyone can sign in.{demo.locked && ' What visitors record, passports included, is cleared whenever the demo restarts.'}</p>
          </div>
          <ul className="mt-6">
            {demo.demo_accounts.map((account) => (
              <li key={account.email} className="border-t border-white/25 last:border-b">
                <button type="button" disabled={pending !== null} aria-busy={pending === account.email} onClick={() => signIn(account.email, demo.demo_password ?? '', account.email)}
                  className="gutter group relative grid w-full items-center gap-x-6 gap-y-1 py-4 text-start transition-colors before:absolute before:inset-y-0 before:left-0 before:w-0 before:bg-on-strap before:transition-[width] hover:bg-strap hover:text-on-strap hover:before:w-2 focus-visible:bg-strap focus-visible:text-on-strap focus-visible:-outline-offset-4 focus-visible:outline-on-strap! disabled:opacity-60 sm:grid-cols-[13rem_1fr_auto]">
                  <span><span className="head block text-2xl">{ROLE[account.role]}</span><span className="mt-1 block">{account.name}</span></span>
                  <span className="text-on-bottle-muted group-hover:text-on-strap group-focus-visible:text-on-strap">{JOB[account.role]}</span>
                  <span className="border-2 border-strap px-4 py-1.5 font-semibold text-strap group-hover:border-on-strap group-hover:bg-on-strap group-focus-visible:border-on-strap group-focus-visible:bg-on-strap max-sm:hidden">{pending === account.email ? 'Signing in…' : 'Sign in'}</span>
                </button>
              </li>
            ))}
          </ul>
        </section>}
        {/* The sealed bale stands on the panel's floor, taking whatever room the list leaves. */}
        <div className="relative overflow-hidden max-lg:aspect-[3/2] lg:min-h-48 lg:flex-1">
          <img src="/bale/sealed.webp" alt="" width={1200} height={800} className="absolute left-[-5%] top-0 w-[110%] max-w-none lg:left-[26%] lg:w-[84%]" />
        </div>
      </div>
    </main>
  )
}
