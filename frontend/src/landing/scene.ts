import {
  ACESFilmicToneMapping, BackSide, BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, CatmullRomCurve3, Color, CylinderGeometry, DataTexture, DirectionalLight,
  DoubleSide, DynamicDrawUsage, Group, InstancedMesh, LinearFilter, LinearMipmapLinearFilter, type Material, Matrix4, Mesh, MeshBasicMaterial, MeshDepthMaterial, MeshPhysicalMaterial,
  MeshStandardMaterial, PCFShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Quaternion, RepeatWrapping, RGBADepthPacking, Scene, ShadowMaterial, Shape, ShapeGeometry,
  SphereGeometry, SRGBColorSpace, TubeGeometry, Vector2, Vector3, WebGLRenderer,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { BOTTLE, baled, CAN, card, HALF, JUG, type Kind, pile, type Pose, random, shaper, SMALL, tube } from './items'

/** Moments of the sequence. Whole numbers are the held states; in between is the move. */
export const SEALED = 0, LOOSE = 1, SORTED = 2, PRESSED = 3, STRAPPED = 4

const clamp = (v: number) => Math.min(1, Math.max(0, v))
const span = (t: number, a: number, b: number) => clamp((t - a) / (b - a))
const ease = (t: number) => t * t * (3 - 2 * t)
const mix = (a: number, b: number, t: number) => a + (b - a) * t

/** Where the subject sits in the canvas, and how much of its width and height it may fill. `still` makes public/bale. */
const FRAMING = { wide: { x: 0.68, y: 0.44, room: 0.6, roomH: 0.8 }, phone: { x: 0.5, y: 0.42, room: 0.92, roomH: 0.72 }, still: { x: 0.5, y: 0.5, room: 0.9, roomH: 0.92 } }

const STRAPS = [-0.5, 0, 0.5], BULGE = 0.035, STRAP_W = 0.052

/** Holds the bale to its box, bulging between the straps and pinched under them. */
const SQUEEZE = `
uniform float uPress; uniform float uDent; uniform vec3 uBox; varying float vInside;
vec3 squeeze(vec3 p) {
  vec3 c = p - vec3(0., uBox.y, 0.), n = clamp(c / uBox, -1., 1.), a = abs(c);
  float pinch = uDent * (${STRAPS.map((s) => `exp(-pow((c.x - ${s.toFixed(2)}) / .075, 2.))`).join(' + ')});
  vec3 h = uBox + ${BULGE} * vec3((1. - n.y * n.y) * (1. - n.z * n.z), c.y > 0. ? 1. - n.z * n.z : 0., 1. - n.y * n.y);
  h.yz -= pinch;
  vec3 room = h - a;
  vInside = min(room.x, min(room.y, room.z));
  return mix(p, vec3(0., uBox.y, 0.) + sign(c) * (min(a, h) + max(a - h, 0.) * .1), uPress);
}`

function studio(renderer: WebGLRenderer) {
  const scene = new Scene(), panel = (color: string, power: number, w: number, h: number, at: [number, number, number]) => {
    const m = new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(power), side: DoubleSide }))
    m.position.set(...at); m.lookAt(0, 0, 0); scene.add(m)
  }
  scene.add(new Mesh(new SphereGeometry(20, 24, 16), new MeshBasicMaterial({ color: '#6f7c78', side: BackSide })))
  panel('#ffffff', 9, 9, 5, [-6, 9, 6]); panel('#e8f3ff', 5, 3, 10, [11, 4, 2]); panel('#ffffff', 4, 12, 2, [0, 5, -11])
  panel('#fff4e0', 3, 2, 8, [-11, 2, -3]); panel('#77847f', 1, 26, 26, [0, -9, 0]); panel('#1b2421', 1, 5, 9, [4, 3, 11])
  const pmrem = new PMREMGenerator(renderer), target = pmrem.fromScene(scene, 0.02)
  pmrem.dispose()
  return target
}

/** Fine wrinkles, as a tiling normal map: flat facets meeting at creases. */
function wrinkles() {
  const N = 256, r = random(7), points = Array.from({ length: 90 }, () => ({ x: r() * N, y: r() * N, gx: (r() - 0.5) * 1.5, gy: (r() - 0.5) * 1.5 })), data = new Uint8Array(N * N * 4)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    let near = Infinity, gx = 0, gy = 0
    for (const p of points) {
      const dx = ((x - p.x + N * 1.5) % N) - N / 2, dy = ((y - p.y + N * 1.5) % N) - N / 2, d = dx * dx + dy * dy
      if (d < near) { near = d; gx = p.gx; gy = p.gy }
    }
    const l = Math.hypot(gx, gy, 1); data.set([(gx / l * 0.5 + 0.5) * 255, (gy / l * 0.5 + 0.5) * 255, (1 / l * 0.5 + 0.5) * 255, 255], (y * N + x) * 4)
  }
  const map = new DataTexture(data, N, N)
  map.wrapS = map.wrapT = RepeatWrapping; map.repeat.set(1, 1.4); map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true
  return map
}

function tagTexture(kg: string) {
  const c = document.createElement('canvas'); c.width = 512; c.height = 704
  const x = c.getContext('2d')!, font = (w: number, s: number) => `${w} ${s}px "Anek Latin Variable", sans-serif`
  x.fillStyle = '#f6f7f3'; x.fillRect(0, 0, 512, 704)
  x.fillStyle = '#0e3b2e'; x.fillRect(0, 0, 512, 196)
  x.fillStyle = '#f6f7f3'; x.fillRect(150, 118, 212, 52); x.fillStyle = '#f5c400'; x.fillRect(192, 108, 28, 72); x.fillRect(292, 108, 28, 72)
  x.fillStyle = '#12211c'; x.textBaseline = 'alphabetic'
  try { x.fontStretch = 'condensed' } catch { /* older Safari keeps the normal width */ }
  x.font = font(800, 260)
  const fit = Math.min(1, 330 / x.measureText(kg).width)
  x.save(); x.scale(fit, 1); x.fillText(kg, 34 / fit, 420); x.restore()
  const w = 46 + x.measureText(kg).width * fit; x.font = font(700, 84); x.fillText('kg', w, 420)
  x.font = font(700, 84); x.fillText('PET', 38, 530)
  x.fillStyle = '#2b78c2'; x.fillRect(38, 584, 372, 64); x.fillStyle = '#f5c400'; x.fillRect(118, 572, 22, 88); x.fillRect(308, 572, 22, 88)
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8
  return map
}

type Item = { kind: 'pet' | 'jug' | 'can' | 'card'; mesh: InstancedMesh; index: number; loose: Pose; sorted: Pose; bale?: Pose; delay: number; size: number }

export async function createScene(canvas: HTMLCanvasElement, options: { kg: string; dark: boolean; lite: boolean }) {
  const renderer = new WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
  renderer.toneMapping = ACESFilmicToneMapping; renderer.toneMappingExposure = 1.02
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = PCFShadowMap
  await document.fonts.load('800 100px "Anek Latin Variable"', `${options.kg}PET`).catch(() => {})

  const scene = new Scene(), camera = new PerspectiveCamera(26, 1, 0.1, 60), env = studio(renderer)
  scene.environment = env.texture; scene.environmentIntensity = 0.62
  const sun = new DirectionalLight('#fffaf0', 2.7)
  sun.position.set(-3.2, 6.2, 4.4); sun.castShadow = true; sun.shadow.mapSize.setScalar(options.lite ? 1024 : 2048); sun.shadow.radius = 5; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.012
  scene.add(sun, sun.target)
  const floorShade = new ShadowMaterial({ color: options.dark ? '#000000' : '#12211c', opacity: options.dark ? 0.5 : 0.3 })
  const floor = new Mesh(new PlaneGeometry(40, 40), floorShade)
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; scene.add(floor)

  const uniforms = { uPress: { value: 0 }, uDent: { value: 0 }, uBox: { value: new Vector3(HALF.x, HALF.y, HALF.z) } }
  const patch = <M extends Material>(material: M) => {
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader.replace('#include <common>', `#include <common>\n${SQUEEZE}`)
        .replace('#include <project_vertex>', 'vec4 held = vec4(squeeze((instanceMatrix * vec4(transformed, 1.)).xyz), 1.);\nvec4 mvPosition = modelViewMatrix * held;\ngl_Position = projectionMatrix * mvPosition;')
        .replace('#include <worldpos_vertex>', '#if defined(USE_ENVMAP) || defined(DISTANCE) || defined(USE_SHADOWMAP) || defined(USE_TRANSMISSION) || NUM_SPOT_LIGHT_COORDS > 0\nvec4 worldPosition = modelMatrix * held;\n#endif')
      // Light does not reach far into a pressed bale.
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uPress; varying float vInside;')
        .replace('#include <opaque_fragment>', 'outgoingLight *= mix(1., mix(1.05, .2, smoothstep(0., .13, vInside)), uPress);\n#include <opaque_fragment>')
    }
    return material
  }
  const depth = patch(new MeshDepthMaterial({ depthPacking: RGBADepthPacking }))
  const crinkle = wrinkles(), strong = new Vector2(0.42, 0.42), weak = new Vector2(0.16, 0.16)
  const film = patch(new MeshPhysicalMaterial({ roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.08, normalMap: crinkle, normalScale: strong, side: DoubleSide }))
  const paper = patch(new MeshStandardMaterial({ roughness: 0.42, normalMap: crinkle, normalScale: weak, side: DoubleSide }))
  const plastic = patch(new MeshStandardMaterial({ roughness: 0.35, side: DoubleSide }))
  const hard = new MeshPhysicalMaterial({ roughness: 0.38, clearcoat: 0.3, clearcoatRoughness: 0.4, normalMap: crinkle, normalScale: weak, side: DoubleSide })
  const print = new MeshStandardMaterial({ roughness: 0.36, normalMap: crinkle, normalScale: weak, metalness: 0.05, side: DoubleSide })
  const tin = new MeshStandardMaterial({ roughness: 0.27, metalness: 1, normalMap: crinkle, normalScale: weak, side: DoubleSide }), ink = new MeshStandardMaterial({ roughness: 0.3, metalness: 0.72, normalMap: crinkle, normalScale: weak, side: DoubleSide })
  const board = new MeshStandardMaterial({ roughness: 0.92, side: DoubleSide })

  const r = random(41), pick = (list: string[]) => new Color(list[Math.floor(r() * list.length)])
  const pets: InstancedMesh[] = [], items: Item[] = []
  // A phone shows the scene at a third of the size: fewer, larger items look the same there.
  const share = options.lite ? 0.6 : 1, grow = options.lite ? 1.24 : 1
  const add = (geometry: BufferGeometry, material: Material, count: number, colors: string[], share?: InstancedMesh, vary = 0.08) => {
    const mesh = new InstancedMesh(geometry, material, count)
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
    if (share) mesh.instanceMatrix = share.instanceMatrix; else mesh.instanceMatrix.setUsage(DynamicDrawUsage)
    for (let i = 0; i < count; i++) mesh.setColorAt(i, pick(colors).multiplyScalar(1 - r() * vary))
    scene.add(mesh)
    return mesh
  }
  const family = (kind: Item['kind'], shape: Kind, seed: number, count: number, look: { body: Material; bodies: string[]; label?: Material; labels?: string[]; cap?: Material; caps?: string[] }) => {
    count = Math.round(count * share)
    const form = shaper(shape, seed), [around, along] = kind === 'pet' ? [14, 24] : [16, 18]
    const body = add(tube(form, 0, 1, around, along), look.body, count, look.bodies)
    const parts = [body]
    if (look.label && shape.label) parts.push(add(tube(form, ...shape.label, around, 6, 0.003), look.label, count, look.labels!, body))
    if (look.cap && shape.cap) parts.push(add(tube(form, shape.cap[0], shape.cap[1] + 0.004, 9, 2, shape.radius * 0.11, 0), look.cap, count, look.caps!, body))
    if (kind === 'pet') { parts.forEach((m) => { m.customDepthMaterial = depth; m.morphTargetInfluences = [0] }); pets.push(...parts) } else parts.forEach((m) => { m.geometry.morphAttributes = {} }) // only the pressed material is ever crushed
    for (let i = 0; i < count; i++) items.push({ kind, mesh: body, index: i, delay: r(), size: (0.92 + r() * 0.18) * grow } as Item)
  }
  const clear = ['#9db8c4', '#8fb0c2', '#7ea6c0', '#adc2c9', '#6f9dbd', '#a3bcc4', '#8db5a4', '#5f9c7c'], labels = ['#c8322b', '#1f5fae', '#f1f3f1', '#1c8a5a', '#e8eef2', '#d9642a', '#17406f', '#ece6da'], caps = ['#1f5fae', '#f4f6f5', '#c8322b', '#1c8a5a', '#f4f6f5', '#dd7a2c']
  for (let v = 0; v < 5; v++) family('pet', BOTTLE, 100 + v, 92, { body: film, bodies: clear, label: v < 4 ? paper : undefined, labels, cap: plastic, caps })
  for (let v = 0; v < 2; v++) family('pet', SMALL, 200 + v, 60, { body: film, bodies: clear, label: paper, labels, cap: plastic, caps })
  for (let v = 0; v < 2; v++) family('jug', JUG, 300 + v, 26, { body: hard, bodies: ['#f2f4f1', '#f2f4f1', '#e9eeec', '#2f9a83', '#d8e9e3', '#1f7f8f'], label: print, labels: ['#12957c', '#0e6b8a', '#d6453a', '#ffffff'], cap: hard, caps: ['#12957c', '#0e6b8a', '#d6453a'] })
  for (let v = 0; v < 3; v++) family('can', CAN, 400 + v, 40, { body: tin, bodies: ['#dfe3e4', '#cfd5d6'], label: ink, labels: ['#c4242b', '#dfe3e4', '#2a4fa0', '#cfd5d6', '#1d7a4c', '#dfe3e4'] })
  const sheets = Math.round(17 * share)
  for (let v = 0; v < 3; v++) {
    const mesh = add(card(500 + v), board, sheets, ['#b98a56', '#c4965f', '#ab7a48', '#c9a06c'])
    for (let i = 0; i < sheets; i++) items.push({ kind: 'card', mesh, index: i, delay: r(), size: (0.9 + r() * 0.3) * grow } as Item)
  }
  const pet = items.filter((i) => i.kind === 'pet')
  const size = (i: Item) => i.kind === 'card' ? { length: 0.32 * i.size, radius: 0.1 * grow, flat: true } : i.kind === 'jug' ? { length: 0.29 * i.size, radius: 0.066 * grow } : i.kind === 'can' ? { length: 0.17 * i.size, radius: 0.045 * grow } : { length: 0.28 * i.size, radius: 0.046 * grow }
  const shuffled = [...items].sort(() => r() - 0.5)
  pile(shuffled.map(size), 1.3, 0.5, 11).forEach((pose, i) => { shuffled[i]!.loose = pose })
  const PLACES = { pet: [0, 0, 1, 0.6], jug: [-2.05, -0.35, 0.55, 0.6], can: [1.55, 0.75, 0.48, 0.55], card: [1.75, -0.95, 0.5, 0.5] } as const
  for (const kind of ['pet', 'jug', 'can', 'card'] as const) {
    const [x, z, spread, slope] = PLACES[kind], own = items.filter((i) => i.kind === kind)
    pile(own.map(size), spread, slope, 23).forEach((pose, i) => { pose.p.x += x; pose.p.z += z; own[i]!.sorted = pose })
  }
  baled(pet.length, 0.27 * grow, 5).forEach((pose, i) => { const at = pet[(i * 211) % pet.length]!; at.bale = pose })

  // What is behind the outer layers is dark.
  const core = new Mesh(new BoxGeometry(1, 1, 1), new MeshBasicMaterial({ color: '#1c2a2e' })); scene.add(core)

  // A C-frame press: posts behind the bale, an arm over it, and a ram that lengthens as the plate comes down.
  const steel = new MeshStandardMaterial({ color: '#c3cccb', metalness: 0.75, roughness: 0.42 }), painted = new MeshStandardMaterial({ color: '#1f6a52', metalness: 0, roughness: 0.4 }), chrome = steel.clone()
  const TALL = 1.62, ARM = HALF.y * 2 * TALL + 0.32, press = new Group(), plate = new Group(), machine = [painted, chrome]
  const part = (parent: Group, material: Material, w: number, h: number, d: number, x: number, y: number, z: number) => {
    const m = new Mesh(new RoundedBoxGeometry(w, h, d, 3, Math.min(w, h, d) * 0.16), material); m.position.set(x, y, z); parent.add(m)
  }
  const back = -HALF.z - 0.3
  for (const x of [-0.62, 0.62]) { part(press, painted, 0.2, ARM + 0.1, 0.26, x, (ARM + 0.1) / 2, back); part(press, painted, 0.17, 0.2, 1.1, x * 0.62, ARM + 0.1, back + 0.5) }
  part(press, painted, 1.5, 0.24, 0.3, 0, ARM + 0.1, back); part(press, painted, 0.86, 0.3, 0.62, 0, ARM + 0.13, 0)
  part(plate, chrome, HALF.x * 2 + 0.1, 0.06, HALF.z * 2 + 0.1, 0, 0.03, 0); part(plate, painted, HALF.x * 1.4, 0.12, HALF.z * 1.2, 0, 0.12, 0)
  const ram = new Mesh(new CylinderGeometry(0.11, 0.11, 1, 40), chrome); press.add(ram, plate); scene.add(press)
  press.traverse((o) => { o.castShadow = o.receiveShadow = true })

  // Straps: a flat band swept round the bale, drawn from the front foot, over the top and back.
  const STEPS = 160, strapMaterial = new MeshPhysicalMaterial({ color: '#f5c000', roughness: 0.33, clearcoat: 0.6, clearcoatRoughness: 0.25, side: DoubleSide })
  const straps = STRAPS.map((x) => {
    const g = new BufferGeometry(), index: number[] = []
    g.setAttribute('position', new BufferAttribute(new Float32Array((STEPS + 1) * 8 * 3), 3)); g.setAttribute('normal', new BufferAttribute(new Float32Array((STEPS + 1) * 8 * 3), 3))
    for (let i = 0; i < STEPS; i++) for (const k of [0, 2, 4, 6]) { const a = i * 8 + k, b = a + 8; index.push(a, a + 1, b, b, a + 1, b + 1) }
    g.setIndex(index)
    const mesh = new Mesh(g, strapMaterial); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false
    const seal = new Mesh(new RoundedBoxGeometry(STRAP_W * 1.25, 0.085, 0.016, 2, 0.005), steel); seal.castShadow = true
    scene.add(mesh, seal)
    return { x, mesh, seal }
  })
  const loop: { y: number; z: number; ny: number; nz: number }[] = Array.from({ length: STEPS + 1 }, () => ({ y: 0, z: 0, ny: 0, nz: 0 }))
  function wrap(half: number, gap: number, tension: number) {
    // Walk a rounded rectangle, then push each point out to the bulge the bale has there.
    const hy = half, hz = HALF.z, round = 0.07, sides = [2 * hy - 2 * round, 2 * hz - 2 * round], arc = (Math.PI / 2) * round, total = 2 * (sides[0]! + sides[1]!) + 4 * arc
    for (let i = 0; i <= STEPS; i++) {
      let s = (i / STEPS) * total, y = 0, z = 0, ny = 0, nz = 0
      const legs = [[-1, 0], [0, 1], [1, 0], [0, -1]] as const // front up, over the top to the back, down, under
      for (let leg = 0; leg < 4; leg++) {
        const straight = sides[leg % 2]!, [front, over] = legs[leg]!
        const n = front ? { y: 0, z: -front } : { y: over, z: 0 }, dir = front ? { y: -front, z: 0 } : { y: 0, z: -over }
        const next = legs[(leg + 1) % 4]!, m = next[0] ? { y: 0, z: -next[0] } : { y: next[1], z: 0 }
        if (s <= straight || (leg === 3 && s <= straight + 1e-6)) {
          const along = s - straight / 2; y = n.y * hy + dir.y * along; z = n.z * hz + dir.z * along; ny = n.y; nz = n.z; break
        }
        s -= straight
        if (s <= arc || leg === 3) {
          const a = s / round, cy = n.y * (hy - round) + dir.y * (straight / 2), cz = n.z * (hz - round) + dir.z * (straight / 2)
          ny = n.y * Math.cos(a) + m.y * Math.sin(a); nz = n.z * Math.cos(a) + m.z * Math.sin(a); y = cy + ny * round; z = cz + nz * round; break
        }
        s -= arc
      }
      const bulge = Math.abs(nz) > 0.7 ? 1 - (y / hy) ** 2 : ny > 0 ? 1 - (z / hz) ** 2 : 0
      const above = 1 - Math.max(0, -ny), corner = Math.min(Math.abs(ny), Math.abs(nz)) / 0.707
      const out = BULGE * bulge * mix(1, 0.9, tension) - 0.03 * tension * above + 0.014 + 0.022 * corner * above + gap * above
      Object.assign(loop[i]!, { y: Math.max(y + ny * out + hy, 0.003), z: z + nz * out, ny, nz })
    }
  }
  function drawStraps(half: number, amounts: number[], gap: number, tension: number) {
    straps.forEach(({ x, mesh, seal }, n) => {
      const amount = amounts[n]!
      mesh.visible = amount > 0; seal.visible = amount >= 1
      if (!amount) return
      wrap(half, gap, tension)
      const at = mesh.geometry.getAttribute('position') as BufferAttribute, normal = mesh.geometry.getAttribute('normal') as BufferAttribute, w = STRAP_W / 2, T = 0.009
      loop.forEach((p, i) => {
        const outer = [p.y, p.z], inner = [p.y - p.ny * T, p.z - p.nz * T], k = i * 8
        const put = (o: number, dx: number, q: number[], nx: number, ny: number, nz: number) => { at.setXYZ(k + o, x + dx, q[0]!, q[1]!); normal.setXYZ(k + o, nx, ny, nz) }
        put(0, -w, outer, 0, p.ny, p.nz); put(1, w, outer, 0, p.ny, p.nz); put(2, w, outer, 1, 0, 0); put(3, w, inner, 1, 0, 0); put(4, -w, inner, -1, 0, 0); put(5, -w, outer, -1, 0, 0); put(6, w, inner, 0, -p.ny, -p.nz); put(7, -w, inner, 0, -p.ny, -p.nz)
      })
      at.needsUpdate = normal.needsUpdate = true
      mesh.geometry.setDrawRange(0, Math.floor(STEPS * amount) * 24)
      const hook = loop[Math.round(STEPS * 0.13)]!
      seal.position.set(x, hook.y, hook.z + 0.004)
    })
  }

  // The tag hangs from the middle strap on a cord.
  const TAG = { w: 0.32, h: 0.44 }, outline = new Shape(), cut = 0.055
  outline.moveTo(-TAG.w / 2, -TAG.h).lineTo(TAG.w / 2, -TAG.h).lineTo(TAG.w / 2, -cut).lineTo(TAG.w / 2 - cut, 0).lineTo(-TAG.w / 2 + cut, 0).lineTo(-TAG.w / 2, -cut)
  const hole = new Shape().absarc(0, -0.045, 0.014, 0, Math.PI * 2, true); outline.holes.push(hole)
  const face = new ShapeGeometry(outline, 16), uv = face.getAttribute('uv') as BufferAttribute, tagAt = face.getAttribute('position')
  for (let i = 0; i < uv.count; i++) uv.setXY(i, tagAt.getX(i) / TAG.w + 0.5, tagAt.getY(i) / TAG.h + 1)
  const tag = new Group(), sheet = new Mesh(face, new MeshStandardMaterial({ map: tagTexture(options.kg), roughness: 0.7, side: DoubleSide }))
  sheet.castShadow = sheet.receiveShadow = true; sheet.position.y = -0.1
  const cord = new Mesh(new TubeGeometry(new CatmullRomCurve3([new Vector3(0.012, 0.03, -0.012), new Vector3(0.018, -0.03, 0.012), new Vector3(0, -0.142, 0.006), new Vector3(-0.018, -0.03, 0.012), new Vector3(-0.012, 0.03, -0.012)]), 32, 0.0035, 8), new MeshStandardMaterial({ color: '#e9e4d6', roughness: 0.9 }))
  tag.add(sheet, cord); scene.add(tag)

  /** When, from where, looking how high, and how wide and tall the subject is then. Nothing may touch the canvas edge. */
  const VIEW: { t: number; at: [number, number, number]; look: number; wide: number; tall: number }[] = [
    { t: 0, at: [-2.55, 1.28, 4.5], look: 0.47, wide: 2.25, tall: 1.5 }, { t: 0.42, at: [-2.2, 1.5, 4.9], look: 0.72, wide: 3.3, tall: 2.6 }, { t: 0.75, at: [-1.8, 2, 5.7], look: 0.66, wide: 3.8, tall: 2.7 },
    { t: 1, at: [-1.6, 2.38, 6.4], look: 0.32, wide: 3.3, tall: 2.1 }, { t: 1.5, at: [-1, 3.3, 7], look: 0.4, wide: 5.1, tall: 3.4 }, { t: 2, at: [-0.5, 4.2, 7.4], look: 0.1, wide: 5.6, tall: 3 },
    { t: 2.12, at: [-0.7, 3.8, 7.2], look: 0.3, wide: 5.5, tall: 3.2 }, { t: 2.32, at: [-1.6, 2.4, 6.2], look: 0.85, wide: 3.8, tall: 3.1 }, { t: 2.5, at: [-2.2, 1.5, 5.4], look: 1.06, wide: 2.7, tall: 2.75 }, { t: 3, at: [-2.35, 1.15, 5.1], look: 1.06, wide: 2.6, tall: 2.75 }, { t: 3.3, at: [-2.45, 1.2, 4.8], look: 0.9, wide: 2.6, tall: 2.6 }, { t: 4, at: [-2.55, 1.28, 4.5], look: 0.47, wide: 2.25, tall: 1.5 },
  ]
  const frame = { w: 1, h: 1, x: 0.5, y: 0.5, room: 1, roomH: 1 }, p = new Vector3(), q = new Quaternion(), s = new Vector3(), m = new Matrix4(), look = new Vector3(), from = new Vector3(), to = new Vector3()

  function place(t: number, swing: number, turn: number) {
    const open = t < 1 ? t : 1, sort = span(t, 1, 2), pressing = t - 2, tie = span(t, 3, 4)
    const gather = span(pressing, 0, 0.5), stroke = ease(span(pressing, 0.58, 0.96)), lift = ease(span(tie, 0, 0.25))
    // Height of the stack against the finished bale. It springs back a little when the plate lifts, until the straps hold it.
    const tension = t <= 1 ? 1 - ease(span(open, 0, 0.14)) : ease(span(tie, 0.62, 0.82))
    const spring = t <= 1 ? 1 - tension : ease(span(tie, 0.05, 0.25)) * (1 - tension)
    const tall = (t <= 1 ? 1 + ease(span(open, 0.14, 0.5)) * 0.5 : mix(TALL, 0.96, stroke) + (t > 3 ? 0.04 * lift : 0)) + spring * 0.04
    const crush = t <= 1 ? 1 - ease(span(open, 0.16, 0.6)) : t < 2.5 ? 0 : stroke
    const box = t <= 1 ? 1 - ease(span(open, 0.16, 0.42)) : ease(span(pressing, 0.3, 0.52))
    uniforms.uPress.value = box; uniforms.uDent.value = 0.032 * tension; uniforms.uBox.value.set(HALF.x, HALF.y * tall, HALF.z)
    pets.forEach((mesh) => { mesh.morphTargetInfluences![0] = crush })
    core.visible = box > 0.98; core.scale.set(HALF.x * 2 - 0.17, HALF.y * 2 * tall - 0.13, HALF.z * 2 - 0.17); core.position.y = HALF.y * tall - 0.02

    for (const item of items) {
      const { loose, sorted, bale, delay } = item
      let size = item.size
      if (t <= 1) {
        if (bale) {
          const k = ease(span(open, 0.2 + delay * 0.3, 0.62 + delay * 0.36))
          p.copy(bale.p); p.y *= tall; p.lerp(loose.p, k); p.y += Math.sin(k * Math.PI) * 0.16 * (0.3 + delay); q.copy(bale.q).slerp(loose.q, k)
        } else {
          const k = span(open, 0.34 + delay * 0.36, 0.64 + delay * 0.36)
          p.copy(loose.p); p.y += (1 - k * k) * 0.75; size *= ease(span(k, 0, 0.3)); q.copy(sorted.q).slerp(loose.q, k)
        }
      } else if (t <= 2) {
        const k = ease(span(sort, delay * 0.52, 0.48 + delay * 0.52))
        p.copy(loose.p).lerp(sorted.p, k); p.y += Math.sin(k * Math.PI) * (0.25 + delay * 0.4); q.copy(loose.q).slerp(sorted.q, k)
      } else if (bale) {
        const k = ease(clamp(gather * 1.45 - delay * 0.45))
        to.copy(bale.p); to.y *= tall; p.copy(sorted.p).lerp(to, k); p.y += Math.sin(k * Math.PI) * 0.3 * delay; q.copy(sorted.q).slerp(bale.q, k)
      } else {
        // The other piles go to presses of their own: each recedes as one, towards its own middle.
        const stay = 1 - ease(span(pressing, 0, 0.2)), [x, z] = PLACES[item.kind]
        p.copy(sorted.p); p.set(x + (p.x - x) * stay, p.y * stay, z + (p.z - z) * stay); size *= stay; q.copy(sorted.q)
      }
      item.mesh.setMatrixAt(item.index, m.compose(p, q, s.setScalar(size)))
    }
    for (const mesh of new Set(items.map((i) => i.mesh))) mesh.instanceMatrix.needsUpdate = true

    const top = HALF.y * 2 * tall + BULGE
    const shown = ease(span(t, 2.34, 2.5)) * (1 - ease(span(t, 3.12, 3.34)))
    press.visible = shown > 0
    for (const material of machine) { material.transparent = shown < 1; material.opacity = shown }
    press.traverse((o) => { o.castShadow = shown > 0.6 })
    plate.position.y = t <= 3 ? mix(ARM - 0.2, top, ease(span(pressing, 0.46, 0.58))) : mix(top, ARM - 0.2, ease(span(tie, 0, 0.16)))
    if (t > 2.58 && t <= 3) plate.position.y = top
    ram.scale.y = Math.max(ARM - plate.position.y, 0.01); ram.position.y = plate.position.y + ram.scale.y / 2

    if (t <= 1) drawStraps(HALF.y * tall, STRAPS.map((_, i) => 1 - ease(span(open, 0.06 + i * 0.03, 0.24 + i * 0.03))), 0.05 * (1 - tension), tension)
    else drawStraps(HALF.y * tall, STRAPS.map((_, i) => (t <= 3 ? 0 : ease(span(tie, 0.24 + i * 0.09, 0.5 + i * 0.09)))), 0.03 * (1 - tension), tension)
    const hang = t <= 1 ? 1 - ease(span(open, 0, 0.1)) : ease(span(tie, 0.78, 0.95))
    tag.visible = hang > 0.01
    if (tag.visible) { const hook = loop[Math.round(STEPS * 0.2)]!; tag.position.set(0, hook.y, HALF.z + BULGE + 0.035 + (1 - hang) * 0.5); tag.scale.setScalar(mix(0.6, 1, hang)); tag.rotation.set(-0.035 + (1 - hang) * 0.8, 0, swing) }

    const i = Math.max(0, VIEW.findIndex((v) => t < v.t) - 1), a = VIEW[i]!, b = VIEW[i + 1]!, k = ease(span(t, a.t, b.t))
    from.fromArray(a.at).lerp(to.fromArray(b.at), k).normalize(); look.set(0, mix(a.look, b.look, k), 0)
    const wide = mix(a.wide, b.wide, k), lens = 2 * Math.tan((camera.fov * Math.PI) / 360)
    // Step back until the subject fits the room the text leaves for it, whatever the screen's shape.
    const fit = Math.max(wide / (lens * (frame.w / frame.h) * frame.room), mix(a.tall, b.tall, k) / (lens * frame.roomH))
    from.multiplyScalar(fit).applyAxisAngle(up, turn).add(look)
    camera.position.copy(from); camera.lookAt(look)
    const reach = Math.max(2.2, wide * 0.75); Object.assign(sun.shadow.camera, { left: -reach, right: reach, top: reach, bottom: -reach, near: 1, far: 16 }); sun.shadow.camera.updateProjectionMatrix()
  }
  const up = new Vector3(0, 1, 0)

  return {
    canvas, renderer,
    resize(w: number, h: number, ratio: number, layout: keyof typeof FRAMING) {
      const at = FRAMING[layout]
      Object.assign(frame, { w, h, ...at }); renderer.setPixelRatio(ratio); renderer.setSize(w, h, false)
      camera.aspect = w / h; camera.setViewOffset(w, h, (0.5 - at.x) * w, (0.5 - at.y) * h, w, h)
    },
    /** Builds the shaders off the main thread where the browser can, so the page stays smooth while it loads. */
    async warm() { place(0, 0, 0); await renderer.compileAsync(scene, camera) },
    render(t: number, swing = 0, turn = 0) { place(Math.min(3.99999, Math.max(0, t)), swing, turn); renderer.render(scene, camera) },
    dispose() {
      scene.traverse((o) => { if (o instanceof Mesh) { (o.geometry as BufferGeometry).dispose(); for (const x of [o.material].flat() as Material[]) x.dispose() } })
      env.dispose(); crinkle.dispose(); renderer.dispose()
    },
  }
}
export type BaleScene = Awaited<ReturnType<typeof createScene>>
