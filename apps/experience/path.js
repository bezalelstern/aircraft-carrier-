// Smooth paths for one pair of wheels or one aircraft in flight: a straight, a turn,
// a straight, a turn, a straight. The turns begin and end gradually, so nose wheels
// and wings never jump. Pure numbers, no renderer. Metres, radians, ship coordinates:
// x forward, z starboard. Heading 0 is the bow, positive is to port.
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const ease = (t) => t * t * (3 - 2 * t)

// Curvature along one turn by angle: up over one ramp, level, and down again.
// A small turn never reaches the full curvature.
function turn(angle, radius, ramp) {
  const top = Math.min(1 / radius, Math.abs(angle) / ramp),
    size = Math.sign(angle) * top,
    level = Math.max(0, Math.abs(angle) / (top || 1) - ramp)
  return {
    length: angle ? level + 2 * ramp : 0,
    k: (s) =>
      s <= 0 || s >= level + 2 * ramp
        ? 0
        : size * (s < ramp ? ease(s / ramp) : s > level + ramp ? ease((level + 2 * ramp - s) / ramp) : 1),
  }
}
// Where a turn that starts at the origin with heading 0 ends.
function offset(t, n = 80) {
  let x = 0,
    y = 0,
    h = 0
  const d = t.length / n
  for (let i = 0; i < n; i++) {
    const s = i * d,
      mid = h + (d / 2) * t.k(s + d / 4)
    x += Math.cos(mid) * d
    y += Math.sin(mid) * d
    h += d * t.k(s + d / 2)
  }
  return [x, y]
}
const spin = ([x, y], a) => [x * Math.cos(a) - y * Math.sin(a), x * Math.sin(a) + y * Math.cos(a)]

// Every way to get from one place to the other with these turns, shortest first.
// lead and tail: straight metres at both ends.
export function candidates(from, to, { radius, radius2 = radius, ramp, ramp2 = ramp, lead = 0, tail = 0 }) {
  const dh = wrap(to.heading - from.heading),
    // Work in the frame of the start, y to port.
    a = [
      from.x + Math.cos(from.heading) * lead,
      from.z - Math.sin(from.heading) * lead,
    ],
    b = [to.x - Math.cos(to.heading) * tail, to.z + Math.sin(to.heading) * tail],
    goal = spin([b[0] - a[0], -(b[1] - a[1])], -from.heading),
    found = [],
    N = 360
  for (const loop of [-1, 0, 1]) {
    const total = dh + loop * 2 * Math.PI
    // The straight between the turns has to point at the goal.
    const miss = (A) => {
      const p = offset(turn(A, radius, ramp)),
        q = spin(offset(turn(total - A, radius2, ramp2)), A),
        r = [goal[0] - p[0] - q[0], goal[1] - p[1] - q[1]]
      return { side: r[1] * Math.cos(A) - r[0] * Math.sin(A), along: r[0] * Math.cos(A) + r[1] * Math.sin(A) }
    }
    const lim = 1.9 * Math.PI
    let last = miss(-lim),
      A0 = -lim
    for (let i = 1; i <= N; i++) {
      const A = -lim + (2 * lim * i) / N,
        now = miss(A)
      if (last.side * now.side <= 0 && Math.abs(last.side - now.side) < radius + radius2) {
        let lo = A0,
          hi = A,
          sign = Math.sign(last.side) || -Math.sign(now.side) || 1
        for (let j = 0; j < 40; j++) {
          const m = (lo + hi) / 2
          if (miss(m).side * sign > 0) lo = m
          else hi = m
        }
        const m = (lo + hi) / 2,
          { along, side } = miss(m)
        if (along >= -1e-6 && Math.abs(side) < 1e-3 && Math.abs(total - m) < 1.9 * Math.PI) {
          const one = turn(m, radius, ramp),
            two = turn(total - m, radius2, ramp2)
          found.push({ from, to, one, two, lead, tail, straight: Math.max(0, along), length: lead + one.length + Math.max(0, along) + two.length + tail })
        }
      }
      last = now
      A0 = A
    }
  }
  return found.sort((p, q) => p.length - q.length)
}

// Points along a candidate, close enough together to read by interpolation.
export function trace(plan, step = 0.05) {
  const { from, to, one, two, lead, straight, length } = plan,
    n = Math.max(2, Math.ceil(length / step)),
    d = length / n,
    a = lead,
    b = a + one.length + straight,
    k = (s) => one.k(s - a) + two.k(s - b),
    out = { n: n + 1, step: d, length, x: new Float64Array(n + 1), z: new Float64Array(n + 1), heading: new Float64Array(n + 1), k: new Float64Array(n + 1) }
  let x = from.x,
    z = from.z,
    h = from.heading
  for (let i = 0; i <= n; i++) {
    const s = i * d
    out.x[i] = x
    out.z[i] = z
    out.heading[i] = h
    out.k[i] = k(s)
    const mid = h + (d / 2) * k(s + d / 4)
    x += Math.cos(mid) * d
    z -= Math.sin(mid) * d
    h += d * k(s + d / 2)
  }
  // Spread the rounding error, so that the end is exact.
  const ex = to.x - out.x[n],
    ez = to.z - out.z[n],
    eh = wrap(to.heading - out.heading[n])
  for (let i = 0; i <= n; i++) {
    out.x[i] += (ex * i) / n
    out.z[i] += (ez * i) / n
    out.heading[i] += (eh * i) / n
  }
  out.error = Math.hypot(ex, ez)
  return out
}
// Two paths one after the other.
export function join(...paths) {
  const total = paths.reduce((s, p) => s + p.n - 1, 1),
    out = { n: total, length: paths.reduce((s, p) => s + p.length, 0), s: new Float64Array(total) }
  for (const key of ['x', 'z', 'heading', 'k']) out[key] = new Float64Array(total)
  let i = 0,
    s = 0,
    shift = 0
  for (const p of paths) {
    // Headings stay continuous over a full circle.
    if (i) shift = 2 * Math.PI * Math.round((out.heading[i - 1] - p.heading[0]) / (2 * Math.PI))
    for (let j = i ? 1 : 0; j < p.n; j++, i++) {
      out.x[i] = p.x[j]
      out.z[i] = p.z[j]
      out.heading[i] = p.heading[j] + shift
      out.k[i] = p.k[j]
      out.s[i] = s + (p.s ? p.s[j] : j * p.step)
    }
    s += p.length
  }
  return out
}
// The shortest path that the caller accepts. radii: preferred ones first.
export function plan(from, to, options, accept = () => true) {
  for (const radius of [options.radius].flat())
    for (const c of candidates(from, to, { ...options, radius, radius2: options.radius2 ?? radius })) {
      const path = trace(c, options.step)
      if (accept(path)) return path
    }
  return null
}

// How a vehicle moves along a path: slow in bends, gentle at both ends.
// Returns the time table; at(t) gives the distance covered.
export function pace(path, { top, accel = 0.6, brake = accel, side = 0.6 }) {
  const n = path.n,
    d = path.length / (n - 1),
    v = new Float64Array(n),
    time = new Float64Array(n)
  for (let i = 0; i < n; i++) v[i] = Math.min(top, Math.sqrt(side / Math.max(1e-6, Math.abs(path.k[i]))))
  v[0] = v[n - 1] = 0
  for (let i = 1; i < n; i++) v[i] = Math.min(v[i], Math.sqrt(v[i - 1] ** 2 + 2 * accel * d))
  for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] ** 2 + 2 * brake * d))
  for (let i = 1; i < n; i++) time[i] = time[i - 1] + (2 * d) / (v[i] + v[i - 1])
  let i = 0
  const seconds = time[n - 1]
  return {
    seconds,
    at(t) {
      if (t >= seconds) return path.length
      if (t <= 0) return 0
      if (time[i] > t) i = 0
      while (time[i + 1] < t) i++
      // Constant acceleration between two points.
      const u = t - time[i],
        a = (v[i + 1] - v[i]) / (time[i + 1] - time[i])
      return i * d + v[i] * u + (a * u * u) / 2
    },
  }
}
// Values at distance s along a path or along any table with the same spacing.
export function read(path, s) {
  const u = Math.min(path.n - 1.000001, Math.max(0, (s / path.length) * (path.n - 1))),
    i = Math.floor(u),
    f = u - i,
    out = {}
  for (const key in path) {
    const a = path[key]
    if (a instanceof Float64Array) out[key] = a[i] + (a[i + 1] - a[i]) * f
  }
  return out
}
