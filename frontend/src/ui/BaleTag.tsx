import type { ReactNode } from 'react'
import { materialColor, materialLabel, type Material } from '../lib/format'

/** The printed tag that hangs from a bale, looped through its strap. */
export function BaleTag({ material, code, title, children, foot }: {
  material: Material; code: string; title: string; children: ReactNode; foot?: ReactNode
}) {
  return (
    <div className="bale-tag relative w-full pt-7 lg:max-w-72 lg:pt-9">
      <span aria-hidden className="no-print absolute -top-8 left-1/2 h-[4.4rem] lg:h-[4.9rem] w-5 -translate-x-1/2 bg-strap" style={{ boxShadow: 'inset -2px 0 0 var(--strap-deep), inset 2px 0 0 var(--strap-deep)' }} />
      <div className="relative bg-plate text-ink" style={{ clipPath: 'polygon(2.2rem 0, calc(100% - 2.2rem) 0, 100% 2.2rem, 100% 100%, 0 100%, 0 2.2rem)' }}>
        <div className="mass-fill h-14 lg:h-18" style={{ background: materialColor(material) }}>
          <span aria-hidden className="absolute left-1/2 top-3 grid lg:top-4 h-5 w-9 -translate-x-1/2 place-items-center rounded-full bg-steel" style={{ boxShadow: '0 0 0 4px rgb(255 255 255 / .55)' }}>
            <span className="no-print block h-2.5 w-5 -translate-y-1 bg-strap" />
          </span>
        </div>
        <div className="grid gap-x-5 px-4 pb-4 pt-4 max-lg:grid-cols-[auto_1fr] lg:px-5 lg:pb-5">
          <div>
            <p className="head text-xl">{materialLabel[material]}</p>
            <h1 className="mt-2"><span className="num block text-[3.4rem] lg:text-[4.6rem]" aria-hidden>{title}</span><span className="code mt-2 block text-sm lg:text-base">{code}</span></h1>
          </div>
          <div className="text-sm lg:mt-4 lg:text-base">{children}</div>
          <div className="max-lg:col-span-2">{foot}</div>
        </div>
      </div>
    </div>
  )
}
export function Fact({ name, children }: { name: string; children: ReactNode }) {
  return <div className="flex justify-between gap-3 border-t border-line py-1 lg:py-1.5"><dt className="text-muted">{name}</dt><dd className="text-end font-semibold">{children}</dd></div>
}
