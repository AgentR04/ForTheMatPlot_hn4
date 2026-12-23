import QRCode from 'qrcode'
import { useMemo } from 'react'

/** Drawn as one SVG path, so it prints sharply at any size. Always dark on white: scanners need it. */
export function Qr({ text, label, className = '' }: { text: string; label: string; className?: string }) {
  const { size, path } = useMemo(() => {
    const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
    let d = ''
    for (let y = 0; y < modules.size; y++) for (let x = 0; x < modules.size; x++) if (modules.get(y, x)) d += `M${x},${y}h1v1h-1z`
    return { size: modules.size, path: d }
  }, [text])
  return (
    <svg role="img" aria-label={label} viewBox={`-3 -3 ${size + 6} ${size + 6}`} className={className} shapeRendering="crispEdges">
      <rect x="-3" y="-3" width={size + 6} height={size + 6} fill="#fff" /><path d={path} fill="#000" />
    </svg>
  )
}
