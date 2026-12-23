import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { useEffect, useRef } from 'react'

export type Spot = { id: string; name: string; lat: number; lng: number; kind: 'plant' | 'vendor' | 'bin' | 'buyer'; color?: string }
const LOOK: Record<Spot['kind'], string> = {
  plant: 'background:var(--strap);width:26px;height:26px;border:4px solid var(--ink)',
  vendor: 'background:var(--ink);width:14px;height:14px;border:2px solid var(--steel)',
  bin: 'width:16px;height:16px;border:2px solid var(--steel);border-radius:50%',
  buyer: 'background:var(--m-oil);width:15px;height:15px;border:2px solid var(--steel);transform:rotate(45deg)',
}

/** The lists beside the map hold the same information, so the map itself is not the only way to it. */
export default function PlantMap({ spots, selected, select }: { spots: Spot[]; selected: string | null; select: (id: string) => void }) {
  const node = useRef<HTMLDivElement>(null)
  const map = useRef<L.Map>(null)
  const pins = useRef(new Map<string, L.Marker>())
  const choose = useRef(select)
  useEffect(() => { choose.current = select })

  useEffect(() => {
    if (!node.current) return
    const m = L.map(node.current, { scrollWheelZoom: false, zoomControl: true }).setView([19.07, 72.9], 11)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>', maxZoom: 18, className: 'map-tiles' }).addTo(m)
    map.current = m
    const pinned = pins.current
    return () => { m.remove(); map.current = null; pinned.clear() }
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m) return
    pins.current.forEach((p) => p.remove()); pins.current.clear()
    for (const s of spots) {
      const icon = L.divIcon({ className: '', iconSize: [26, 26], html: `<span style="position:absolute;inset:0;margin:auto;${LOOK[s.kind]};${s.color ? `background:${s.color}` : ''}"></span>` })
      const pin = L.marker([s.lat, s.lng], { icon, title: s.name, alt: s.name, zIndexOffset: s.kind === 'plant' ? 1000 : 0 }).addTo(m)
      const tip = document.createElement('span')
      tip.textContent = s.name  // names are typed by people: text, never HTML
      pin.bindTooltip(tip, { direction: 'top', offset: [0, -10], className: 'map-tip' }).on('click', () => { if (s.kind !== 'plant') choose.current(s.id) })
      pins.current.set(s.id, pin)
    }
    if (spots.length) m.fitBounds(L.latLngBounds(spots.map((s) => [s.lat, s.lng])), { padding: [36, 36], maxZoom: 13, animate: false })
  }, [spots])

  useEffect(() => {
    pins.current.forEach((p, id) => { if (id === selected) p.openTooltip(); else p.closeTooltip() })
    const pin = selected ? pins.current.get(selected) : null
    if (pin && map.current) map.current.panInside(pin.getLatLng(), { padding: [60, 60] })
  }, [selected, spots])
  return <div ref={node} role="region" aria-label="Map of the plant, vendors, bins and buyers" className="size-full bg-well" />
}
