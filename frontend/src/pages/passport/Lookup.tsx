import { useState } from 'react'
import { useNavigate } from 'react-router'
import { Button, Field } from '../../ui/kit'
import { Public } from './Public'

const SHAPE = /^B-\d{8}-[A-Z0-9]{4}$/

export default function Verify() {
  const navigate = useNavigate()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  return (
    <Public>
      <div className="gutter grid items-end gap-10 py-14 lg:min-h-[calc(100dvh-3.5rem)] lg:grid-cols-[1fr_1fr] lg:py-20">
        <div className="self-center">
          <h1 className="num num-xl whitespace-normal!">Is this bale what they say it is?</h1>
          <p className="mt-6 max-w-prose text-lg text-muted">Scan the code on its tag, or type the number printed under it. You do not need an account, and your own browser does the checking.</p>
        </div>
        <form className="relative w-full max-w-xl self-center justify-self-center bg-plate" style={{ clipPath: 'polygon(3rem 0, calc(100% - 3rem) 0, 100% 3rem, 100% 100%, 0 100%, 0 3rem)' }} noValidate onSubmit={(event) => {
          event.preventDefault()
          const id = value.trim().toUpperCase()
          if (SHAPE.test(id)) navigate(`/passport/${id}`)
          else setError('A batch number looks like B-20261222-XD57.')
        }}>
          <div aria-hidden className="grid h-28 place-items-center bg-bottle"><span className="h-6 w-12 rounded-full bg-steel" style={{ boxShadow: '0 0 0 5px rgb(255 255 255 / .35)' }} /></div>
          <div className="p-6 sm:p-8">
          <Field label="Batch number" error={error} hint="Printed on the tag, like B-20261222-XD57.">
            {(c) => <input {...c} value={value} onChange={(e) => { setValue(e.target.value); setError(null) }} autoCapitalize="characters" autoComplete="off" spellCheck={false} className="input input-kg uppercase text-[clamp(1.4rem,4vw,2.4rem)]!" />}
          </Field>
          <Button type="submit" kind="strap" className="mt-5">Check this passport</Button>
          </div>
        </form>
      </div>
    </Public>
  )
}
