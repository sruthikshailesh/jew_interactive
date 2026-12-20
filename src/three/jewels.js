import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { gemMaterial, gems } from './gem.js'
import { smallPlanes, midPlanes, outlinePoints, reach } from './cuts.js'

const { sin, cos, PI, abs, sign } = Math
const TAU = PI * 2
const V = (x, y, z) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)

export const METAL = {
  gold: { color: 0xf7d08c, warm: [0.5, 0.32, 0.12] },
  rose: { color: 0xf0b49c, warm: [0.5, 0.26, 0.19] },
  platinum: { color: 0xdfe3e6, warm: [0.28, 0.31, 0.33] },
}
export const metalMaterial = name => Object.assign(new THREE.MeshStandardMaterial({ color: METAL[name].color, metalness: 1, roughness: 0.15 }), { name })

const at = (pos, up = UP, s = 1, spin = 0) => {
  const q = new THREE.Quaternion().setFromUnitVectors(UP, up.clone().normalize())
  if (spin) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, spin))
  return new THREE.Matrix4().compose(pos, q, V(s, s, s))
}
const tube = (pts, r, closed = false, seg = 48) =>
  new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed, 'catmullrom', 0.5), seg, r, 10, closed)
const ball = new THREE.SphereGeometry(1, 12, 10)
const balls = (mat, list) => {
  const m = new THREE.InstancedMesh(ball, mat, list.length)
  list.forEach(([p, r], i) => m.setMatrixAt(i, new THREE.Matrix4().makeScale(r, r, r).setPosition(p)))
  m.frustumCulled = false
  return m
}

// Band swept round the finger; angle 0 is the top
export function bandGeometry({ r = 1, width = 0.2, thick = 0.1, taper = 0.25 }) {
  const A = 180, B = 28, pos = [], idx = []
  for (let i = 0; i < A; i++) {
    const a = (i / A) * TAU, top = (1 + cos(a)) / 2
    const w = width * (1 - taper * top) / 2, t = (thick * (1 + 0.12 * (1 - top))) / 2
    for (let j = 0; j < B; j++) {
      const b = (j / B) * TAU, e = 2 / 2.7
      const u = sign(cos(b)) * abs(cos(b)) ** e * t, v = sign(sin(b)) * abs(sin(b)) ** e * w
      const R = r + u
      pos.push(sin(a) * R, cos(a) * R, v)
      const n = ((i + 1) % A) * B, j1 = (j + 1) % B
      idx.push(i * B + j, i * B + j1, n + j, n + j, i * B + j1, n + j1)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setIndex(idx); g.computeVertexNormals()
  return g
}

const PRONGS = { round: 6, oval: 6, cushion: 4, emerald: 4, pear: 5, marquise: 6 }
const prongAngles = cut => {
  if (cut === 'emerald') return [0.98, PI - 0.98, PI + 0.98, TAU - 0.98]
  if (cut === 'cushion') return [0.25, 0.75, 1.25, 1.75].map(k => k * PI)
  if (cut === 'pear') return [1.5, 0.12, 0.88, 0.36, 0.64].map(k => k * PI)
  if (cut === 'marquise') return [0.5, 1.5, 0.2, 0.8, 1.2, 1.8].map(k => k * PI)
  return Array.from({ length: PRONGS[cut] }, (_, i) => ((i + 0.5) / PRONGS[cut]) * TAU)
}

// Head of the ring: claws and two galleries, sized to the stone it holds. Origin is the stone's girdle.
export function setting(cut, size, mat) {
  const g = new THREE.Group(), tips = []
  const foot = -size * 0.95
  for (const a of prongAngles(cut)) {
    const R = reach(cut, a) * size, d = (r, y) => V(cos(a) * r, y, sin(a) * r)
    const pts = [d(R * 0.2, foot), d(R * 0.62, -size * 0.52), d(R * 1.03, -size * 0.06), d(R * 1.035, size * 0.08), d(R * 0.9, size * 0.185)]
    g.add(new THREE.Mesh(tube(pts, 0.014 + size * 0.012, false, 28), mat))
    tips.push([pts[4], 0.019 + size * 0.018])
  }
  g.add(balls(mat, tips))
  for (const [k, y, r] of [[0.64, -0.5, 0.016], [0.34, -0.79, 0.02]]) {
    const pts = outlinePoints(cut, 32).map(([x, z]) => V(x * size * k, size * y, z * size * k))
    g.add(new THREE.Mesh(tube(pts, r, true, 90), mat))
  }
  return g
}

const paveMat = (stone = 'diamond') => gemMaterial(smallPlanes('round', 9), stone, { bounces: 2, glow: 2.6 })

export function pave(mat, { r = 1.05, size = 0.05, from = 0.2, to = 1.25, metal, sep = 0 } = {}) {
  const step = (size * 2.12) / r, ms = [], beads = []
  for (const s of [-1, 1])
    for (let a = from; a < to; a += step) {
      const n = V(sin(a * s), cos(a * s), 0)
      ms.push({ n, p: n.clone().multiplyScalar(r) })
      for (const z of [-1, 1]) {
        const b = (a + step / 2) * s
        beads.push([V(sin(b) * (r + 0.008), cos(b) * (r + 0.008), z * size * 0.78), size * 0.27])
      }
    }
  const mesh = gems(mat, ms.map(() => new THREE.Matrix4()))
  const place = k => {
    ms.forEach(({ n, p }, i) => mesh.setMatrixAt(i, at(p.clone().addScaledVector(n, k * (0.22 + 0.1 * (i % 3))), n, size)))
    mesh.instanceMatrix.needsUpdate = true
    const c = mesh.children[0]; c.instanceMatrix.copy(mesh.instanceMatrix); c.instanceMatrix.needsUpdate = true
  }
  place(sep)
  const g = new THREE.Group()
  g.add(mesh, balls(metal, beads))
  return { group: g, place, count: ms.length }
}

const midMat = (cut, stone) => gemMaterial(midPlanes(cut), stone, { bounces: 4, glow: 1.3, bevel: 0.55 })

// Accent stones are small on screen, so they trace a third of the planes
const accent = (cut, stone) => gemMaterial(smallPlanes(cut, 12), stone, { bounces: 3, glow: 1.6, bevel: 0.35 })

function halo(cut, size, mat, gem, { stone = 0.055, gap = 0.02, y = 0 } = {}) {
  const g = new THREE.Group()
  const ring = outlinePoints(cut, 200, 0).map(([x, z]) => [x * size, z * size])
  let len = 0
  const grow = (stone + gap)
  const out = ring.map(([x, z]) => { const l = Math.hypot(x, z); return [x + (x / l) * grow, z + (z / l) * grow] })
  out.forEach((p, i) => { const q = out[(i + 1) % out.length]; len += Math.hypot(p[0] - q[0], p[1] - q[1]) })
  const n = Math.floor(len / (stone * 2.08)), ms = [], beads = []
  let acc = 0, k = 0
  for (let i = 0; i < out.length && k < n; i++) {
    const p = out[i], q = out[(i + 1) % out.length], d = Math.hypot(p[0] - q[0], p[1] - q[1])
    while (acc + d >= (k * len) / n && k < n) {
      const f = ((k * len) / n - acc) / d
      const x = p[0] + (q[0] - p[0]) * f, z = p[1] + (q[1] - p[1]) * f
      ms.push(at(V(x, y, z), UP, stone))
      k++
    }
    acc += d
  }
  g.add(gems(gem, ms))
  const rim = f => outlinePoints(cut, 64).map(([x, z]) => { const l = Math.hypot(x, z) * size; return V(x * size * (1 + f / l), y - 0.01, z * size * (1 + f / l)) })
  g.add(new THREE.Mesh(tube(rim(grow + stone * 1.08), stone * 0.26, true, 160), mat))
  g.add(new THREE.Mesh(tube(rim(gap * 0.4), stone * 0.22, true, 160), mat))
  const back = new THREE.Mesh(tube(rim(grow).map(p => p.setY(y - stone * 0.75)), stone * 0.5, true, 160), mat)
  g.add(back)
  return g
}

// Pieces that hang or pin face the viewer
const facing = g => { const o = new THREE.Group(); g.rotation.x = PI / 2; o.add(g); return o }

export function trilogyRing() {
  const g = new THREE.Group(), m = metalMaterial('gold')
  g.add(new THREE.Mesh(bandGeometry({ width: 0.24, thick: 0.12, taper: 0.1 }), m))
  const s = 0.46, head = new THREE.Group()
  head.position.y = 1.06 + s * 0.95
  head.add(setting('emerald', s, m), gems(midMat('emerald', 'ruby'), [at(V(0, 0, 0), UP, s)]))
  g.add(head)
  const side = midMat('emerald', 'diamond')
  for (const k of [-1, 1]) {
    const h = new THREE.Group(), q = 0.3
    h.position.set(k * 0.66, 1.15, 0); h.rotation.z = -k * 0.42
    h.add(setting('emerald', q, m), gems(side, [at(V(0, 0, 0), UP, q)]))
    g.add(h)
  }
  g.position.y = -0.35
  return wrap(g)
}

function pearDrop(m, k) {
  const g = new THREE.Group(), face = new THREE.Group(), s = 0.5
  face.add(gems(midMat('pear', 'emerald'), [at(V(0, 0.04, 0), UP, s)]), halo('pear', s, m, paveMat()))
  const pear = facing(face); pear.position.y = -0.62
  const top = new THREE.Group()
  top.add(gems(midMat('round', 'diamond'), [at(V(0, 0, 0), UP, 0.17)]), halo('round', 0.17, m, paveMat(), { stone: 0.036, gap: 0.012 }))
  const t = facing(top); t.position.y = 0.45
  const link = new THREE.Mesh(new THREE.TorusGeometry(0.06, 0.016, 10, 28), m); link.position.y = 0.14
  const link2 = link.clone(); link2.position.y = 0.05; link2.rotation.y = PI / 2
  const hook = new THREE.Mesh(tube([V(0, 0.6, 0), V(0, 0.95, -0.02), V(0, 1.12, -0.2), V(0, 0.98, -0.4), V(0, 0.6, -0.42)], 0.016), m)
  g.add(pear, t, link, link2, hook)
  g.position.x = k * 0.72
  return g
}
export function dropEarrings() {
  const g = new THREE.Group(), m = metalMaterial('gold')
  const a = pearDrop(m, -1), b = pearDrop(m, 1)
  g.add(a, b)
  return wrap(g, (t, sway) => { a.rotation.z = sway * 0.16 + sin(t * 1.3) * 0.02; b.rotation.z = sway * 0.16 + sin(t * 1.3 + 0.6) * 0.02 })
}

export function pendant(flat = false) {
  const g = new THREE.Group(), m = metalMaterial('platinum'), s = 0.62
  const face = new THREE.Group()
  face.add(gems(midMat('oval', 'sapphire'), [at(V(0, 0.05, 0), UP, s)]), halo('oval', s, m, paveMat(), { stone: 0.07 }))
  const drop = facing(face); drop.position.y = -0.55
  const bail = new THREE.Mesh(new THREE.TorusGeometry(0.1, 0.03, 12, 36), m); bail.position.y = 0.31; bail.scale.y = 1.35; bail.rotation.y = PI / 2
  g.add(drop, bail)
  const link = new THREE.TorusGeometry(0.048, 0.0125, 8, 18), ms = []
  for (const k of [-1, 1]) {
    const c = new THREE.QuadraticBezierCurve3(V(0, 0.36, 0), V(k * 0.75, 0.95, 0), V(k * 1.25, 4, flat ? 0 : -0.8)), n = 52
    for (let i = 0; i < n; i++) {
      const p = c.getPointAt(i / n), d = c.getTangentAt(i / n)
      const q = new THREE.Quaternion().setFromUnitVectors(V(1, 0, 0), d).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), i % 2 ? PI / 2 : 0))
      ms.push(new THREE.Matrix4().compose(p, q, V(1.35, 0.85, 1)))
    }
  }
  const chain = new THREE.InstancedMesh(link, m, ms.length)
  ms.forEach((x, i) => chain.setMatrixAt(i, x)); chain.frustumCulled = false
  g.add(chain)
  return wrap(g, (t, sway) => { drop.rotation.z = sway * 0.12 })
}

function lotus(m, k) {
  const g = new THREE.Group(), f = new THREE.Group(), a = 0.23, c = 0.21
  const petals = []
  for (let i = 0; i < 8; i++) {
    const t = (i / 8) * TAU, dir = V(sin(t), 0, -cos(t))
    const q = new THREE.Quaternion().setFromAxisAngle(UP, -t).multiply(new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), 0.28))
    petals.push(new THREE.Matrix4().compose(dir.multiplyScalar(0.5).setY(0.02), q, V(a, a, a)))
    const b = t + PI / 8
    const claw = new THREE.Mesh(tube([V(0, -0.14, 0), V(sin(b) * 0.4, -0.06, -cos(b) * 0.4), V(sin(b) * 0.68, 0.1, -cos(b) * 0.68)], 0.02, false, 16), m)
    f.add(claw)
    f.add(balls(m, [[V(sin(b) * 0.68, 0.1, -cos(b) * 0.68), 0.034], [V(sin(t) * 0.75, 0.1, -cos(t) * 0.75), 0.03]]))
  }
  f.add(gems(accent('pear', 'diamond'), petals))
  const mid = new THREE.Group(); mid.position.y = 0.12
  mid.add(gems(midMat('round', 'citrine'), [at(V(0, 0, 0), UP, c)]), halo('round', c, m, paveMat(), { stone: 0.03, gap: 0.01 }))
  f.add(mid)
  const o = facing(f); o.position.set(k * 0.92, k * 0.12, 0); g.add(o)
  return g
}
export function lotusStuds() {
  const g = new THREE.Group(), m = metalMaterial('rose')
  g.add(lotus(m, -1), lotus(m, 1))
  return wrap(g)
}

export function bangle() {
  const g = new THREE.Group(), m = metalMaterial('platinum'), r = 1.25
  g.add(new THREE.Mesh(bandGeometry({ r, width: 0.26, thick: 0.13, taper: 0 }), m))
  const ms = [], n = 46, beads = []
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, d = V(sin(a), cos(a), 0), b = a + PI / n
    ms.push(at(d.clone().multiplyScalar(r + 0.075), d, 0.088))
    for (const z of [-1, 1]) beads.push([V(sin(b) * (r + 0.09), cos(b) * (r + 0.09), z * 0.066), 0.02])
  }
  g.add(gems(gemMaterial(smallPlanes('round', 12), 'diamond', { bounces: 3, glow: 2.2 }), ms), balls(m, beads))
  return wrap(g)
}

export function solitaire() {
  const g = new THREE.Group(), m = metalMaterial('gold'), s = 0.44
  g.add(new THREE.Mesh(bandGeometry({ width: 0.2 }), m))
  const p = pave(paveMat(), { metal: m, from: 0.24 }); g.add(p.group)
  const h = new THREE.Group(); h.position.y = 1.04 + s * 0.95
  h.add(setting('round', s, m), gems(midMat('round', 'diamond'), [at(V(0, 0, 0), UP, s)]))
  g.add(h); g.position.y = -0.3
  return wrap(g)
}

function wrap(g, tick = () => {}) {
  g.traverse(o => { if (o.isMesh && o.material.metalness !== undefined) o.castShadow = true })
  const o = new THREE.Group(); o.add(g)
  return { group: o, tick }
}

// Skin a rounded-rectangle footprint along a profile of [inset, height] points
function loft(W, D, R, prof) {
  const K = 18, N = 4 * (K + 1), pos = [], idx = []
  prof.forEach(([inset, y], k) => {
    const hw = Math.max(0.01, W / 2 - inset), hd = Math.max(0.01, D / 2 - inset), r = Math.min(Math.max(0.01, R - inset), hw, hd)
    for (let c = 0; c < 4; c++) for (let i = 0; i <= K; i++) {
      const a = ((c + i / K) * PI) / 2, sx = c === 0 || c === 3 ? 1 : -1, sz = c < 2 ? 1 : -1
      pos.push(sx * (hw - r) + cos(a) * r, y, sz * (hd - r) + sin(a) * r)
    }
    if (k) for (let i = 0; i < N; i++) { const a = (k - 1) * N + i, b = (k - 1) * N + ((i + 1) % N); idx.push(a, a + N, b, b, a + N, b + N) }
  })
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
  return g
}
const arc = (x0, y0, rx, ry, a0, a1, n = 10) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [x0 + cos(a) * rx, y0 + sin(a) * ry] })

// A pillow-shaped ring box: soft corners all round, a domed lid and two satin rolls that grip the ring
export function makeBox() {
  const g = new THREE.Group()
  const suede = new THREE.MeshPhysicalMaterial({ color: 0xcfc2ae, roughness: 0.95, sheen: 0.6, sheenRoughness: 0.5, sheenColor: new THREE.Color(0xf4ece0), envMapIntensity: 0.5, side: THREE.DoubleSide })
  const satin = new THREE.MeshPhysicalMaterial({ color: 0xf1ece3, roughness: 0.7, sheen: 0.25, sheenRoughness: 0.4, sheenColor: new THREE.Color(0xffffff), envMapIntensity: 0.6, side: THREE.DoubleSide })
  const gold = metalMaterial('gold')
  suede.name = 'suede'; satin.name = 'satin'
  const W = 3.0, D = 2.5, H = 1.22, L = 1.18, R = 0.95, T = 0.11, mid = 1.6
  const base = new THREE.Mesh(loft(W, D, R, [[mid, -H], [0.62, -H], ...arc(0.5, -H + 0.5, 0.5, 0.5, -PI / 2, -PI, 14), [0, -0.3], ...arc(0.055, -0.055, 0.055, 0.055, PI, 0, 8), [T, -0.3], [T, -0.6], [mid, -0.6]]), suede)
  const lid = new THREE.Mesh(loft(W, D, R, [[T, 0.5], [T, 0.3], ...arc(0.055, 0.055, 0.055, 0.055, 0, -PI, 8), [0, 0.2], ...arc(0.86, 0.3, 0.86, L - 0.38, PI, PI / 2, 18), [mid, L - 0.05]]), suede)
  const pad = new THREE.Mesh(loft(W, D, R, [[T - 0.005, 0.5], [T - 0.005, 0.26], ...arc(0.42, 0.26, 0.42 - T, 0.2, PI, PI / 2, 8).map(([x, y]) => [x, 0.52 - y]), [mid, 0.03]]), satin)
  // two rolls, trimmed to the curve of the box
  const roll = z => {
    const r = new RoundedBoxGeometry(W - 2 * T, 0.86, (D - 2 * T) / 2 - 0.035, 14, 0.3), p = r.attributes.position, hw = W / 2 - T, hd = D / 2 - T, q = R - T
    for (let i = 0; i < p.count; i++) {
      const zz = abs(p.getZ(i) + z), m = zz > hd - q ? hw - q + Math.sqrt(Math.max(0, q * q - (zz - hd + q) ** 2)) : hw
      p.setX(i, (p.getX(i) * m) / hw)
    }
    r.computeVertexNormals()
    const o = new THREE.Mesh(r, satin); o.position.set(0, -0.3, z); return o
  }
  const z = (D / 2 - T) / 2 + 0.012
  const ringAt = y => { const pts = []; for (let i = 0; i < 4; i++) for (let k = 0; k <= 10; k++) { const a = ((i + k / 10) * PI) / 2, sx = i === 0 || i === 3 ? 1 : -1, sz = i < 2 ? 1 : -1; pts.push(V(sx * (W / 2 - R) + cos(a) * (R + 0.004), y, sz * (D / 2 - R) + sin(a) * (R + 0.004))) } return new THREE.Mesh(tube(pts, 0.017, true, 220), gold) }
  const hinge = new THREE.Group(), shell = new THREE.Group(); hinge.position.set(0, 0, -D / 2 + 0.06); shell.position.z = D / 2 - 0.06
  const stud = new THREE.Mesh(new THREE.SphereGeometry(0.1, 32, 20), gold); stud.scale.set(1, 0.8, 0.45); stud.position.set(0, 0.1, D / 2 + 0.01)
  shell.add(lid, pad, ringAt(0.06), stud); hinge.add(shell)
  g.add(base, roll(z), roll(-z), ringAt(-0.06), hinge)
  g.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true } })
  return { group: g, setLid: k => { hinge.rotation.x = -k * 1.86 } }
}

// ---------- The royal pieces ----------
let pearlMat
const pearl = () => (pearlMat ??= new THREE.MeshPhysicalMaterial({ name: 'pearl', color: 0xf6efe4, roughness: 0.24, clearcoat: 0.7, clearcoatRoughness: 0.2, iridescence: 0.5, iridescenceIOR: 1.5, envMapIntensity: 0.75 }))

// Seat a stone at p, table looking along n, its point (a pear's tip) toward `tip`
const seat = (p, n, s, tip = V(0, 1, 0)) => {
  const y = n.clone().normalize(), z = tip.clone().addScaledVector(y, -tip.dot(y)).normalize().negate(), x = y.clone().cross(z)
  return new THREE.Matrix4().makeBasis(x, y, z).scale(V(s, s, s)).setPosition(p)
}
// Gold collet that follows the outline of every stone in the list
function collets(cut, mats, metal, r = 0.11) {
  const pts = outlinePoints(cut, 40).map(([x, z]) => V(x * 1.04, 0.02, z * 1.04))
  const m = new THREE.InstancedMesh(tube(pts, r, true, 72), metal, mats.length)
  mats.forEach((x, i) => m.setMatrixAt(i, x)); m.frustumCulled = false
  return m
}

export function crown() {
  const g = new THREE.Group(), m = metalMaterial('gold'), R = 1.42
  const on = (a, y, out = 0) => V(sin(a) * (R + out), y, cos(a) * (R + out) - R * 0.55), dir = a => V(sin(a), 0, cos(a))
  const A = 1.62, rail = y => Array.from({ length: 41 }, (_, i) => on(-A + (i / 40) * 2 * A, y))
  for (const [y, r] of [[-0.62, 0.032], [-0.36, 0.026]]) g.add(new THREE.Mesh(tube(rail(y), r, false, 140), m))
  const row = [], rowN = 33
  for (let i = 0; i < rowN; i++) { const a = -A + 0.05 + (i / (rowN - 1)) * (2 * A - 0.1); row.push(seat(on(a, -0.49, 0.02), dir(a), 0.066)) }
  g.add(gems(paveMat(), row))
  const pears = [], tops = [], pearls = [], small = []
  for (let i = -4; i <= 4; i++) {
    const a = i * 0.36, h = 1.08 - 0.2 * abs(i) ** 1.05, w = 0.17, y0 = -0.34
    for (const s of [-1, 1])
      g.add(new THREE.Mesh(tube([on(a + s * w, y0), on(a + s * w * 1.08, y0 + h * 0.4), on(a + s * w * 0.55, y0 + h * 0.78), on(a, y0 + h)], 0.024, false, 40), m))
    pears.push(seat(on(a, y0 + h * 0.42, 0.03), dir(a), 0.135 + h * 0.05))
    tops.push(seat(on(a, y0 + h + 0.085, 0.02), dir(a), i ? 0.07 : 0.1))
    if (i < 4) { const b = a + 0.18; pearls.push([on(b, y0 + 0.2, 0.01), 0.062]); small.push(seat(on(b, y0 + 0.06, 0.02), dir(b), 0.045)) }
  }
  g.add(gems(accent('pear', 'amethyst'), pears), collets('pear', pears, m), gems(accent('round', 'diamond'), tops), collets('round', tops, m), gems(paveMat(), small), balls(pearl(), pearls))
  g.position.y = -0.12
  return wrap(g)
}

export function queenNecklace() {
  const g = new THREE.Group(), m = metalMaterial('gold'), f = V(0, 0, 1)
  const at2 = a => V(sin(a) * 1.28, 0.5 - cos(a) * 1.28, 0.16 * cos(a)), big = [], drops = [], links = [], pearls = [], side = []
  const n = 8
  for (let i = -n; i <= n; i++) {
    const a = i * 0.262, k = 1 - abs(i) / (n + 3), s = 0.085 + 0.1 * k, p = at2(a), o = V(sin(a), -cos(a), 0)
    ;(i % 2 ? side : big).push(seat(p, V(sin(a) * 0.35, 0, 1), s))
    const q = at2(a + 0.131)
    if (i < n) pearls.push([q, 0.034])
    if (abs(i) < 6) {
      const t = 0.1 + 0.13 * k, c = p.clone().addScaledVector(o, s + t * 1.16 + 0.05)
      drops.push(seat(c, f, t, o.clone().negate()))
      links.push([p.clone().addScaledVector(o, s + 0.035), 0.026]); pearls.push([c.clone().addScaledVector(o, t * 0.72 + 0.07), 0.05])
    }
  }
  const tail = []
  for (const s of [-1, 1]) for (let i = 1; i < 20; i++) tail.push([V(s * (1.12 + i * 0.012), 1.12 + i * 0.1, -0.1 - i * 0.02), 0.046])
  g.add(gems(accent('round', 'ruby'), big), collets('round', big, m, 0.15), gems(accent('round', 'diamond'), side), collets('round', side, m, 0.15),
    gems(accent('pear', 'diamond'), drops), collets('pear', drops, m, 0.1), balls(m, links), balls(pearl(), pearls.concat(tail)))
  g.position.y = 0.08
  return wrap(g)
}

function bell(m, k) {
  const g = new THREE.Group(), prof = [[0.04, 0.5], [0.16, 0.47], [0.3, 0.36], [0.41, 0.18], [0.47, 0], [0.5, -0.05], [0.46, -0.08], [0.43, -0.03], [0.36, 0.14], [0.2, 0.32]]
  const dome = new THREE.Mesh(new THREE.LatheGeometry(new THREE.SplineCurve(prof.map(p => new THREE.Vector2(...p))).getPoints(60), 72), m); dome.position.y = -0.36; g.add(dome)
  const rows = [], drops = [], cols = []
  for (const [r, y, n, s, up] of [[0.475, -0.36, 26, 0.05, 0.12], [0.335, -0.06, 18, 0.045, 0.75]])
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU; rows.push(seat(V(sin(a) * r, y, cos(a) * r), V(sin(a), up, cos(a)), s)) }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, d = V(sin(a), 0.42, cos(a)); cols.push(seat(V(sin(a) * 0.425, -0.2, cos(a) * 0.425), d, 0.088)) }
  for (let i = 0; i < 20; i++) { const a = (i / 20) * TAU; drops.push([V(sin(a) * 0.47, -0.5, cos(a) * 0.47), 0.05]) }
  drops.push([V(0, -0.62, 0), 0.085])
  const top = new THREE.Group()
  top.add(gems(accent('round', 'emerald'), [at(V(0, 0, 0), UP, 0.2)]), halo('round', 0.2, m, paveMat(), { stone: 0.044, gap: 0.014 }))
  const t = facing(top); t.position.y = 0.56
  const link = new THREE.Mesh(new THREE.TorusGeometry(0.055, 0.016, 10, 28), m); link.position.y = 0.22; link.rotation.y = PI / 2
  g.add(gems(paveMat(), rows), gems(accent('pear', 'emerald'), cols), collets('pear', cols, m, 0.12), balls(pearl(), drops), t, link)
  g.position.x = k * 0.74
  return g
}
export function bells() {
  const g = new THREE.Group(), m = metalMaterial('gold'), a = bell(m, -1), b = bell(m, 1)
  g.add(a, b); g.position.y = 0.06
  return wrap(g, (t, sway) => { a.rotation.z = sway * 0.14 + sin(t * 1.2) * 0.02; b.rotation.z = sway * 0.14 + sin(t * 1.2 + 0.7) * 0.02 })
}

export function cocktailRing() {
  const g = new THREE.Group(), m = metalMaterial('rose'), s = 0.66
  g.add(new THREE.Mesh(bandGeometry({ width: 0.3, thick: 0.12, taper: 0 }), m))
  g.add(pave(paveMat(), { metal: m, from: 0.42, to: 1.35, size: 0.062, r: 1.055 }).group)
  const h = new THREE.Group(); h.position.y = 1.04 + s * 0.9
  h.add(setting('cushion', s, m), gems(midMat('cushion', 'amethyst'), [at(V(0, 0, 0), UP, s)]), halo('cushion', s, m, paveMat(), { stone: 0.075, gap: 0.03, y: -0.02 }))
  g.add(h); g.position.y = -0.5
  return wrap(g)
}

export function browJewel() {
  const g = new THREE.Group(), m = metalMaterial('gold'), face = new THREE.Group()
  face.add(gems(midMat('round', 'diamond'), [at(V(0, 0.04, 0), UP, 0.4)]), halo('round', 0.4, m, paveMat('ruby'), { stone: 0.07, gap: 0.03 }))
  const petals = [], pearls = [], chain = []
  for (let i = 0; i < 12; i++) { const a = (i / 12) * TAU, d = V(sin(a), cos(a), 0); petals.push(seat(d.clone().multiplyScalar(0.74).setZ(-0.02), V(0, 0, 1), 0.155, d)) }
  const main = facing(face)
  for (let i = -3; i <= 3; i++) {
    const a = i * 0.24, d = V(sin(a), -cos(a), 0), l = 1.03
    pearls.push([d.clone().multiplyScalar(l), 0.042], [d.clone().multiplyScalar(l + 0.12), 0.066 - abs(i) * 0.005])
  }
  for (let i = 0; i < 40; i++) chain.push([V(0, 1.0 + i * 0.085, -i * 0.012), i % 4 ? 0.028 : 0.052])
  g.add(main, gems(accent('pear', 'diamond'), petals), collets('pear', petals, m, 0.12), balls(pearl(), pearls), balls(m, chain))
  g.position.y = -0.15
  return wrap(g)
}

export function peacock() {
  const g = new THREE.Group(), m = metalMaterial('gold'), f = V(0, 0, 1), em = [], sa = [], am = [], dots = []
  const N = 11, root = V(0, -0.52, 0)
  for (let i = 0; i < N; i++) {
    const a = -1.45 + (i / (N - 1)) * 2.9, d = V(sin(a), cos(a), 0), L = 1.38 + 0.12 * cos(a), P = r => root.clone().addScaledVector(d, r).setZ(-0.1)
    g.add(new THREE.Mesh(tube([P(0.1), P(0.5), P(L - 0.2)], 0.02, false, 20), m))
    em.push(seat(P(L), f, 0.235, d.clone().negate())); sa.push(seat(P(L + 0.04).setZ(0.03), f, 0.085))
    am.push(seat(P(0.86), f, 0.1, d.clone().negate()))
    if (i < N - 1) { const b = a + 0.145; dots.push([root.clone().add(V(sin(b) * 1.06, cos(b) * 1.06, -0.1)), 0.04]) }
  }
  const body = [seat(V(0, -0.42, 0.12), f, 0.36, UP)], head = [seat(V(0, 0.12, 0.16), f, 0.12)]
  const crest = []
  for (const k of [-1, 0, 1]) {
    const tip = V(k * 0.13, 0.42 - abs(k) * 0.05, 0.16); crest.push([tip, 0.035])
    g.add(new THREE.Mesh(tube([V(0, 0.2, 0.16), V(k * 0.07, 0.32, 0.16), tip], 0.011, false, 10), m))
  }
  g.add(gems(accent('pear', 'emerald'), em), collets('pear', em, m, 0.1), gems(paveMat('sapphire'), sa), collets('round', sa, m, 0.14), gems(accent('pear', 'amethyst'), am), collets('pear', am, m, 0.13),
    gems(midMat('pear', 'sapphire'), body), collets('pear', body, m, 0.08), gems(accent('round', 'sapphire'), head), collets('round', head, m, 0.12), balls(pearl(), crest.concat(dots)))
  g.position.y = -0.2
  return wrap(g)
}

