// The solved flights and where they are in ship coordinates. Pure numbers, no renderer:
// flight.js draws them, and the deck map of apps/deck plays them without a model.
import { launch } from '../../Simulation/Web/sim.js'
import { recover } from '../../Landing/Web/recovery.js'
import { circuit } from './circuit.js'
import { E2D, hawkeye, seahawk } from './takeoff.js'
import { hawkeyeLanding, seahawkLanding } from './touchdown.js'

export const KT = 0.514444
const smoothstep = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
// A value of a solved flight at one second. Tables have 60 rows a second.
export function sample(run, key, s) {
  const a = run[key]
  if (!a) return 0 // the landing has no gear or launch bar travel
  const x = Math.max(0, Math.min(a.length - 1.001, (s - (run.sum.begin || 0)) * 60)),
    i = Math.floor(x)
  return (1 - (x - i)) * a[i] + (x - i) * a[i + 1]
}
// Metres that wire i is pulled out. back: seconds that the engine needs to wind it in.
export function pulled(run, i, t, back) {
  const S = run.sum
  if (S.hit == null || i !== S.wire || t < S.hit) return 0
  return t < S.let ? sample(run, 'run', t) : S.left * (1 - smoothstep(t - S.let, 0, back))
}

// catapults: n -> {p: {x, z}, a, end}. recovery: {p, a} of the landing line.
// gear: the wires as recovery.js wants them.
export function createPlans({ catapults, recovery, gear }) {
  // Conditions the panel can change. Wind is over the deck, in knots.
  const settings = {
    catapult: 2,
    launch: { mass: 26000, wind: 25 },
    // rough: gusts and swell, 0..1. pass: another number is another set of gusts.
    hawk: { mass: 23500, wind: 25 },
    helo: { mass: 9500, wind: 25, type: 'MH60R' },
    landing: { mass: 19500, wind: 25, aim: 0, off: 0, rough: 0.3, pass: 1, waveAt: null },
    trap: { mass: 20000, wind: 25, aim: 0, off: 0, rough: 0.3, pass: 1, waveAt: null },
    touch: { mass: 9000, wind: 25, rough: 0.3, pass: 1 },
  }
  const cache = new Map()
  // The launch bar of the E-2D reaches this much farther ahead of its origin than the
  // one of the F/A-18F, so it stands that much farther back on the same shuttle.
  const REACH = E2D.bar - 6.62
  function solve(mode, s = settings[mode]) {
    const key = [mode, settings.catapult, ...Object.values(s)].join()
    if (cache.size > 40) cache.clear()
    if (!cache.has(key))
      cache.set(
        key,
        mode === 'launch'
          ? launch({
              mass: s.mass,
              wind: s.wind * KT,
              deckEnd: catapults[settings.catapult].end,
            })
          : mode === 'hawk'
            ? hawkeye({ mass: s.mass, wind: s.wind * KT, deckEnd: catapults[settings.catapult].end + REACH })
            : mode === 'helo'
              ? seahawk({ mass: s.mass, wind: s.wind * KT })
              : mode === 'touch'
                ? seahawkLanding({ mass: s.mass, wind: s.wind * KT, rough: s.rough, seed: s.pass })
                : pass(s, mode),
      )
    return cache.get(key)
  }
  function pass(s, mode) {
    const r = (mode === 'trap' ? hawkeyeLanding : recover)({
        mass: s.mass,
        wind: s.wind * KT,
        aim: s.aim,
        off: s.off,
        rough: s.rough,
        seed: s.pass,
        waveAt: s.waveAt,
        ...gear,
      }),
      S = r.sum
    // Without a touchdown every later event stays in the future.
    S.td ??= Infinity
    // When the wheels would have touched, so that a wave-off changes nothing before it.
    S.due = Number.isFinite(S.td) ? S.td : s.waveAt == null ? 13.1 : solve(mode, { ...s, waveAt: null }).sum.due
    if (S.hit != null) {
      let i = r.hz.length - 1
      while (i > 0 && !(r.hz[i] > 0)) i--
      S.let = i / 60
      S.left = r.run[i]
      S.leftY = r.hy[i] - gear.yc
      S.up = r.hz[i]
    }
    return r
  }

  // Where a solved flight is at one moment, in ship coordinates.
  function spot(key, s) {
    const r = solve(key),
      T = key === 'launch' ? catapults[settings.catapult] : recovery,
      i = Math.round(s * 60),
      x = r.x[i],
      y = r.y?.[i] || 0 // to port
    return {
      x: T.p.x + Math.cos(T.a) * x - Math.sin(T.a) * y,
      z: T.p.z - Math.sin(T.a) * x - Math.cos(T.a) * y,
      heading: T.a + (r.yaw?.[i] || 0),
    }
  }
  // The state of a solved flight at one moment, in ship coordinates, for the circuit.
  function snapshot(key, s) {
    const r = solve(key),
      T = key === 'launch' ? catapults[settings.catapult] : recovery,
      i = Math.round(s * 60),
      a = Math.max(0, i - 3),
      b = Math.min(r.x.length - 1, i + 3),
      rate = (k) => ((r[k][b] - r[k][a]) * 60) / (b - a),
      state = {
        ...spot(key, i / 60),
        heading: T.a,
        yaw: r.yaw?.[i] || 0,
        bank: r.ail ? -r.roll[i] : 0,
        height: r.z[i],
        climb: rate('z'),
        speed: rate('x'),
        air: r.vair[i],
        accel: key === 'launch' ? rate('vair') : 0,
      }
    for (const k of ['th', 'al', 'thr', 'ab', 'gear', 'flaps', 'hook', 'pitch', 'rudder']) state[k] = r[k]?.[i] || 0
    state.roll = (r.ail || r.roll)[i] // the ailerons
    return state
  }
  // From this moment of the launch, or from the start of a broken off approach, to
  // the start of the approach.
  const pattern = (from, again) =>
    circuit(again ? snapshot('landing', 0) : snapshot('launch', from), snapshot('landing', 0), {
      wind: settings.landing.wind * KT,
      mass: settings.landing.mass,
      again,
    })
  return { settings, solve, spot, snapshot, pattern, REACH }
}
