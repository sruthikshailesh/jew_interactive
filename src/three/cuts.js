// Every stone is a convex solid described only by its facet planes (normal + distance).
// The shader traces light through those planes, so changing the planes re-cuts the stone live.
const { sin, cos, tan, PI, hypot, abs, max } = Math
const TAU = PI * 2
const rad = d => (d * PI) / 180

// Support functions: how far the outline reaches in direction `a`. The long axis is z; a pear's tip is at -z.
const lens = (a, half) => {
  const b = half, R = (1 + b * b) / (2 * b), c = R - b
  const along = abs(sin(a)), across = abs(cos(a))
  return along <= 1 / R ? R - c * across : along
}
export const OUTLINE = {
  round: () => 1,
  oval: a => hypot(0.74 * cos(a), sin(a)),
  cushion: a => 0.95 * (abs(cos(a)) ** 1.35 + abs(sin(a)) ** 1.35) ** (1 / 1.35),
  pear: a => {
    const b = 0.68
    return (sin(a) > 0 ? b : lens(a, b)) * 1.0
  },
  marquise: a => lens(a, 0.52),
  emerald: a => {
    const k = Math.round(a / (PI / 4)) & 7
    return k % 2 ? 1.06 : k % 4 === 0 ? 0.72 : 1
  },
}

// Distance from centre to the outline at angle `a`
export function reach(cut, a) {
  let r = 9
  for (let i = 0; i < 96; i++) {
    if (cut === 'emerald' && i % 12) continue
    const b = (i / 96) * TAU, c = cos(a - b)
    if (c > 0.05) r = Math.min(r, OUTLINE[cut](b) / c)
  }
  return r
}

export function outlinePoints(cut, n, grow = 0) {
  const dense = []
  for (let i = 0; i <= 360; i++) {
    const a = (i / 360) * TAU, r = reach(cut, a) + grow
    dense.push([cos(a) * r, sin(a) * r])
  }
  const len = [0]
  for (let i = 1; i < dense.length; i++) len.push(len[i - 1] + hypot(dense[i][0] - dense[i - 1][0], dense[i][1] - dense[i - 1][1]))
  const out = []
  for (let k = 0, j = 0; k < n; k++) {
    const want = (k / n) * len[360]
    while (len[j + 1] < want) j++
    const f = (want - len[j]) / (len[j + 1] - len[j] || 1)
    out.push([dense[j][0] + f * (dense[j + 1][0] - dense[j][0]), dense[j][1] + f * (dense[j + 1][1] - dense[j][1])])
  }
  return out
}

// A plane at azimuth a whose (radius, height) slope normal is (nr, nh), passing through (r0, y0)
const plane = (a, nr, nh, r0, y0) => {
  const l = hypot(nr, nh)
  nr /= l; nh /= l
  return [nr * cos(a), nh, nr * sin(a), nr * r0 + nh * y0]
}
const CROWN = 0.2955, G = 0.018

// Groups, in fixed order so any cut can morph into any other: 57 polished facets + 16 girdle planes
const groups = [
  ['mains', 8, 0], ['pavMains', 8, 0], ['girdle', 16, 0.5],
  ['upper', 16, 0.5], ['lower', 16, 0.5], ['stars', 8, 0.5],
]
export const FULL = 73

export function cutPlanes(cut) {
  const h = OUTLINE[cut], out = [[0, 1, 0, CROWN]], tag = [0]
  for (const [g, n, off] of groups)
    for (let i = 0; i < n; i++) {
      let a = ((i + off) / n) * TAU
      if (cut === 'emerald') {
        const k = Math.floor(a / (PI / 4) + 0.5 - 1e-6) & 7
        a = (k * PI) / 4
        const r = h(a), st = (deg, r0, y0) => plane(a, sin(rad(deg)), cos(rad(deg)), r - r0, y0)
        const sd = (deg, r0, y0) => plane(a, sin(rad(deg)), -cos(rad(deg)), r - r0, -y0)
        if (g === 'girdle') out.push(plane(a, 1, 0, r, 0))
        if (g === 'upper') out.push(st(47, 0, G))
        if (g === 'mains') out.push(st(38, 0.11, G + 0.11 * tan(rad(47))))
        if (g === 'stars') out.push(st(27, 0.21, G + 0.11 * tan(rad(47)) + 0.1 * tan(rad(38))))
        if (g === 'lower') out.push(i % 2 ? sd(56, 0, G) : sd(48, 0.13, G + 0.13 * tan(rad(56))))
        if (g === 'pavMains') out.push(sd(40, 0.32, G + 0.13 * tan(rad(56)) + 0.19 * tan(rad(48))))
      } else {
        const r = h(a)
        if (g === 'girdle') out.push(plane(a, 1, 0, r, 0))
        if (g === 'mains') out.push(plane(a, CROWN, 0.43 * r, r, G))
        if (g === 'stars') out.push(plane(a, 0.4, r, 0.527 * r, CROWN))
        if (g === 'upper') out.push(plane(a, 0.86, r, r, G))
        if (g === 'pavMains') out.push(plane(a, 0.862, -r, r, -G))
        if (g === 'lower') out.push(plane(a, 0.915, -r, r, -G))
      }
      tag.push({ mains: 0, pavMains: 0, girdle: 0, upper: 1, lower: 1, stars: 2 }[g])
    }
  return { planes: out, tag }
}

// Cheaper stones for accents
export function smallPlanes(cut = 'round', n = 10) {
  const h = OUTLINE[cut], out = [[0, 1, 0, CROWN]]
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU, r = h(a)
    out.push(plane(a, CROWN, 0.43 * r, r, G), plane(a + PI / n, 0.862, -h(a + PI / n), h(a + PI / n), -G))
  }
  return out
}
export function midPlanes(cut) {
  const { planes } = cutPlanes(cut)
  return planes.filter((_, i) => i < 17 || i >= 33)
}

// An uncut crystal: a lopsided octahedron. Each finished facet starts life on one of its faces.
const ROUGH = [
  [1, 1.05, 0.9, 0.86], [-1, 0.95, 1.1, 0.8], [1, 0.9, -1.05, 0.84], [-0.9, 1.1, -1, 0.88],
  [1.1, -0.9, 1, 0.87], [-1, -1.05, 0.85, 0.83], [0.95, -1, -1.1, 0.85], [-1.05, -0.95, -0.95, 0.82],
].map(([x, y, z, d]) => { const l = hypot(x, y, z); return [x / l, y / l, z / l, d] })

export const roughFor = planes => planes.map(p => {
  let best = ROUGH[0], bd = -9
  for (const r of ROUGH) { const d = r[0] * p[0] + r[1] * p[1] + r[2] * p[2]; if (d > bd) { bd = d; best = r } }
  return best
})

export const smooth = t => { t = Math.min(1, max(0, t)); return t * t * (3 - 2 * t) }
const COUNT = [8, 17, 49, 57]
export const facetCount = c => {
  const i = Math.min(2, Math.floor(c)), f = Math.min(1, max(0, c - i))
  return Math.round(COUNT[i] + (COUNT[i + 1] - COUNT[i]) * f)
}

// Small SVG outline for the cut picker, drawn from the same numbers as the stone
export function outlinePath(cut, s = 18) {
  return 'M' + outlinePoints(cut, 64).map(([x, z]) => `${(x * s).toFixed(1)} ${(z * s).toFixed(1)}`).join('L') + 'Z'
}

// Turn facet planes into real polygons, for shadows and for still renders
export function facets(planes) {
  const ps = []
  for (const p of planes) if (!ps.some(q => p[0] * q[0] + p[1] * q[1] + p[2] * q[2] > 0.99999 && Math.abs(p[3] - q[3]) < 1e-4)) ps.push(p)
  const out = []
  for (const p of ps) {
    const n = p, a = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0]
    let u = [n[1] * a[2] - n[2] * a[1], n[2] * a[0] - n[0] * a[2], n[0] * a[1] - n[1] * a[0]]
    const l = hypot(...u); u = u.map(x => x / l)
    const v = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]]
    let poly = [[-4, -4], [4, -4], [4, 4], [-4, 4]].map(([x, y]) => [0, 1, 2].map(i => n[i] * n[3] + u[i] * x + v[i] * y))
    for (const q of ps) {
      if (q === p || !poly.length) continue
      const d = poly.map(k => k[0] * q[0] + k[1] * q[1] + k[2] * q[2] - q[3]), next = []
      poly.forEach((k, i) => {
        const j = (i + 1) % poly.length
        if (d[i] <= 1e-7) next.push(k)
        if ((d[i] > 1e-7) !== (d[j] > 1e-7)) { const t = d[i] / (d[i] - d[j]); next.push(k.map((x, c) => x + (poly[j][c] - x) * t)) }
      })
      poly = next
    }
    if (poly.length > 2) out.push(poly)
  }
  return out
}
