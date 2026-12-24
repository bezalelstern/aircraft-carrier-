// The flight between a launch and the next approach: a small clearing turn, a left
// turn onto the downwind leg at 600 ft, and a left turn that comes down into the
// glide path. It starts and ends in the exact state of the two solved flights, so
// the three play as one. A drawn flight with physical attitude: angle of attack,
// bank and thrust follow from speed, turn and climb, with the constants of
// Simulation/Web/sim.js. The ship frame is used, with the wind over the deck.
import { candidates, trace, join, read } from './path.js'
import { F18 } from '../../Simulation/Web/sim.js'

const G = 9.81,
  RHO = 1.225,
  D = Math.PI / 180,
  FEET = 0.3048
export const PATTERN = 600 * FEET // downwind height
const RADIUS = 980, // metres, about 30 degrees of bank at 145 knots
  RAMP = 230 // roll in and out over about three seconds
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ease = (t) => {
    t = clamp(t, 0, 1)
    return t * t * (3 - 2 * t)
  }
// A smooth curve through points [s, value, slope]. A missing slope is levelled at
// a peak and follows the neighbours elsewhere, so the curve never overshoots.
export function curve(points) {
  const m = points.map((p, i) => {
    if (p[2] != null) return p[2]
    const a = points[i - 1],
      b = points[i + 1],
      u = (p[1] - a[1]) / (p[0] - a[0]),
      v = (b[1] - p[1]) / (b[0] - p[0])
    return u * v <= 0 ? 0 : (2 * u * v) / (u + v)
  })
  return (s) => {
    let i = 0
    while (i < points.length - 2 && s > points[i + 1][0]) i++
    const [a, p] = points[i],
      [b, q] = points[i + 1],
      h = b - a,
      t = clamp((s - a) / h, 0, 1)
    // Straight on beyond both ends.
    if (s < a) return p + m[i] * (s - a)
    if (s > b) return q + m[i + 1] * (s - b)
    return (
      p * (1 + 2 * t) * (1 - t) ** 2 + q * t * t * (3 - 2 * t) + h * t * (1 - t) * (m[i] * (1 - t) - m[i + 1] * t)
    )
  }
}

// from and to: {x, z, heading, height, climb (vertical speed), speed (over the
// ship, along the track), air (airspeed), th, al, thr, ab}. again: from is an
// approach that is broken off, not a launch.
export function circuit(from, to, { wind, mass = 19500, again = false }) {
  const ahead = again ? 900 : 1000,
    aside = again ? 0 : 75, // to starboard, clear of the bow
    c = Math.cos(from.heading),
    q = -Math.sin(from.heading),
    level = {
      x: from.x + c * ahead - q * aside,
      z: from.z + q * ahead + c * aside,
      heading: from.heading,
    }
  const legs = []
  if (aside) legs.push(trace(candidates(from, level, { radius: 1600, ramp: 160 })[0], 2))
  // The turns to the left with the shortest way round.
  const loop = candidates(aside ? level : from, to, { radius: RADIUS, ramp: RAMP, lead: aside ? 40 : ahead, tail: 260 }).filter(
    (p) => p.one.k(p.one.length / 2) > 0 && p.two.k(p.two.length / 2) > 0,
  )[0]
  legs.push(trace(loop, 2))
  const path = join(...legs),
    L = path.length,
    first = L - loop.length,
    turned = first + loop.lead + loop.one.length, // end of the crosswind turn
    base = turned + loop.straight, // start of the final turn
    final = L - loop.tail
  const glide = to.climb / to.speed,
    line = to.height - glide * loop.tail
  const height = curve([
    [0, from.height, from.climb / from.speed],
    [first + loop.lead + loop.one.length * 0.55, PATTERN, 0],
    [base - Math.min(500, loop.straight * 0.3), PATTERN, 0],
    [(base + final) / 2, (PATTERN + line) / 2 + 12],
    [final, line, glide],
    [L, to.height, glide],
  ])
  const speed = curve([
    [0, from.air, from.accel / from.speed || 0],
    [first + loop.lead * 0.5, again ? 80 : 104],
    [turned, 84],
    [base, 75],
    [(base + final) / 2, 70.5],
    [final, to.air, 0],
    [L, to.air, 0],
  ])
  // Integrate in time. The wind turns with the ship's own two flights at both ends.
  const keys = ['x', 'z', 'y', 'heading', 'th', 'bank', 'vair', 'g', 'al', 'gear', 'flaps', 'hook', 'pitch', 'roll', 'rudder', 'thr', 'ab', 's'],
    rows = Object.fromEntries(keys.map((k) => [k, []]))
  const ground = (s) => {
    const p = read(path, s),
      blow = from.heading + (to.heading - from.heading) * ease((s / L - 0.3) / 0.6),
      air = speed(s),
      a = p.heading - blow,
      cross = wind * Math.sin(a),
      slope = (height(s + 1) - height(s - 1)) / 2,
      flat = air / Math.hypot(1, slope)
    return { p, air, slope, v: Math.sqrt(Math.max(1, flat * flat - cross * cross)) - wind * Math.cos(a), crab: -Math.asin(clamp(cross / flat, -1, 1)) }
  }
  // Fly it once for the time, then choose a step that ends exactly at the end.
  const next = (s, dt) => s + ground(Math.min(L, s + (ground(s).v * dt) / 2)).v * dt
  let whole = 0,
    way = 0
  for (; way < L; whole += 1 / 30) {
    const to_ = next(way, 1 / 30)
    if (to_ >= L) {
      whole += (L - way) / (to_ - way) / 30
      break
    }
    way = to_
  }
  const count = Math.ceil(whole * 30),
    dt = whole / count
  let s = 0,
    wasBank = 0,
    wasAir = from.air
  const f = F18
  for (let i = 0; i <= count; i++) {
    const g = ground(s),
      t = i * dt,
      now = g.v,
      k = g.p.k,
      turn = k * now * now,
      hh = 14,
      lift = (Math.atan((height(s + hh) - height(s)) / hh) - Math.atan((height(s) - height(s - hh)) / hh)) / hh,
      up = G + lift * now * now,
      bank = Math.atan2(turn, up),
      load = Math.hypot(turn, up) / G,
      // Gear up after a launch and down again abeam the ship. Half flaps between.
      flaps = again ? 1 : 0.5 + 0.5 * ease((s - turned - 60) / 420),
      CL0 = 0.12 + 0.65 * flaps,
      CD0 = 0.03 + 0.06 * flaps,
      press = 0.5 * RHO * g.air ** 2 * f.S,
      al = clamp(((load * mass * G) / press - CL0) / f.CLa, -0.05, 0.3),
      gam = Math.atan(g.slope),
      accel = i ? (g.air - wasAir) / dt : from.accel || 0,
      drag = press * (CD0 + f.kInd * (CL0 + f.CLa * al) ** 2),
      thrust = drag + mass * (accel + G * Math.sin(gam)),
      rate = i ? (bank - wasBank) / dt : 0
    const row = {
      x: g.p.x,
      z: g.p.z,
      y: height(s),
      heading: g.p.heading + g.crab + al * Math.sin(bank),
      th: gam + al * Math.cos(bank),
      bank,
      vair: g.air,
      g: load,
      al,
      gear: again ? 0 : 1 - ease((s - turned) / 480),
      flaps,
      hook: again ? 1 : ease((s - turned - 260) / 240),
      pitch: clamp(0.12 + 0.5 * (load - 1), -1, 1) + 0.03 * Math.sin(t * 1.9),
      roll: clamp(-rate * 2.4, -1, 1) + 0.03 * Math.sin(t * 2.6),
      rudder: clamp(bank * 0.12, -0.3, 0.3),
      thr: clamp((thrust - f.idle) / (f.mil - f.idle), 0, 1),
      ab: 0,
      s,
    }
    for (const key of keys) rows[key].push(row[key])
    wasBank = bank
    wasAir = g.air
    // Midpoint step.
    s = i === count - 1 ? L : Math.min(L, next(s, dt))
  }
  const n = rows.x.length,
    seconds = (n - 1) * dt
  // The solved flights own both ends. Any small difference fades over a few seconds.
  const blend = (key, a, b, over = 2.5) => {
    const r = rows[key],
      da = a - r[0],
      db = b - r[n - 1]
    for (let i = 0; i < n; i++) r[i] += da * (1 - ease((i * dt) / over)) + db * ease(1 - (seconds - i * dt) / over)
  }
  blend('th', from.th, to.th)
  blend('al', from.al, to.al)
  const near = (h, r) => h + 2 * Math.PI * Math.round((r - h) / (2 * Math.PI))
  blend('heading', near(from.heading + (from.yaw || 0), rows.heading[0]), near(to.heading + (to.yaw || 0), rows.heading[n - 1]))
  blend('bank', from.bank || 0, to.bank || 0)
  blend('thr', from.thr, to.thr)
  blend('ab', from.ab, to.ab, 3.5)
  for (const key of ['gear', 'flaps', 'hook', 'pitch', 'roll', 'rudder']) if (from[key] != null) blend(key, from[key], to[key], key === 'gear' ? 3.5 : 4)
  for (const key of keys) rows[key] = Float32Array.from(rows[key])
  return {
    ...rows,
    fps: 1 / dt,
    again,
    seconds,
    length: L,
    marks: { turned: when(rows.s, turned, dt), base: when(rows.s, base, dt), final: when(rows.s, final, dt), abeam: when(rows.s, (turned + base) / 2, dt) },
  }
}
const when = (s, at, dt) => s.findIndex((v) => v >= at) * dt
