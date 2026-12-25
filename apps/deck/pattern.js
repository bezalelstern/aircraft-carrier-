// The flight from three miles astern to the wires, joined to the solved landing.
// In at 800 ft, a level break ahead of the ship, 600 ft on the downwind leg.
import { trace, read } from '../experience/path.js'
import { sample } from '../experience/flightplan.js'
import { candidates } from './turns.js'

const KNOT = 0.514444,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))

// flights: createPlans() of flightplan.js. pass: another number is another set of gusts.
// at(t) gives the place t seconds after the start. Then run, the landing itself, begins.
// mode: 'landing' for an F/A-18F, 'trap' for an E-2D.
export function inbound(flights, pass, mode = 'landing') {
  flights.settings[mode].pass = pass
  const run = flights.solve(mode),
    to = flights.spot(mode, 0),
    from = { x: -5556, z: 180, heading: 0 },
    LEAD = 5556 + 650,
    way = candidates(from, to, { radius: 1000, ramp: 230, lead: LEAD, tail: 260 }).filter((p) => p.one.k(p.one.length / 2) > 0 && p.two.k(p.two.length / 2) > 0)[0],
    path = trace(way, 4),
    out = LEAD + way.one.length,
    turn = out + way.straight,
    low = run.z[0],
    over = (run.x[30] - run.x[0]) * 2,
    mix = (s, points) => {
      let i = 0
      while (i < points.length - 2 && s > points[i + 1][0]) i++
      const [a, p] = points[i],
        [b, q] = points[i + 1]
      return p + (q - p) * ease((s - a) / (b - a))
    },
    speed = [[0, 300 * KNOT], [LEAD, 300 * KNOT], [out, 175 * KNOT], [turn, 140 * KNOT], [path.length - 260, over], [path.length, over]],
    height = [[0, 244], [LEAD, 244], [out + 200, 183], [turn, 183], [path.length, low]],
    T = [0]
  for (let i = 1; i < path.n; i++) T.push(T[i - 1] + path.step / mix(i * path.step, speed))
  return {
    run,
    seconds: T.at(-1),
    at(t) {
      let i = 0,
        j = T.length - 1
      while (j - i > 1) {
        const m = (i + j) >> 1
        if (T[m] > t) j = m
        else i = m
      }
      const s = (i + clamp((t - T[i]) / (T[j] - T[i]), 0, 1)) * path.step,
        p = read(path, s)
      return { x: p.x, z: p.z, heading: p.heading, y: mix(s, height), fold: 0, state: s < LEAD ? 'initial' : s < turn ? 'downwind' : 'final' }
    },
  }
}
// The landing itself in ship coordinates, t seconds after its start.
export function rollout(run, line, t) {
  const x = sample(run, 'x', t),
    y = sample(run, 'y', t)
  return { x: line.p.x + Math.cos(line.a) * x - Math.sin(line.a) * y, z: line.p.z - Math.sin(line.a) * x - Math.cos(line.a) * y, heading: line.a + sample(run, 'yaw', t), y: sample(run, 'z', t), fold: 0, state: t < run.sum.td ? 'final' : 'landing' }
}
