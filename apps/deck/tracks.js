// The planned event as a small table, and the deck at any moment read from it.
// A track is a list of [time, value, value, ...] with straight lines between.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Drop every row that the line between its neighbours meets within the tolerance.
export function thin(rows, tolerance) {
  if (rows.length < 3) return rows
  const keep = new Uint8Array(rows.length),
    todo = [[0, rows.length - 1]]
  keep[0] = keep[rows.length - 1] = 1
  while (todo.length) {
    const [a, b] = todo.pop(),
      A = rows[a],
      B = rows[b]
    let worst = 1,
      at = -1
    for (let i = a + 1; i < b; i++) {
      const u = (rows[i][0] - A[0]) / (B[0] - A[0])
      for (let k = 1; k < A.length; k++) {
        const off = Math.abs(rows[i][k] - A[k] - (B[k] - A[k]) * u) / tolerance[k - 1]
        if (off > worst) {
          worst = off
          at = i
        }
      }
    }
    if (at < 0) continue
    keep[at] = 1
    todo.push([a, at], [at, b])
  }
  return rows.filter((_, i) => keep[i])
}

// The result of planCycle() as plain data.
export function bake(plan) {
  const { start, end } = plan,
    round = (v, n) => +v.toFixed(n),
    skip = [plan.launched, Math.min(...plan.steps.filter((s) => /Comes in/.test(s[2])).map((s) => s[0])) - 5]
  const track = (a, keys, tolerance, digits) => {
    const rows = []
    let turn = 0
    const add = (t, p) => {
      if (keys.includes('heading') && rows.length) turn = rows.at(-1)[3] + wrap(p.heading - rows.at(-1)[3])
      else turn = p.heading
      rows.push([t, ...keys.map((k) => (k === 'heading' ? turn : p[k] || 0))])
    }
    add(start, a.first)
    for (const q of a.parts) {
      const from = rows.length
      for (let t = q.t0; t < q.t1; t += 0.2) add(t, q.at(t))
      add(q.t1, q.end)
      rows.splice(from, rows.length - from, ...thin(rows.slice(from), tolerance))
    }
    return rows.map((r) => r.map((v, i) => round(v, i ? digits[i - 1] : 2)))
  }
  const jets = plan.jets.map((a) => {
    const states = [[start, 'parked']]
    for (const q of a.parts) for (let t = q.t0; t <= q.t1; t += 0.25) {
      const s = q.at(t).state
      if (s !== states.at(-1)[1]) states.push([round(t, 2), s])
    }
    return { id: a.id, track: track(a, ['x', 'z', 'heading', 'y', 'fold'], [0.03, 0.03, 0.004, 0.3, 0.02], [2, 2, 4, 1, 2]), states }
  })
  const tractors = plan.actors.filter((a) => a.kind === 'tractor').map((a) => ({ id: a.id, track: track(a, ['x', 'z', 'heading'], [0.02, 0.02, 0.006], [2, 2, 4]) }))
  const value = (fn) => {
    const rows = []
    for (const [a, b] of [[start, skip[0] + 30], [skip[1], end]]) for (let t = a; t <= b; t += 0.1) rows.push([round(t, 1), round(fn(t), 2)])
    return thin(rows, [0.3])
  }
  return {
    about: 'Eight F/A-18F: launch, recovery and respot. Made by tools/deck-cycle.mjs, never edited by hand.',
    start: round(start, 1),
    end: round(end, 1),
    skip: skip.map((t) => round(t, 1)),
    jets,
    tractors,
    tows: plan.tows.map((t) => ({ ...t, t0: round(t.t0, 1), t1: round(t.t1, 1) })),
    launches: plan.launches.map((l) => ({ jet: l.jet, cat: l.cat, t: round(l.fire, 1) })),
    landings: plan.landings.map((l) => ({ jet: l.jet, t: round(l.td, 1), wire: l.wire + 1, clear: round(l.clear, 1) })),
    deflectors: [1, 2, 3, 4].map((n) => value((t) => plan.deflector(n, t))),
    shuttles: [1, 2, 3, 4].map((n) => value((t) => plan.shuttle(n, t))),
    wires: [0, 1, 2].map((i) => value((t) => plan.wire(i, t))),
    steps: plan.steps,
  }
}

// Row of a track at one moment, without the time.
export function look(rows, t) {
  let a = 0,
    b = rows.length - 1
  if (t <= rows[0][0]) return rows[0].slice(1)
  if (t >= rows[b][0]) return rows[b].slice(1)
  while (b - a > 1) {
    const m = (a + b) >> 1
    if (rows[m][0] > t) b = m
    else a = m
  }
  const u = (t - rows[a][0]) / (rows[b][0] - rows[a][0] || 1)
  return rows[a].slice(1).map((v, i) => v + (rows[b][i + 1] - v) * u)
}
export const stateAt = (states, t) => states.findLast((s) => s[0] <= t)?.[1] ?? states[0][1]

export function moment(c, t) {
  return {
    jets: c.jets.map((j) => {
      const [x, z, heading, y, fold] = look(j.track, t)
      return { id: j.id, x, z, heading, y, fold, state: stateAt(j.states, t) }
    }),
    tractors: c.tractors.map((q) => look(q.track, t)),
    tows: c.tows.filter((w) => t >= w.t0 && t <= w.t1).map((w) => [c.jets.findIndex((j) => j.id === w.jet), c.tractors.findIndex((q) => q.id === w.tractor)]),
    deflectors: c.deflectors.map((d) => look(d, t)[0]),
    shuttles: c.shuttles.map((d) => look(d, t)[0]),
    wires: c.wires.map((d) => look(d, t)[0]),
    lifts: [0, 0, 0],
  }
}
