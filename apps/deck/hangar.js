// What happens in the hangar while a lift is down: chains off, the broken aircraft is towed in,
// the ready one is pushed out onto the platform, chains on. Then the crew makes room for the
// next exchange. handler.js only decides when a lift moves and which aircraft it carries. This
// file fills the minutes between, as a function of time. Numbers only, no renderer.
//
//   const hangar = createHangar(map)
//   hangar.scene(rides, t)   // {jets, tugs, bars}, in ship coordinates. y: metres from the flight deck
//
// Places are seen from a lift: u along the ship from its middle, w outboard from the middle line
// of the ship. An angle of 0 is a nose that points inboard, positive to +u.
import { curve } from '../experience/curve.js'
import { BODIES } from './way.js'

const { sin, cos, atan2, min, max, PI, sign } = Math
const DEEP = 11, // as the handler counts it
  AXLE = BODIES.F18F.axle, // from the main wheels to the nose wheels
  BAR = 6, // nose axle to the hook of the tractor
  HOOK = 2.2, // hook to the middle of the tractor
  WAIT = { u: 0, w: 2.5, a: 0 }, // a tractor with nothing to do
  TOW = 0.85, // m/s
  SLOW = 0.65, // round the sharp corner, where the tractor has a longer way
  DRIVE = 1.8
const wrap = (a) => atan2(sin(a), cos(a))

// The way of the main wheels: straight and curved pieces [length, 1 / radius], the steering
// turned over four metres. Rows {s, u, w, a, k} every 5 cm.
function track(from, pieces) {
  const D = 0.05,
    total = pieces.reduce((n, p) => n + p[0], 0),
    bend = (s) => {
      let at = 0
      for (const [l, k] of pieces) {
        if (s < at + l) return k
        at += l
      }
      return 0
    },
    rows = []
  let { u, w, a } = from
  for (let s = 0; s <= total + 1e-6; s += D) {
    let k = 0
    for (let i = -10; i <= 10; i++) k += (s + i * 0.2 < 0 || s + i * 0.2 > total ? 0 : bend(s + i * 0.2)) / 21
    rows.push({ s, u, w, a, k })
    a += k * D
    u += sin(a) * D
    w -= cos(a) * D
  }
  return { rows, length: total, at: (s) => rows[max(0, min(rows.length - 1, Math.round(s / D)))], end: rows.at(-1) }
}
// From the lift to the place beside the opening, and from there along the ship out of the way.
const PLACE = 33.379,
  IN = track({ u: 0, w: PLACE, a: 0 }, [[11.6, 0], [7.33, 1 / 14], [7, 0], [3.66, -1 / 14], [2.1, 0]]),
  AWAY = track(IN.end, [[2.1, 0], [(PI / 2 - IN.end.a) * 4.4, 1 / 4.4], [8.6, 0]])
// The tractor in front of an aircraft at p that rolls along a bend k.
function front(p, k = 0) {
  const turn = Math.atan(k * AXLE), // the nose wheels, and the bar with them
    b = p.a + turn,
    c = p.a + turn * 1.55
  return { u: p.u + sin(p.a) * AXLE + sin(b) * BAR + sin(c) * HOOK, w: p.w - cos(p.a) * AXLE - cos(b) * BAR - cos(c) * HOOK, a: c }
}
const flip = (p) => ({ ...p, u: -p.u, a: -p.a })
// A tractor that drives by itself along a line, or backs up.
function drive(points, back = false) {
  const c = curve(points, 3)
  return { length: c.length, at: (s) => ((q) => ({ u: q.x, w: q.z, a: wrap(atan2(sin(q.heading), -cos(q.heading)) + (back ? PI : 0)) }))(c.at(s / c.length)) }
}
// Share of a way at second t of T, with a soft start and stop.
const part = (t, T) => {
  const e = min(3, T / 3),
    v = 1 / (T - e)
  return t <= 0 ? 0 : t >= T ? 1 : t < e ? (v * t * t) / 2 / e : t > T - e ? 1 - (v * (T - t) ** 2) / 2 / e : v * (t - e / 2)
}

// The steps after the lift is down, in seconds from then.
const seconds = (way, speed) => way.length / speed + 3,
  HANDS = 20, // hook or unhook a tow bar, or half a chain gang
  BACK = drive([[WAIT.u, WAIT.w], [0, front({ u: 0, w: PLACE, a: 0 }).w]], true),
  OUT = drive([[0, front({ u: 0, w: PLACE, a: 0 }).w], [WAIT.u, WAIT.w]])
// How many exchanges a lift has room for below deck. Only beside the forward lift is there
// space to take a broken aircraft out of the way and to bring the next ready one.
export const ROOM = { lift_starboard_aft: 1, lift_starboard_forward: 2, lift_port_aft: 1 }
const S = {}
S.unchained = 40
S.hooked = S.unchained + HANDS
S.in = S.hooked + seconds(IN, TOW)
S.push = S.in + 6
S.out = S.push + seconds(IN, TOW)
S.loose = S.out + 12
S.clear = S.loose + seconds(OUT, DRIVE)
S.chained = S.clear + 60
S.away = S.clear + 25
S.gone = S.away + seconds(AWAY, SLOW)
S.next = S.gone + 10
S.ready = S.next + seconds(AWAY, SLOW)
export const HANGAR = S

export function createHangar(map, { horn = 5, lift: ride = 15 } = {}) {
  const SPARE = ['232', '233', '234', '235', '236', '237', '240', '241'],
    bays = map.lifts.map((l, i) => ({ id: l.id, u: (l.min[0] + l.max[0]) / 2, side: sign(l.min[1] + l.max[1]), more: ROOM[l.id] > 1, i }))
  // From the view of a lift to the ship.
  const ship = (b, p) => ({ x: b.u + p.u, z: b.side * p.w, heading: atan2(b.side * cos(p.a), sin(p.a)), y: -DEEP })
  const of = (rides, b) => rides.filter((r) => r.lift === b.id).sort((p, q) => p.t0 - q.t0)
  function scene(rides, t) {
    const jets = [],
      tugs = [],
      bars = []
    let spare = 2
    // Two that stay, between the aft and the forward opening.
    for (const [i, z] of [-5.6, 5.6].entries()) jets.push({ id: SPARE[i], x: 129.6, z, heading: 0, y: -DEEP, state: 'hangar' })
    for (const b of bays) {
      const mine = of(rides, b).slice(0, ROOM[b.id]),
        names = mine.map((r) => r.up),
        name = (n) => names[n] ?? SPARE[spare++]
      const jet = (id, p, state = 'hangar') => jets.push({ id, ...ship(b, p), state }),
        tug = (key, p) => tugs.push({ id: `${b.i}${key}`, ...ship(b, p) }),
        // An aircraft with its tractor and the bar between them.
        pair = (id, key, p, bend = 0, state) => {
          const q = front(p, bend)
          jet(id, p, state)
          tug(key, q)
          bars.push({ from: ship(b, { u: p.u + sin(p.a) * AXLE, w: p.w - cos(p.a) * AXLE, a: 0 }), to: ship(b, { u: q.u - sin(q.a) * HOOK, w: q.w + cos(q.a) * HOOK, a: 0 }) })
        },
        along = (way, s) => ((q) => [q, q.k])(way.at(s))
      const s = mine.map((r) => t - (r.t0 + horn + ride)), // seconds since the platform is down
        done = s.filter((x) => x > 0).length, // exchanges that began
        x = done ? s[done - 1] : -1
      if (!done) {
        pair(name(0), 'B', IN.end)
        if (b.more) pair(name(1), 'C', AWAY.end)
        tug('A', WAIT)
        continue
      }
      // The broken one of this exchange goes to the left, the ready one comes from the right.
      const r = mine[done - 1],
        first = done === 1,
        [taker, giver] = first ? ['A', 'B'] : ['B', 'C']
      if (!first) pair(mine[0].down, 'A', flip(AWAY.end))
      if (x < S.hooked) {
        jet(r.down, { u: 0, w: PLACE, a: 0 }, 'chained')
        const q = x < 6 ? BACK.at(0) : BACK.at(part(x - 6, seconds(BACK, DRIVE)) * BACK.length)
        tug(taker, q)
      } else if (first && b.more && x > S.away) {
        const [p, k] = along(AWAY, part(x - S.away, S.gone - S.away) * AWAY.length)
        pair(r.down, taker, flip(p), -k)
      } else {
        const [p, k] = along(IN, part(x - S.hooked, S.in - S.hooked) * IN.length)
        pair(r.down, taker, flip(p), -k, x < S.in ? 'towed' : 'hangar')
      }
      // Ready aircraft: backwards along the same way, on the other side.
      if (x < S.out) {
        const [p, k] = along(IN, (1 - part(x - S.push, S.out - S.push)) * IN.length)
        pair(r.up, giver, p, k, x > S.push ? 'pushed' : 'hangar')
      } else {
        const up = r.t1 - ride - (r.t0 + horn + ride) // the lift goes up again
        if (x < up) jet(r.up, { u: 0, w: PLACE, a: 0 }, x < S.loose ? 'unhooking' : 'chained')
        tug(giver, x < S.loose ? OUT.at(0) : OUT.at(part(x - S.loose, S.clear - S.loose) * OUT.length))
      }
      // The next one, out of the depth of the hangar.
      if (first && b.more) {
        if (x < S.next) pair(name(1), 'C', AWAY.end)
        else if (x < S.ready) {
          const [p, k] = along(AWAY, (1 - part(x - S.next, S.ready - S.next)) * AWAY.length)
          pair(name(1), 'C', p, k)
        } else pair(name(1), 'C', IN.end)
      }
    }
    return { jets, tugs, bars }
  }
  return {
    scene,
    // Is something going on that is worth a look? Seconds since the platform came down, or -1.
    works: (rides, t) => rides.map((r) => t - (r.t0 + horn + ride)).find((x) => x >= 0 && x < S.chained) ?? -1,
  }
}
