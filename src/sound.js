// Glass pings, synthesised. Silent until the visitor turns sound on.
let ctx, on = false, last = 0
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21]
export const setSound = v => {
  on = v
  if (v) { ctx ??= new (window.AudioContext || window.webkitAudioContext)(); ctx.resume(); ping(5); setTimeout(() => ping(7), 90) }
}
export function ping(step = 0, vol = 0.05) {
  if (!on || !ctx) return
  const t = ctx.currentTime
  if (t - last < 0.04) return
  last = t
  const f = 880 * 2 ** (SCALE[((step % 10) + 10) % 10] / 12)
  for (const [m, g, d] of [[1, 1, 1.4], [2.76, 0.35, 0.7], [5.4, 0.16, 0.3]]) {
    const o = ctx.createOscillator(), a = ctx.createGain()
    o.frequency.value = f * m
    a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(vol * g, t + 0.004); a.gain.exponentialRampToValueAtTime(0.0001, t + d)
    o.connect(a).connect(ctx.destination); o.start(t); o.stop(t + d)
  }
}
