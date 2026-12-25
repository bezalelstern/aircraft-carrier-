// Smooth ways of a straight, a turn, a straight, a turn and a straight, as in
// apps/experience/path.js, but quick: the shape of every turn is worked out once and then
// read from a table. The table holds shapes of turns only, so it limits no way.
import { trace } from '../experience/path.js'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  ease = (t) => t * t * (3 - 2 * t),
  ROWS = 200, // a radian
  SPAN = 13 // radians to each side
export function turn(angle, radius, ramp) {
  const top = Math.min(1 / radius, Math.abs(angle) / ramp),
    size = Math.sign(angle) * top,
    level = Math.max(0, Math.abs(angle) / (top || 1) - ramp)
  return {
    length: angle ? level + 2 * ramp : 0,
    k: (s) => (s <= 0 || s >= level + 2 * ramp ? 0 : size * (s < ramp ? ease(s / ramp) : s > level + ramp ? ease((level + 2 * ramp - s) / ramp) : 1)),
  }
}
const tables = new Map()
function table(radius, ramp) {
  const key = radius * 1000 + ramp
  let t = tables.get(key)
  if (t) return t
  t = new Float64Array(2 * (SPAN * ROWS + 1))
  for (let i = 0; i <= SPAN * ROWS; i++) {
    const c = turn(i / ROWS, radius, ramp),
      n = 80,
      d = c.length / n
    let x = 0,
      y = 0,
      h = 0
    for (let j = 0; j < n; j++) {
      const s = j * d,
        mid = h + (d / 2) * c.k(s + d / 4)
      x += Math.cos(mid) * d
      y += Math.sin(mid) * d
      h += d * c.k(s + d / 2)
    }
    t[2 * i] = x
    t[2 * i + 1] = y
  }
  tables.set(key, t)
  return t
}
// Every way with these turns, shortest first. The same as candidates() in path.js.
// most: radians in one turn. rows: how closely it looks for them.
export function candidates(from, to, { radius, radius2 = radius, ramp, ramp2 = ramp, lead = 0, tail = 0, longest = Infinity, most = 1.9 * Math.PI, rows = 360 }) {
  const A1 = table(radius, ramp),
    A2 = table(radius2, ramp2),
    dh = wrap(to.heading - from.heading),
    ax = from.x + Math.cos(from.heading) * lead,
    az = from.z - Math.sin(from.heading) * lead,
    bx = to.x - Math.cos(to.heading) * tail,
    bz = to.z + Math.sin(to.heading) * tail,
    c = Math.cos(from.heading),
    q = Math.sin(from.heading),
    gx = (bx - ax) * c - (bz - az) * q,
    gy = -(bx - ax) * q - (bz - az) * c,
    found = [],
    N = rows,
    lim = most
  for (const loop of [-1, 0, 1]) {
    const total = dh + loop * 2 * Math.PI
    let along = 0
    // How far the straight between the turns misses the goal.
    const side = (A) => {
      const u = Math.abs(A) * ROWS,
        i = u | 0,
        f = u - i,
        px = A1[2 * i] + (A1[2 * i + 2] - A1[2 * i]) * f,
        py = (A1[2 * i + 1] + (A1[2 * i + 3] - A1[2 * i + 1]) * f) * (A < 0 ? -1 : 1),
        B = total - A,
        v = Math.abs(B) * ROWS,
        j = v | 0,
        g = v - j,
        ex = A2[2 * j] + (A2[2 * j + 2] - A2[2 * j]) * g,
        ey = (A2[2 * j + 1] + (A2[2 * j + 3] - A2[2 * j + 1]) * g) * (B < 0 ? -1 : 1),
        C = Math.cos(A),
        S = Math.sin(A),
        rx = gx - px - (ex * C - ey * S),
        ry = gy - py - (ex * S + ey * C)
      along = rx * C + ry * S
      return ry * C - rx * S
    }
    let last = side(-lim),
      A0 = -lim
    for (let i = 1; i <= N; i++) {
      const A = -lim + (2 * lim * i) / N,
        now = side(A)
      if (last * now <= 0 && Math.abs(last - now) < radius + radius2) {
        let lo = A0,
          hi = A
        const sign = Math.sign(last) || -Math.sign(now) || 1
        for (let j = 0; j < 30; j++) {
          const m = (lo + hi) / 2
          if (side(m) * sign > 0) lo = m
          else hi = m
        }
        const m = (lo + hi) / 2,
          off = side(m)
        if (along >= -1e-6 && Math.abs(off) < 1e-3 && Math.abs(total - m) < lim) {
          const one = turn(m, radius, ramp),
            two = turn(total - m, radius2, ramp2),
            length = lead + one.length + Math.max(0, along) + two.length + tail
          if (length < longest) found.push({ from, to, one, two, lead, tail, straight: Math.max(0, along), length })
        }
      }
      last = now
      A0 = A
    }
  }
  return found.sort((p, r) => p.length - r.length)
}
export function plan(from, to, options, accept = () => true) {
  for (const radius of [options.radius].flat())
    for (const c of candidates(from, to, { ...options, radius, radius2: options.radius2 ?? radius })) {
      const path = trace(c, options.step)
      if (accept(path)) return path
    }
  return null
}
