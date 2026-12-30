// Numbers of one benchmark scenario. No renderer, so that Node can test it.
export const TARGETS = { viewer: { median: 1000 / 30, p95: 50 }, film: { median: 1000 / 24, p95: 50 } }

// The value below which the share q of the samples lies, between the two nearest.
export function percentile(values, q) {
  if (!values.length) return null
  const v = [...values].sort((a, b) => a - b),
    i = (v.length - 1) * q,
    k = Math.floor(i)
  return v[k] + (v[Math.min(v.length - 1, k + 1)] - v[k]) * (i - k)
}
const round = (x, n = 1) => (x == null ? null : Math.round(x * 10 ** n) / 10 ** n)
const spread = (v) => (v.length ? { median: round(percentile(v, 0.5)), p95: round(percentile(v, 0.95)) } : null)

// samples: milliseconds between pictures, in JavaScript and on the graphics card, and counters.
export function summary({ intervals, cpu, gpu, calls, triangles }, kind = 'viewer') {
  const total = intervals.reduce((a, b) => a + b, 0),
    ms = {
      median: round(percentile(intervals, 0.5)),
      p95: round(percentile(intervals, 0.95)),
      p99: round(percentile(intervals, 0.99)),
      worst: round(percentile(intervals, 1)),
    },
    t = TARGETS[kind]
  return {
    frames: intervals.length,
    seconds: round(total / 1000),
    fps: total ? round((intervals.length * 1000) / total) : 0,
    ms,
    over100: intervals.filter((x) => x > 100).length,
    cpu: spread(cpu),
    gpu: spread(gpu),
    calls: round(percentile(calls, 0.5), 0),
    triangles: round(percentile(triangles, 0.5), 0),
    // A screen at 30 Hz shows 33.3 ms, so half a millisecond of play is allowed.
    meets: ms.median != null && ms.median <= t.median + 0.5 && ms.p95 <= t.p95 + 0.5,
  }
}

export const software = (name) => /swiftshader|llvmpipe|softpipe|software|basic render/i.test(name || '')

// The first scenario runs again at the end. A larger gap says the computer was busy or got warm.
export const drift = (first, again) => (first && again ? round((again.ms.median / first.ms.median - 1) * 100) : null)

// The middle value of each name in a list of {name: number}. A part that a picture lacks counts as 0.
export function medians(rows) {
  const names = [...new Set(rows.flatMap((r) => Object.keys(r)))]
  if (!names.length) return null
  return Object.fromEntries(names.map((n) => [n, round(percentile(rows.map((r) => r[n] ?? 0), 0.5), 2)]))
}
