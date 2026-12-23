import { BoxGeometry, BufferAttribute, BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three'

export function random(seed: number) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}
const mix = (a: number, b: number, t: number) => a + (b - a) * t

type Profile = [v: number, radius: number][]
export type Kind = {
  length: number; radius: number; profile: Profile
  /** Where the label wraps, and where the cap sits, along the length. */
  label?: [number, number]; cap?: [number, number, number]
  oval?: number; square?: number; ribs?: number
}
export const BOTTLE: Kind = {
  length: 0.3, radius: 0.047, label: [0.36, 0.6], cap: [0.915, 1, 0.42], ribs: 1,
  profile: [[0, 0], [0.004, 0.5], [0.025, 0.86], [0.07, 1], [0.33, 1], [0.35, 0.95], [0.61, 0.95], [0.63, 1], [0.7, 0.97], [0.79, 0.76], [0.87, 0.42], [0.9, 0.34], [1, 0.33]],
}
export const SMALL: Kind = {
  length: 0.21, radius: 0.043, label: [0.42, 0.66], cap: [0.9, 1, 0.46], ribs: 1,
  profile: [[0, 0], [0.005, 0.5], [0.03, 0.88], [0.09, 1], [0.38, 0.9], [0.5, 0.86], [0.68, 1], [0.77, 0.86], [0.85, 0.46], [0.89, 0.37], [1, 0.36]],
}
export const JUG: Kind = {
  length: 0.29, radius: 0.082, label: [0.16, 0.56], cap: [0.86, 1, 0.4], oval: 0.62, square: 0.55,
  profile: [[0, 0], [0.004, 0.8], [0.03, 0.96], [0.08, 1], [0.6, 1], [0.7, 0.9], [0.78, 0.6], [0.83, 0.34], [1, 0.32]],
}
export const CAN: Kind = {
  length: 0.17, radius: 0.045, label: [0.1, 0.87],
  profile: [[0, 0], [0.002, 0.66], [0.02, 0.76], [0.09, 1], [0.88, 1], [0.955, 0.82], [0.975, 0.82], [0.98, 0.74], [1, 0]],
}

function radiusAt(profile: Profile, v: number) {
  for (let i = 1; i < profile.length; i++) {
    const [b, rb] = profile[i]!, [a, ra] = profile[i - 1]!
    if (v <= b) { const t = (v - a) / (b - a || 1); return mix(ra, rb, t * t * (3 - 2 * t) * 0.6 + t * 0.4) }
  }
  return profile.at(-1)![1]
}

/** One particular bottle: the same dents and folds apply to its body, label and cap. */
export function shaper(kind: Kind, seed: number) {
  const r = random(seed)
  const dents = Array.from({ length: 5 }, () => ({ a: r() * 6.283, v: 0.12 + r() * 0.6, wa: 0.45 + r() * 0.5, wv: 0.06 + r() * 0.1, d: 0.12 + r() * 0.3 }))
  const phase = r() * 6, folds = 2.2 + r() * 1.6, twist = (r() - 0.5) * 1.5, bend = (r() - 0.5) * 0.9, slant = 0.6 + r() * 1.4
  return (angle: number, v: number, crush: number, lift: number, out: Vector3) => {
    let radius = radiusAt(kind.profile, v) * kind.radius
    const body = Math.min(1, Math.max(0, (0.86 - v) / 0.12)) * Math.min(1, v / 0.05)
    if (kind.ribs && v > 0.08 && v < 0.34) radius *= 1 - 0.035 * (0.5 + 0.5 * Math.sin(v * 95))
    let dent = 0
    for (const k of dents) {
      let da = Math.abs(angle - k.a) % 6.283; if (da > 3.1416) da = 6.283 - da
      dent += k.d * Math.exp(-((da / k.wa) ** 2) - ((v - k.v) / k.wv) ** 2)
    }
    radius *= 1 - Math.min(dent * mix(0.75, 1.5, crush), 0.6) * body
    // Creases: folded sheets meet at sharp lines, so this uses |sin|, not sin.
    const crease = Math.abs(Math.sin(angle * 1.5 + v * 11 * slant + phase)) + 0.6 * Math.abs(Math.sin(angle * 2.5 - v * 17 + phase * 2))
    radius *= 1 + body * crush * 0.3 * (crease - 0.95)
    radius += lift
    let x = Math.cos(angle), z = Math.sin(angle)
    if (kind.square) { const s = mix(1, 1 / Math.max(Math.abs(x), Math.abs(z)), kind.square * body); x *= s; z *= s }
    x *= radius * (kind.oval ?? 1); z *= radius
    x *= mix(1, mix(0.8, 0.52, body), crush); z *= mix(1, mix(1.05, 1.5, body), crush)
    const zigzag = Math.abs(((v * folds + phase) % 1) * 2 - 1) - 0.5
    x += crush * body * zigzag * kind.radius * 0.42
    const tw = twist * v * mix(0.15, 1, crush), c = Math.cos(tw), s = Math.sin(tw)
    const y = (v - 0.5) * kind.length * mix(1, 0.86, crush)
    const b = bend * mix(0.12, 0.8, crush) * v * v * kind.length * 0.6
    out.set(x * c - z * s + b, y, x * s + z * c)
  }
}

/** A tube of the shape between two points of its length, with the crushed form as a morph target. */
export function tube(shape: ReturnType<typeof shaper>, from: number, to: number, around: number, along: number, lift = 0, closed?: number) {
  const row = around + 1, count = row * (along + 1), p = new Vector3()
  const uv = new Float32Array(count * 2), index: number[] = []
  const surface = (crush: number) => {
    const position = new Float32Array(count * 3)
    for (let j = 0; j <= along; j++) for (let i = 0; i <= around; i++) {
      const n = j * row + i
      shape((i / around) * Math.PI * 2, mix(from, to, j / along), crush, lift, p)
      if (closed !== undefined && j === along) { shape(0, to, crush, lift, p); const q = p.clone(); shape(Math.PI, to, crush, lift, p); p.add(q).multiplyScalar(0.5) }
      position.set([p.x, p.y, p.z], n * 3)
      uv.set([i / around, mix(from, to, j / along)], n * 2)
    }
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(position, 3)); g.setIndex(index); g.computeVertexNormals()
    const normal = g.getAttribute('normal')
    // The first and last columns are the same line on the bottle: average them so no seam shows.
    for (let j = 0; j <= along; j++) {
      const a = j * row, b = a + around
      p.set(normal.getX(a) + normal.getX(b), normal.getY(a) + normal.getY(b), normal.getZ(a) + normal.getZ(b)).normalize()
      normal.setXYZ(a, p.x, p.y, p.z); normal.setXYZ(b, p.x, p.y, p.z)
    }
    return g
  }
  for (let j = 0; j < along; j++) for (let i = 0; i < around; i++) { const a = j * row + i, b = a + row; index.push(a, b, a + 1, b, b + 1, a + 1) }
  const g = surface(0), crushed = surface(1)
  g.setAttribute('uv', new BufferAttribute(uv, 2))
  g.morphAttributes.position = [crushed.getAttribute('position')]
  g.morphAttributes.normal = [crushed.getAttribute('normal')]
  return g
}

/** A flattened box side: two folds and a slight curl, with real thickness. */
export function card(seed: number) {
  const r = random(seed), w = 0.3 + r() * 0.12, d = 0.2 + r() * 0.1
  const g = new BoxGeometry(w, 0.009, d, 14, 1, 10), at = g.getAttribute('position')
  const fold = (r() - 0.5) * 0.12, steep = 0.35 + r() * 0.6, curl = (r() - 0.5) * 0.8, other = (r() - 0.5) * 0.08
  for (let i = 0; i < at.count; i++) {
    const x = at.getX(i), z = at.getZ(i)
    at.setY(i, at.getY(i) + Math.max(0, x - fold) * steep + Math.max(0, other - z) * steep * 0.5 + x * z * curl + Math.sin(x * 38 + z * 9) * 0.002)
  }
  g.computeVertexNormals()
  return g
}

export type Pose = { p: Vector3; q: Quaternion }
const basis = new Matrix4(), axis = new Vector3(), up = new Vector3(), side = new Vector3()
/** Local y runs along the item, local x is the way it is flattened. */
function orient(yaw: number, pitch: number, roll: number) {
  axis.set(Math.cos(yaw) * Math.cos(pitch), Math.sin(pitch), Math.sin(yaw) * Math.cos(pitch))
  side.crossVectors(axis, up.set(0, 1, 0)).normalize(); up.crossVectors(side, axis)
  const c = Math.cos(roll), s = Math.sin(roll), flat = up.clone().multiplyScalar(c).addScaledVector(side, s)
  side.crossVectors(flat, axis)
  return new Quaternion().setFromRotationMatrix(basis.makeBasis(flat, axis, side))
}

/**
 * Drops items one at a time onto a height map, each into the lowest place it finds, so a pile
 * rests on itself with nothing floating and nothing buried in its neighbour.
 */
export function pile(items: { length: number; radius: number; flat?: boolean }[], spread: number, slope: number, seed: number): Pose[] {
  const r = random(seed), CELL = 0.028, N = 220, height = new Float32Array(N * N)
  const cell = (v: number) => Math.min(N - 1, Math.max(0, Math.round(v / CELL + N / 2)))
  const top = (x: number, z: number) => { let h = 0; const i = cell(x), j = cell(z); for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) h = Math.max(h, height[Math.min(N - 1, Math.max(0, i + a)) * N + Math.min(N - 1, Math.max(0, j + b))]!); return h }
  return items.map(({ length, radius, flat }) => {
    let best: { score: number; x: number; z: number; yaw: number; y: number; pitch: number } | undefined
    for (let k = 0; k < 14; k++) {
      const far = Math.sqrt(r()) * spread, a = r() * 6.283, x = Math.cos(a) * far, z = Math.sin(a) * far, yaw = r() * 6.283
      const hs = [-0.42, -0.2, 0, 0.2, 0.42].map((s) => [s * length, top(x + Math.cos(yaw) * s * length, z + Math.sin(yaw) * s * length)] as const)
      const pitch = Math.max(-0.75, Math.min(0.75, Math.atan2(hs[4]![1] - hs[0]![1], length * 0.84)))
      const y = Math.max(...hs.map(([s, h]) => h - s * Math.sin(pitch)))
      const score = y + far * slope
      if (!best || score < best.score) best = { score, x, z, yaw, y, pitch }
    }
    const { x, z, yaw, y, pitch } = best!, thick = flat ? radius * 0.5 : radius
    for (let s = -0.5; s <= 0.5; s += 0.1) for (let w = -1; w <= 1; w += 0.5) {
      const d = s * length, px = x + Math.cos(yaw) * d - Math.sin(yaw) * w * radius, pz = z + Math.sin(yaw) * d + Math.cos(yaw) * w * radius
      const i = cell(px) * N + cell(pz)
      height[i] = Math.max(height[i]!, y + d * Math.sin(pitch) + thick * (1 + Math.sqrt(1 - w * w)) * 0.86)
    }
    return { p: new Vector3(x, y + thick, z), q: orient(yaw, pitch, flat ? 0 : r() * 6.283) }
  })
}

export const HALF = { x: 0.8, y: 0.5, z: 0.54 }
/**
 * Places in the pressed bale. The camera only ever sees the front, the left end and the top, so those
 * get a dense double layer and the far sides just enough to give the bale an edge.
 */
export function baled(count: number, length: number, seed: number): Pose[] {
  const r = random(seed), { x: X, y: Y, z: Z } = HALF, poses: Pose[] = []
  const face = (share: number, w: number, h: number, put: (u: number, v: number, deep: number) => Pose) => {
    const n = Math.round(count * share), cols = Math.max(1, Math.round(Math.sqrt((n * w) / h / 2.6))), rows = Math.ceil(n / cols)
    for (let i = 0; i < n && poses.length < count; i++) {
      const row = Math.floor(i / cols), u = ((i % cols) + 0.5 + (row % 2) * 0.5 - 0.25 + (r() - 0.5) * 0.9) / cols, v = (row + 0.5 + (r() - 0.5) * 1.5) / rows
      poses.push(put(Math.min(1, Math.max(0, u)) * 2 - 1, Math.min(1, Math.max(0, v)), i % 3 === 0 ? 1 : 0))
    }
  }
  const upright = (nx: number, nz: number) => (u: number, v: number, deep: number): Pose => {
    // Most lie along the wall they were pressed against; some point out of it, end on.
    const yaw = Math.atan2(nx, -nz) + (r() < 0.7 ? (r() - 0.5) * 1.1 : Math.PI / 2 + (r() - 0.5) * 0.8) + (r() < 0.5 ? Math.PI : 0)
    const inset = mix(0.03, length * 0.36, Math.abs(Math.cos(yaw) * nx + Math.sin(yaw) * nz)) + deep * 0.06
    const x = nx ? nx * (X - inset) : u * X * 0.95, z = nz ? nz * (Z - inset) : u * Z * 0.95
    return { p: new Vector3(x, (0.02 + v * 0.96) * 2 * Y, z), q: orient(yaw, (r() - 0.5) * 0.9, (r() - 0.5) * 1.9) }
  }
  const lid = (u: number, v: number, deep: number): Pose => ({ p: new Vector3(u * X * 0.94, 2 * Y - 0.03 - deep * 0.05, (v * 2 - 1) * Z * 0.94), q: orient(r() * 6.283, (r() - 0.5) * 0.3, (r() - 0.5) * 0.9) })
  face(0.4, 2 * X, 2 * Y, upright(0, 1)); face(0.25, 2 * Z, 2 * Y, upright(-1, 0)); face(0.21, 2 * X, 2 * Z, lid); face(0.07, 2 * X, 2 * Y, upright(0, -1)); face(1, 2 * Z, 2 * Y, upright(1, 0))
  return poses
}
