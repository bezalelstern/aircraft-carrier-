// Sound material: recordings stretched into loops without an audible repeat, and
// computed textures for what no free recording was found for.
import { jetNoise } from '../../../Aircraft/F18F/Viewer/sound.js'

export const chance = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed)
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}
// To a buffer with a given RMS level.
function put(ctx, x, rms = 0.1) {
  let e = 0
  for (const v of x) e += v * v
  const k = rms / Math.sqrt(e / x.length || 1),
    b = ctx.createBuffer(1, x.length, ctx.sampleRate),
    o = b.getChannelData(0)
  for (let i = 0; i < x.length; i++) o[i] = x[i] * k
  return b
}
// Overlapping pieces of a recording in random order. size in seconds: long enough to keep
// the character, an engine needs several firing strokes.
function stretch(src, rate, seconds, size, seed) {
  const r = chance(seed),
    n = Math.round(rate * seconds),
    g = Math.round(rate * size),
    h = g >> 1,
    steps = Math.round(n / h),
    o = new Float32Array(steps * h)
  for (let k = 0; k < steps; k++) {
    const s = Math.floor(r() * (src.length - g - 1))
    for (let i = 0; i < g; i++) o[(k * h + i) % o.length] += src[s + i] * Math.sin((Math.PI * i) / g)
  }
  return o
}
// Multiply a loop by a slow random swell that closes on itself.
function swell(x, rate, hertz, depth, seed) {
  const r = chance(seed),
    n = Math.max(3, Math.round((x.length / rate) * hertz)),
    p = Array.from({ length: n }, () => 1 - depth * r())
  for (let i = 0; i < x.length; i++) {
    const f = (i / x.length) * n,
      a = Math.floor(f),
      u = f - a
    x[i] *= p[a % n] + (p[(a + 1) % n] - p[a % n]) * u * u * (3 - 2 * u)
  }
  return x
}
const mix = (...rows) => {
  const o = new Float32Array(rows[0][0].length)
  for (const [x, k] of rows) for (let i = 0; i < o.length; i++) o[i] += k * x[i % x.length]
  return o
}

export function createBank(ctx, rec) {
  const R = ctx.sampleRate,
    noise = (sec, f, seed) => jetNoise(R, sec, f, 0, seed),
    of = (b) => b.getChannelData(0),
    B = {}
  // Loops
  B.diesel = put(ctx, stretch(of(rec.diesel), R, 8, 0.9, 5))
  B.idle = put(ctx, stretch(of(rec.idle), R, 9, 0.36, 3))
  B.turbine = put(ctx, stretch(of(rec.turbine), R, 9, 0.36, 7))
  B.howl = put(ctx, stretch(of(rec.wind), R, 14, 1.8, 9))
  B.exhaust = put(ctx, noise(8.3, 150, 31))
  // Gusts tear at the ears: deep, uneven.
  B.buffet = put(ctx, swell(noise(12.7, 65, 33), R, 2.6, 0.75, 34))
  B.air = put(ctx, swell(noise(11.3, 700, 35), R, 0.7, 0.45, 36))
  // Water along a steel side: a body, foam above it, and swells of a few seconds.
  B.water = put(ctx, swell(mix([noise(13.1, 260, 41), 1], [noise(13.1, 900, 42), 0.62], [noise(13.1, 2600, 43), 0.3]), R, 0.5, 0.6, 44))
  // Fans of the island: blade tones under rushing air.
  {
    const n = Math.round(R * 6),
      a = noise(6, 420, 51),
      x = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const t = i / R
      let s = 0
      // Whole periods in 6 s, so that the loop closes.
      for (const [f, k] of [[59.5, 0.5], [119, 1], [238, 0.4], [357, 0.22], [178.5, 0.3]]) s += k * Math.sin(2 * Math.PI * f * t)
      x[i] = a[i] + 0.55 * s
    }
    B.fans = put(ctx, x)
  }
  // The shuttle in its slot: rushing, with a flutter from the cover plates it passes.
  {
    const x = noise(4, 240, 61)
    for (let i = 0; i < x.length; i++) {
      const u = ((i / R) * 20) % 1
      x[i] *= 0.45 + 1.3 * Math.exp(-u * 7)
    }
    B.track = put(ctx, x)
  }
  // Start unit: a small gas turbine that only screams.
  {
    const n = Math.round(R * 5),
      a = noise(5, 1700, 71),
      b = noise(5, 260, 72),
      x = new Float32Array(n)
    for (let i = 0; i < n; i++) {
      const t = i / R
      x[i] = a[i] * 0.8 + b[i] * 0.55 + 0.9 * Math.sin(2 * Math.PI * 1840 * t) + 0.35 * Math.sin(2 * Math.PI * 3680 * t) + 0.4 * Math.sin(2 * Math.PI * 920.4 * t)
    }
    B.start = put(ctx, x)
  }
  // Single hits
  B.clang = rec.clang1
  B.plate = rec.clang2
  B.pipe = rec.pipe
  // A blow that a deck passes on: pressure step and a falling tone, driven hard.
  {
    const n = Math.round(R * 1.8),
      r = chance(81),
      x = new Float32Array(n)
    let p = 0,
      y = 0
    for (let i = 0; i < n; i++) {
      const t = i / R
      p += (2 * Math.PI * (33 + 92 * Math.exp(-t / 0.045))) / R
      y += 0.09 * (r() * 2 - 1 - y)
      const ring = Math.sin(2 * Math.PI * 61.3 * t) * Math.exp(-t / 0.5) + 0.7 * Math.sin(2 * Math.PI * 96.7 * t + 1) * Math.exp(-t / 0.38) + 0.4 * Math.sin(2 * Math.PI * 151 * t + 2) * Math.exp(-t / 0.25)
      x[i] = Math.tanh(1.7 * (Math.sin(p) * Math.exp(-t / 0.22) + 4 * y * Math.exp(-t / 0.05) + 0.32 * ring)) * Math.min(1, (n - i) / (R * 0.05))
    }
    B.blow = put(ctx, x, 0.12)
  }
  // Open space: single returns from steel walls, then a thin tail from the sea.
  const N = Math.round(R * 2.4),
    ir = ctx.createBuffer(2, N, R)
  for (let c = 0; c < 2; c++) {
    const o = ir.getChannelData(c),
      r = chance(91 + c)
    let y = 0
    for (let i = 0; i < N; i++) {
      const t = i / R
      y += (0.05 + 0.3 * Math.exp(-t * 3)) * (r() * 2 - 1 - y)
      o[i] = t < 0.05 ? 0 : y * 0.055 * Math.exp(-t / 0.55) * Math.min(1, (t - 0.05) / 0.12) * Math.min(1, (N - i) / (R * 0.2))
    }
    for (const [at, k] of c ? [[0.071, 0.2], [0.186, 0.34], [0.312, 0.17]] : [[0.058, 0.24], [0.203, 0.3], [0.347, 0.14]])
      for (let i = 0; i < 90; i++) o[Math.round(at * R) + i] += k * (r() * 2 - 1) * 0.22 * Math.exp(-i / 26)
  }
  B.space = ir
  return B
}
