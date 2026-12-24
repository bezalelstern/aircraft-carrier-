// One event of eight F/A-18F, planned once: they taxi out, launch, come back an hour
// later, land, park forward and are towed back. Every movement is planned after the ones
// before it and waits until its whole way is free, so nothing meets anything else.
// Numbers only. tools/deck-cycle.mjs writes the result to Cycle.json, the map plays it.
// Where the times come from: DECK-CYCLE.md.
import { createPlans, sample, pulled } from '../experience/flightplan.js'
import { pace, read, trace } from '../experience/path.js'
import { plan, candidates } from './turns.js'
import { haul, LENGTH } from '../experience/haul.js'
import { outline, box, overlap, TUG } from '../experience/shapes.js'
import { createDeck } from './host.js'

const D = Math.PI / 180,
  KNOT = 0.514444,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))

// Seconds and metres a second. grade: P published, M from the solved flights or the
// model, E estimate.
export const TIMES = {
  start: 15 * 60, // P: aircraft go to the catapults about 15 minutes before the launch
  taxi: 2.2, // P: walking pace, the director walks ahead
  clear: 4, // E: out of the landing area
  tow: 2, // P: at most walking pace
  push: 1, // E
  spread: 10, // M
  checks: 25, // E: weight board, launch bar, last look
  apart: 45, // P: 30 to 60 s for the whole ship
  recharge: 45, // P: EMALS
  shuttle: 15, // E
  mission: 75 * 60, // P: 60 to 105 minutes from launch to recovery
  land: 60, // P: 55 s planned, 76 s in the 1997 surge of USS Nimitz
  reset: 37, // P: wires ready again
  ready: 12, // before touchdown the deck has to be clear
  shutdown: 60, // E: chocks and chains before the engines stop
  hook: 60, // E: chains off, bar on
  unhook: 30, // E: chocks and chains on, bar off
}
// The folded F/A-18F in slices of half a metre, measured on the model. For neighbours in
// the parked layout, which stand closer than the outlines of the viewer allow.
export const FINE = [[-7.0, -5.5, 3.6], [-5.5, -5.0, 3.45], [-5.0, -4.5, 3.0], [-4.5, -4.0, 2.5], [-4.0, -3.5, 2.1], [-3.5, -3.0, 1.9], [-3.0, -2.5, 1.7], [-2.5, 1.0, 4.85], [1.0, 2.0, 4.5], [2.0, 3.0, 3.8], [3.0, 4.0, 1.8], [4.0, 4.5, 1.65], [4.5, 5.0, 1.5], [5.0, 5.5, 1.35], [5.5, 6.0, 1.15], [6.0, 6.5, 0.95], [6.5, 7.0, 0.7], [7.0, 9.0, 0.55], [9.0, 10.5, 0.45], [10.5, 11.0, 0.3], [11.0, 11.5, 0.2]]
export const EVENT = ['205', '207', '210', '211', '212', '217', '220', '221']
// Parking on the bow while the others land: over catapult 2, tails to the port edge. The
// first free place from the front counts.
const BOW = []
for (let x = 309; x >= 256; x -= 3) BOW.push({ x, z: -9.6 - (309 - x) * 0.06, heading: 204 * D })
// The street between the bow row and the forward lift.
const STREET = []
for (const x of [234, 230, 226, 222, 218, 214, 210]) for (const z of [11, 8, 14, 5]) for (const h of [138, 125, 110, 95]) STREET.push({ x, z, heading: h * D })
// Two side by side on the way to catapult 2, noses to port, so that each can leave on
// its own. Clear of the angled deck, for one that misses the wires.
const LINE = {}
for (const [id, x0, turns] of [['210', 252, [100, 85, 115, 70, 55]], ['211', 226, [75, 65, 55, 45]]]) LINE[id] = [4, 2, 0, -2, -4, -6, -8, -10, -12].flatMap((more) => [-8, -10, -6, -12, -4].flatMap((z) => turns.map((h) => ({ x: x0 + more, z, heading: h * D }))))
// One beside the landing area, nose aft, where the row stands otherwise.
const AFT = []
for (const x of [120, 118, 122, 116, 113]) for (const z of [5.5, 6.5, 7.5, 4.5]) for (const h of [189, 180, 172]) AFT.push({ x, z, heading: h * D })
// The order in which they land. Two go to the bow, two to the street, two over
// catapult 2, and the last one stops in front of its spot.
const LAND = ['205', '217', '221', '220', '210', '211', '207', '212'],
  TO_BOW = ['205', '217'],
  TO_STREET = ['221', '220'],
  TO_LINE = ['207', '210', '211'],
  // The row fills from forward to aft, or the ones between have no room to be pushed back.
  AFTER = { 211: '212', 210: '211', 207: '210' },
  TO_FRONT = ['212']
const TRACTORS = ['Tractor_T1', 'Tractor_T2', 'Tractor_T5']

export function planCycle(map, { log = () => {} } = {}) {
  const deck = createDeck(map),
    { supported, tractors } = deck,
    flights = createPlans({ catapults: map.catapults, recovery: map.recovery, gear: map.gear }),
    nose = map.axle.x,
    WHEELS = 1.6

  // ---------------------------------------------------------------- who is where when
  // An actor is a list of parts in time. Between them it stands still.
  const actors = []
  function actor(id, kind, at, size) {
    const a = {
      id,
      kind,
      parts: [],
      last: { fold: 1, y: 0, state: 'parked', ...at },
      home: { ...at },
      at(t) {
        let p = a.first
        for (const q of a.parts) {
          if (t < q.t0) break
          p = t < q.t1 ? q.at(t) : q.end
        }
        return p
      },
      boxes(t, grow = 0, low = false) {
        const p = a.at(t)
        return p.gone || p.y > 6 ? [] : size(p, grow, low ? 'low' : 'high')
      },
      end: () => a.parts.at(-1)?.t1 ?? -Infinity,
      add(t0, seconds, at) {
        if (t0 < a.end() - 1e-6) throw Error(`${id} is still busy at ${t0.toFixed(0)}`)
        const t1 = t0 + seconds,
          end = at(seconds)
        a.parts.push({ t0, t1, at: (t) => at(t - t0), end })
        a.last = end
        return t1
      },
    }
    a.first = a.last
    actors.push(a)
    return a
  }
  // low: what a tractor can hit. The nose is above it.
  const jetBoxes = (p, grow, part = 'high') => outline(p.fold < 0.6 ? 'F18F_spread' : 'F18F_folded', part, p.x, p.z, p.heading, grow),
    number = (label) => label.split(' ').pop()
  for (const r of map.aircraft) {
    const own = r.kind === 'F18F_folded'
    actor(number(r.label), r.kind, { x: r.x, z: r.z, heading: r.heading }, own ? jetBoxes : (p, g, part) => outline(r.kind, part, p.x, p.z, p.heading, g))
  }
  for (const t of tractors.list) actor(t.id, 'tractor', { x: t.x, z: t.z, heading: t.heading }, (p, g) => [box(p.x, p.z, p.heading, t.back, TUG.front, TUG.half, g)])
  const who = (id) => actors.find((a) => a.id === id),
    jets = EVENT.map(who)
  // Raised deflectors, from the launches planned so far.
  const launches = [],
    landings = []
  const deflector = (n, t) => {
    let v = 0
    for (const l of launches) if (l.cat === n && t >= l.t0 && t < l.t0 + l.run.x.length / 60) v = sample(l.run, 'jbd', t - l.t0)
    return v
  }
  for (const n of [1, 2, 3, 4]) actors.push({ id: 'deflector ' + n, boxes: (t) => (deflector(n, t) > 0.04 ? [map.fixed.deflectors[n - 1]] : []), end: () => -Infinity })
  // Far apart? Most pairs are, so this comes first and costs almost nothing.
  const reach = (b) => (b.r ??= Math.sqrt(b.a * b.a + b.b * b.b)),
    meet = (P, Q) => {
      for (const p of P)
        for (const q of Q) {
          const dx = p.x - q.x,
            dz = p.z - q.z,
            far = reach(p) + reach(q)
          if (dx * dx + dz * dz < far * far && overlap(p, q)) return true
        }
      return false
    }

  // Neighbours of the parked layout stand so close that the usual outlines touch. Near
  // their spots the finer ones decide.
  const beside = new Set()
  for (const a of actors) for (const b of actors) if (a !== b && a.home && b.home && meet(a.boxes(-1e9, 0.35), b.boxes(-1e9, 0.8))) beside.add(a.id + b.id)
  const atHome = (a, p, far = 16) => Math.hypot(p.x - a.home.x, p.z - a.home.z) < far
  const fine = (p, grow = 0.12) => FINE.map(([from, to, half]) => box(p.x, p.z, p.heading, from, to, half, grow)),
    contact = (p, q) => meet(fine(p), fine(q))
  const neighbours = (l, t, a, time) => beside.has(l.me.id + a.id) && l.at && atHome(l.me, l.at(t)) && atHome(a, a.at(time)) && l.at(t).fold > 0.95 && a.at(time).fold > 0.95 && !contact(l.at(t), a.at(time))
  // ---------------------------------------------------------------- ways
  const wheels = (p) => {
    const c = Math.cos(p.heading),
      q = Math.sin(p.heading)
    return [
      [p.x + c * nose, p.z - q * nose],
      [p.x - q * WHEELS, p.z - c * WHEELS],
      [p.x + q * WHEELS, p.z + c * WHEELS],
    ].every(([x, z]) => supported(x, z))
  }
  const tug = tractors.list[0],
    pose = (path, i) => ({ x: path.x[i], z: path.z[i], heading: path.heading[i] })
  // What stands where the path goes, once everything planned so far is done? Neighbours
  // that touch by their outlines at the start are left alone until the aircraft is out.
  function open(me, path, { with: more = [], grow = 0.35, fold = 1, home = false, onward = false } = {}) {
    const now = actors.filter((a) => a !== me && !more.includes(a)),
      still = now.map((a) => a.boxes(Infinity)),
      skip = Math.max(1, Math.round((0.7 / path.length) * path.n)),
      boxes = (i, g) => {
        const all = outline(fold < 0.6 && path.length * (i / path.n) < 17 ? 'F18F_spread' : 'F18F_folded', 'high', path.x[i], path.z[i], path.heading[i], g)
        if (path.th) all.push(box(path.tx[i], path.tz[i], path.th[i], tug.back, TUG.front, TUG.half, 0.2))
        return all
      },
      at = [...(onward ? [] : [0]), ...(home ? [path.n - 1] : [])],
      atSpot = at.some((i) => atHome(me, pose(path, i), 0.5)),
      ends = still.filter((b, k) => (atSpot && beside.has(me.id + now[k].id)) || at.some((i) => meet(boxes(i, grow), b))),
      others = [...still.filter((b) => !ends.includes(b)), [map.fixed.island]],
      tight = ends,
      closeBy = atSpot ? now.filter((a) => beside.has(me.id + a.id) && atHome(a, a.at(Infinity))) : []
    for (let i = 0; ; i = Math.min(path.n - 1, i + skip)) {
      if (!wheels(pose(path, i))) return false
      if (path.th) {
        const c = Math.cos(path.th[i]),
          h = Math.sin(path.th[i])
        for (const u of [tug.back, 1.8]) for (const v of [-0.9, 0.9]) if (!supported(path.tx[i] + c * u - h * v, path.tz[i] - h * u - c * v)) return false
      }
      const b = boxes(i, grow)
      if (others.some((o) => meet(b, o))) return false
      const s = (i / path.n) * path.length
      if (closeBy.length && fold && (s < 17 || s > path.length - 17) && closeBy.some((a) => contact(pose(path, i), a.at(Infinity)))) return false
      if (closeBy.length && !fold && s > path.length - 17 && closeBy.some((a) => contact(pose(path, i), a.at(Infinity)))) return false
      if (tight.length && (s > 16 || onward) && (s < path.length - 16 || !home) && tight.some((o) => meet(b, o))) return false
      if (i === path.n - 1) return true
    }
  }
  const towable = (path) => haul(path, { base: nose, bar: LENGTH, hook: tug.hook, rear: 0.965, axles: 1.885 }),
    bends = (h) => h.fold < 55 * D && h.hitch < 65 * D && h.lock < 30 * D
  // Straight there, or by way of one more place.
  const PLACES = []
  for (let x = 90; x <= 250; x += 16) for (let z = -14; z <= 12; z += 6.5) for (const h of [0, 45, 90, 135, 180, 225, 270, 315]) PLACES.push({ x, z, heading: h * D })
  function way(from, to, options, accept) {
    let p = plan(from, to, options, accept)
    if (p) return [p]
    const far = (q) => Math.hypot(q.x - from.x, q.z - from.z) + Math.hypot(q.x - to.x, q.z - to.z)
    for (const q of [...PLACES].sort((a, b) => far(a) - far(b)).slice(0, 260)) {
      if (!wheels(q)) continue
      const first = plan(from, q, { ...options, radius: [options.radius].flat()[0], tail: 1 }, accept)
      if (!first) continue
      p = plan(q, to, { ...options, lead: 1 }, (r) => accept(r, true))
      if (p) return [first, p]
    }
    return null
  }
  const join = (paths) => {
    if (paths.length === 1) return paths[0]
    const n = paths.reduce((s, p) => s + p.n - 1, 1),
      length = paths.reduce((s, p) => s + p.length, 0),
      out = { n, length }
    for (const k of ['x', 'z', 'heading', 'k']) {
      out[k] = new Float64Array(n)
      for (let i = 0; i < n; i++) {
        // The same distance between all points, as pace() and read() need it.
        let s = (length * i) / (n - 1)
        let j = 0
        while (j < paths.length - 1 && s > paths[j].length) s -= paths[j++].length
        out[k][i] = read(paths[j], s)[k]
        if (k === 'heading' && i) out[k][i] += 2 * Math.PI * Math.round((out[k][i - 1] - out[k][i]) / (2 * Math.PI))
      }
    }
    return out
  }

  // ---------------------------------------------------------------- time
  // Is a movement free of everything that moves at the same time? pose(t) from t0 on.
  function clash(list, t0, seconds, only) {
    const after = only ? t0 + seconds : Math.max(t0 + seconds, ...actors.filter((a) => a.parts).map((a) => a.end())),
      mine = list.map((l) => l.me),
      others = actors.filter((a) => !mine.includes(a))
    let own = null
    const low = list.every((l) => l.low),
      begin = others.filter((a) => meet(list.flatMap((l) => l.boxes(0)), a.boxes(t0, 0, low)))
    for (let t = 0; t0 + t <= after + 0.5; t += 0.5) {
      const b = t <= seconds || !own ? (own = list.flatMap((l) => l.boxes(Math.min(t, seconds)))) : own
      for (const a of others) if (begin.includes(a) && list.some((l) => l.at && beside.has(l.me.id + a.id) && l.at(Math.min(t, seconds)).fold > 0.95 && contact(l.at(Math.min(t, seconds)), a.at(t0 + t)))) return a.id
      for (const a of others) if (!begin.includes(a) && meet(b, a.boxes(t0 + t, low ? 0.03 : 0.15, low)) && !list.some((l) => neighbours(l, Math.min(t, seconds), a, t0 + t))) return a.id
      for (let i = begin.length - 1; i >= 0; i--) if (!meet(b, begin[i].boxes(t0 + t, 0, low))) begin.splice(i, 1)
    }
    return ''
  }
  const wait = (list, t0, seconds, limit = 600) => {
    for (let t = t0; t < t0 + limit; t += 3) if (!clash(list, t, seconds)) return t
    return null
  }
  const tows = [],
    steps = [] // for the list beside the map
  const note = (t, jet, text) => steps.push([+t.toFixed(1), jet, text])

  // ---------------------------------------------------------------- the launch
  const strip = () => [box(map.recovery.p.x, map.recovery.p.z, map.recovery.a, -55, 125, 10)]
  const cats = { 2: null, 3: null, 4: null }
  let fired = -Infinity
  const waiting = new Set(jets)
  // Which aircraft can go to which catapult now, and when would it be ready there?
  function choose() {
    let best = null
    for (const cat of [2, 3, 4]) {
      const c = map.catapults[cat],
        stop = { x: c.p.x, z: c.p.z, heading: c.a }
      for (const me of waiting) {
        let paths = null
        for (const lead of [1, 5, 9, 13]) if ((paths = plan(me.last, stop, { radius: [8, 7, 9, 6], ramp: 6, lead, tail: 13, step: 0.2 }, (p) => open(me, p)))) break
        if (!paths) continue
        const table = pace(paths, { top: TIMES.taxi, accel: 0.5, side: 0.5 }),
          before = cats[cat],
          // It waits close behind the deflector while the one before it launches.
          hold = before == null ? null : holdAt(paths, cat),
          first = hold && pace(piece(paths, 0, hold), { top: TIMES.taxi, accel: 0.5, side: 0.5 }),
          second = hold && pace(piece(paths, hold, paths.length), { top: TIMES.taxi, accel: 0.5, side: 0.5 }),
          t0 = -TIMES.start + 20 * launches.length,
          arrive = before == null ? t0 + table.seconds : Math.max(t0 + table.seconds, before + 10 + (second || table).seconds),
          at = Math.max(arrive + TIMES.spread + TIMES.checks + 9.5, fired + TIMES.apart, before == null ? -Infinity : before + TIMES.recharge)
        if (!best || at + table.seconds * 0.2 < best.score) best = { me, cat, path: paths, table, t0, hold, first, second, before, score: at + table.seconds * 0.2 }
      }
    }
    return best
  }
  const taxi = (me, path, table, state, fold = () => 1) => {
    const at = (t) => {
      const p = read(path, table.at(t))
      return { x: p.x, z: p.z, heading: p.heading, y: 0, fold: fold(t), state }
    }
    return { me, at, boxes: (t) => jetBoxes(at(t), 0.15) }
  }
  // A piece of a path, and the last place on it that keeps clear of a raised deflector.
  const piece = (path, a, b) => {
    const n = Math.max(3, Math.ceil((b - a) / 0.2) + 1),
      out = { n, length: b - a }
    for (const k of ['x', 'z', 'heading', 'k']) out[k] = Float64Array.from({ length: n }, (_, i) => read(path, a + ((b - a) * i) / (n - 1))[k])
    return out
  }
  function holdAt(path, cat) {
    const plate = [map.fixed.deflectors[cat - 1]]
    let last = 0
    for (let s = 0; s < path.length; s += 0.5) {
      if (meet(jetBoxes({ ...read(path, s), fold: 1 }, 2), plate)) break
      last = s
    }
    return last > 8 && last < path.length - 8 ? last : null
  }
  while (waiting.size) {
    const b = choose()
    if (!b) throw Error('No way to a catapult for ' + [...waiting].map((a) => a.id))
    let arrive = null
    if (b.hold) {
      // Up to the place behind the deflector, wait there, and on as soon as it is down.
      const p1 = piece(b.path, 0, b.hold),
        p2 = piece(b.path, b.hold, b.path.length),
        up = taxi(b.me, p1, b.first, 'taxi'),
        on = taxi(b.me, p2, b.second, 'taxi')
      // First the moment when the last part is free, then the way to the waiting place.
      const t1 = wait([on], b.before + 10, b.second.seconds, 240)
      for (let t0 = b.t0; t1 != null && t0 + b.first.seconds <= t1; t0 += 10) {
        const there = t0 + b.first.seconds,
          all = { me: b.me, at: (t) => up.at(Math.min(t, b.first.seconds)), boxes: (t) => up.boxes(Math.min(t, b.first.seconds)) }
        if (clash([all], t0, t1 - t0, true)) continue
        b.me.add(t0, b.first.seconds, up.at)
        const s = b.me.last
        if (t1 > there) b.me.add(there, t1 - there, () => ({ ...s, state: 'hold' }))
        arrive = b.me.add(t1, b.second.seconds, on.at)
        note(t0, b.me.id, 'Taxis to catapult ' + b.cat)
        break
      }
    }
    if (arrive == null) {
      const move = taxi(b.me, b.path, b.table, 'taxi'),
        go = wait([move], b.before == null ? b.t0 : Math.max(b.t0, b.before + 12), b.table.seconds, 1500)
      if (go == null) throw Error('The way of ' + b.me.id + ' stays blocked by ' + clash([move], b.t0, b.table.seconds))
      arrive = b.me.add(go, b.table.seconds, move.at)
      note(go, b.me.id, 'Taxis to catapult ' + b.cat)
    }
    const
      run = (flights.settings.catapult = b.cat) && flights.solve('launch'),
      fire = run.sum.t0,
      c = map.catapults[b.cat],
      before = cats[b.cat]
    const stand = b.me.last
    b.me.add(arrive, TIMES.spread, (t) => ({ ...stand, fold: 1 - ease(t / TIMES.spread), state: 'spreading' }))
    // The first launch is time zero.
    const at = Math.max(arrive + TIMES.spread + TIMES.checks + fire, fired + TIMES.apart, before == null ? 0 : before + TIMES.recharge),
      t0 = at - fire,
      seconds = run.x.length / 60
    b.me.add(t0, seconds, (t) => {
      const x = sample(run, 'x', t),
        y = sample(run, 'z', t)
      return { x: c.p.x + Math.cos(c.a) * x, z: c.p.z - Math.sin(c.a) * x, heading: c.a, y, fold: 0, state: t < fire - 6 ? 'catapult' : t < fire ? 'power' : 'launch' }
    })
    launches.push({ jet: b.me.id, cat: b.cat, t0, fire: at, run })
    note(at, b.me.id, 'Launch, catapult ' + b.cat)
    log(`${b.me.id} cat ${b.cat}: taxi ${b.me.parts[0].t0.toFixed(0)}, ready ${arrive.toFixed(0)}, launch ${at.toFixed(0)}`)
    fired = cats[b.cat] = at
    // On along the Case I departure, until the map loses it.
    const v = (sample(run, 'x', seconds - 0.1) - sample(run, 'x', seconds - 1.1)) / 1,
      end = b.me.last
    b.me.add(t0 + seconds, 25, (t) => ({ ...end, x: end.x + Math.cos(end.heading) * (v * t + t * t), z: end.z - Math.sin(end.heading) * (v * t + t * t), y: end.y + 4 * t, gone: t >= 25, state: 'away' }))
    waiting.delete(b.me)
  }
  const launched = Math.max(...jets.map((j) => j.end()))

  // ---------------------------------------------------------------- the pattern
  // In from astern at 800 ft, a level break ahead of the ship, 600 ft on the downwind leg.
  function inbound(pass) {
    flights.settings.landing.pass = pass
    const run = flights.solve('landing'),
      to = flights.spot('landing', 0),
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

  // ---------------------------------------------------------------- the respot
  const crews = TRACTORS.map((id) => ({ id, body: tractors.list.find((t) => t.id === id), me: who(id), free: -Infinity })),
    berth = (p, ahead = 0) => {
      const b = deck.tow.berth(p, tug, ahead)
      return { x: b.x, z: b.z, heading: b.heading }
    }
  // The deck as it will be when everything planned so far is done.
  function settle() {
    for (const r of deck.rows) {
      const a = who(number(r.label)).last
      Object.assign(r, { x: a.x, z: a.z, heading: a.heading })
    }
    for (const t of tractors.list) Object.assign(t, (({ x, z, heading }) => ({ x, z, heading }))(who(t.id).last))
  }
  // A tractor on its own. Gentle at both ends and at every change of direction.
  function drive(crew, goals, target) {
    settle()
    // A hand's width more than the search keeps on its own.
    const wider = actors.filter((a) => a.kind === 'F18F_folded' && a !== target).flatMap((a) => a.boxes(Infinity, 0.12, true)),
      p = tractors.find(crew.body, goals, wider)
    if (!p) return null
    const legs = []
    for (let i = 1; i < p.length; i++) {
      const dir = p[i].dir,
        d = Math.max(1e-3, Math.hypot(p[i].x - p[i - 1].x, p[i].z - p[i - 1].z)),
        leg = legs.at(-1)?.dir === dir ? legs.at(-1) : (legs.push({ dir, points: [p[i - 1]], s: [0], length: 0 }), legs.at(-1))
      leg.points.push(p[i])
      leg.s.push((leg.length += d))
    }
    let seconds = 0
    for (const l of legs) {
      const top = l.dir > 0 ? 3 : 1.2,
        a = 0.8,
        v = Math.min(top, Math.sqrt(a * l.length))
      Object.assign(l, { t0: seconds, v, a, up: v / a, T: l.length / v + v / a })
      seconds += l.T + 0.8
    }
    const at = (t) => {
      const l = legs.findLast((q) => t >= q.t0) || legs[0],
        u = clamp(t - l.t0, 0, l.T),
        s = u < l.up ? (l.a * u * u) / 2 : u > l.T - l.up ? l.length - (l.a * (l.T - u) ** 2) / 2 : l.v * (u - l.up / 2)
      let i = 0
      while (i < l.s.length - 2 && l.s[i + 1] < s) i++
      const k = clamp((s - l.s[i]) / (l.s[i + 1] - l.s[i]), 0, 1),
        [a, b] = [l.points[i], l.points[i + 1]]
      return { x: a.x + (b.x - a.x) * k, z: a.z + (b.z - a.z) * k, heading: a.heading + (b.heading - a.heading) * k, state: 'drive' }
    }
    return { me: crew.me, at, seconds, low: true, boxes: (t) => [box(at(t).x, at(t).z, at(t).heading, crew.body.back, TUG.front, TUG.half)] }
  }
  const backInto = (me, from, crew = null) => {
    let found = null
    plan(me.home, from, { radius: [12, 10, 8], ramp: 6, lead: 1.5, tail: 1.5, step: 0.2 }, (p) => p.length < 60 && ((h) => bends(h) && open(me, h, { with: crew ? [crew] : [] }) && ((found = h), true))(towable(p)))
    return found
  }
  // Tow forward to a place in front of the spot, and push back into it from there.
  function respot(me, crew) {
    const from = me.last,
      to = me.home,
      both = { with: [crew.me] },
      ahead = []
    for (const r of [22, 26, 30, 34, 38, 44]) for (const side of [-24, -16, -8, 0, 8, 16, 24]) for (const turn of [0, 30, -30, 60, -60, 90, -90]) ahead.push({ x: to.x + Math.cos(to.heading) * r - Math.sin(to.heading) * side, z: to.z - Math.sin(to.heading) * r - Math.cos(to.heading) * side, heading: to.heading + turn * D, r })
    let best = null
    // Already in front of it?
    const near_ = backInto(me, from, crew.me)
    if (near_) return { out: null, back: near_ }
    let tried = 0
    const starts = []
    for (const q of ahead) {
      if (!wheels(q)) continue
      if (best && q.r > best.r) break
      let back = null,
        out = null
      const short = { radius: 11, ramp: 8, lead: 3, tail: 4, step: 0.2 }
for (const lead of [3, 9, 15]) if (back || plan(to, q, { ...short, radius: [11, 9], lead }, (p) => p.length < 80 && ((h) => bends(h) && open(me, h, both) && ((back = h), true))(towable(p)))) break
      if (!back) continue
      tried++
      starts.push({ q, back })
      if (!plan(from, q, { ...short, radius: [11, 10], tail: 9 }, (p) => p.length < 260 && ((h) => bends(h) && open(me, h, both) && ((out = h), true))(towable(p)))) continue
      const length = out.length + 2 * back.length
      if (!best || length < best.length) best = { out, back, length, r: q.r }
    }
    if (best) return best
    // By way of one more place on the landing area, which is free now.
    const { p: P, a: A } = map.recovery,
      places = []
    for (let u = 25; u <= 150; u += 12.5) for (const v of [-6, 0, 6]) for (const h of [0, 45, -45, 90, -90, 135, 180]) places.push({ x: P.x + Math.cos(A) * u - Math.sin(A) * v, z: P.z - Math.sin(A) * u - Math.cos(A) * v, heading: A + h * D })
    const far = (w, q) => Math.hypot(w.x - from.x, w.z - from.z) + Math.hypot(w.x - q.x, w.z - q.z),
      shape = { radius: 10, ramp: 8, lead: 3, tail: 3, step: 0.2 },
      first = new Map()
    const reached = places.filter((w) => {
      const p = wheels(w) && plan(from, w, shape, (p) => p.length < 200 && ((h) => bends(h) && open(me, h, both))(towable(p)))
      return p && first.set(w, p)
    })
    log(`  ${me.id}: ${reached.length} places on the way, ${starts.length} ends`)
    for (const { q, back } of starts)
      for (const w of [...reached].sort((a, b) => far(a, q) - far(b, q))) {
        let out = null
        if (plan(w, q, { ...shape, tail: 8 }, (p) => p.length < 200 && ((h) => bends(h) && open(me, h, both) && ((out = h), true))(towable(join([first.get(w), p]))))) return { out, back }
      }
    log(`  ${me.id}: ${tried} ways to push back, no way to get there`)
    return best
  }
  const pulled_ = (me, crew, path, table, way_) => {
    const read_ = (t) => read(path, way_ > 0 ? table.at(t) : path.length - table.at(t)),
      jet = (t) => {
        const p = read_(t)
        return { x: p.x, z: p.z, heading: p.heading, y: 0, fold: 1, bar: p.bar, state: way_ > 0 ? 'towed' : 'pushed' }
      },
      tugAt = (t) => {
        const p = read_(t)
        return { x: p.tx, z: p.tz, heading: p.th, state: 'tow' }
      }
    return [
      { me, at: jet, boxes: (t) => jetBoxes(jet(t), 0.15) },
      { me: crew.me, at: tugAt, boxes: (t) => ((p) => [box(p.x, p.z, p.heading, crew.body.back, TUG.front, TUG.half, 0.15)])(tugAt(t)) },
    ]
  }
  // Tow one of these aircraft home, the last one that came in first.
  function towOne(left, soonest) {
    crews.sort((a, b) => a.free - b.free)
    const crew = crews[0]
    let job = null
    for (const me of [...left].reverse()) {
      if (left.some((a) => a.id === AFTER[me.id])) continue
      const go = drive(crew, [berth(me.last, 8), berth(me.last)], me)
      if (!go) log(`  ${crew.id} cannot reach ${me.id}`)
      if (!go) continue
      const plan_ = respot(me, crew)
      if (!plan_) log(`  no tow for ${me.id}`)
      if (plan_) {
        job = { me, go, ...plan_ }
        break
      }
    }
    if (!job) throw Error('No tow for ' + left.map((a) => a.id))
    const { me, go, out, back } = job,
      t0 = wait([go], Math.max(crew.free, soonest), go.seconds)
    if (t0 == null) throw Error(`${crew.id} cannot reach ${me.id}: ${clash([go], crew.free + 300, go.seconds)}`)
    let t = crew.me.add(t0, go.seconds, go.at)
    note(t0, me.id, 'A tractor comes, ' + crew.id.slice(-2))
    const met = t,
      stay = me.last,
      tug0 = crew.me.last
    me.add(Math.max(t, me.end()), TIMES.hook, () => ({ ...stay, bar: stay.heading, state: 'hooking' }))
    t = me.end()
    for (const [path, dir] of [[out, 1], [back, -1]]) {
      if (!path) continue
      const table = pace(path, dir > 0 ? { top: TIMES.tow, accel: 0.35, side: 0.35 } : { top: TIMES.push, accel: 0.25, side: 0.3 }),
        both = pulled_(me, crew, path, table, dir),
        at = wait(both, t + 3, table.seconds)
      if (at == null) throw Error(`The tow of ${me.id} stays blocked by ${clash(both, t + 3, table.seconds)}`)
      if (at > t) {
        const s = me.last
        me.add(t, at - t, () => ({ ...s, state: 'hold' }))
      }
      me.add(at, table.seconds, both[0].at)
      t = crew.me.add(at, table.seconds, both[1].at)
      note(at, me.id, dir > 0 ? 'Towed aft' : 'Pushed back into its spot')
    }
    const done = { ...me.last }
    t = me.add(t, TIMES.unhook, () => ({ ...done, state: 'unhooking' }))
    me.add(t, 0, () => ({ x: me.home.x, z: me.home.z, heading: me.home.heading, y: 0, fold: 1, state: 'parked' }))
    note(t, me.id, 'Chocked and chained')
    log(`${me.id} towed ${(out?.length || 0).toFixed(0)} m by ${crew.id}, back ${t.toFixed(0)}, tug from ${tug0.x.toFixed(0)}`)
    tows.push({ jet: me.id, tractor: crew.id, t0: met, t1: t - TIMES.unhook })
    crew.free = t
    left.splice(left.indexOf(me), 1)
  }

  // ---------------------------------------------------------------- the recovery
  // Places in front of a spot from which a tractor can push straight back into it.
  const ahead = (to) => [14, 17, 20, 24, 28].flatMap((r) => [0, 3, -3, 7, -7].flatMap((side) => [0, 15, -15, 30, -30, 45, -45, 60, -60].map((turn) => ({ x: to.x + Math.cos(to.heading) * r - Math.sin(to.heading) * side, z: to.z - Math.sin(to.heading) * r - Math.cos(to.heading) * side, heading: to.heading + turn * D }))))
  let touch = TIMES.mission,
    clear = -Infinity
  // A tractor has to fit in front of the nose, and come there.
  const room = (q) =>
    [0, 3, 8].every((more) => {
      const b = berth(q, more),
        c = Math.cos(b.heading),
        h = Math.sin(b.heading)
      return [tug.back - 0.5, 2.6].every((u) => [-1.6, 1.6].every((v) => supported(b.x + c * u - h * v, b.z - h * u - c * v)))
    })
  const OUT = { top: TIMES.clear, accel: 0.8, brake: 0.6, side: 0.9 }
  LAND.forEach((id, i) => {
    const me = who(id),
      air = inbound(i + 1),
      { run } = air,
      S = run.sum,
      T = map.recovery,
      stop = S.stop + 4.6
    const roll = (t) => {
      const x = sample(run, 'x', t),
        y = sample(run, 'y', t)
      return { x: T.p.x + Math.cos(T.a) * x - Math.sin(T.a) * y, z: T.p.z - Math.sin(T.a) * x - Math.cos(T.a) * y, heading: T.a + sample(run, 'yaw', t), y: sample(run, 'z', t), fold: 0, state: t < S.td ? 'final' : 'landing' }
    }
    const from = roll(stop),
      goals = TO_BOW.includes(id) ? BOW : id === '207' ? AFT : TO_STREET.includes(id) ? STREET : LINE[id] ? LINE[id].filter(room) : TO_FRONT.includes(id) ? ahead(me.home).filter((q) => backInto(me, q)) : [me.home]
    const rollOut = (p) => taxi(me, p, pace(p, OUT), 'taxi_in', (t) => ease((t - 1) / 7))
    let found = null
    for (const [to, tail] of goals.length > 1 ? goals.map((q) => [q, 2]) : [2, 6, 10, 14].map((l) => [goals[0], l])) {
      found = (goals.length > 1 ? (...a) => ((p) => p && [p])(plan(...a)) : way)(from, to, { radius: [7, 5, 4.2], ramp: 3.5, lead: 0.5, tail, step: 0.2 }, (p, onward) => open(me, p, { fold: 0, home: to === me.home, onward }) && (goals.length === 1 || !clash([rollOut(p)], 1e5, pace(p, OUT).seconds, true)))
      if (found) {
        found = { path: join(found), to }
        break
      }
    }
    if (!found) log(`  ${id}: ${goals.length} places`)
    if (!found) throw Error('No way out of the landing area for ' + id)
    const table = pace(found.path, OUT),
      move = taxi(me, found.path, table, 'taxi_in', (t) => ease((t - 1) / 7))
    // Later by a few seconds at a time, until the deck is clear and stays free.
    let td = i ? Math.max(touch + TIMES.land, clear + TIMES.ready) : touch
    for (let n = 0; ; n++, td += 3) {
      if (n > 80) throw Error(`No landing slot for ${id}: ${clash([move], td - S.td + stop, table.seconds)}`)
      const t0 = td - S.td
      if (!clash([{ me, boxes: (t) => (roll(Math.min(t, stop)).y > 1 ? [] : jetBoxes(roll(Math.min(t, stop)), 0)) }], t0, stop) && !clash([move], t0 + stop, table.seconds)) break
    }
    const t0 = td - S.td
    me.add(t0 - air.seconds, air.seconds, air.at)
    me.add(t0, stop, roll)
    const out = me.add(t0 + stop, table.seconds, move.at)
    landings.push({ jet: id, t0, td, run, wire: S.wire, clear: 0 })
    note(t0 - air.seconds, id, 'Comes in at 800 ft')
    note(td, id, 'Lands, wire ' + (S.wire + 1))
    // Off the landing area, and the wire back in place.
    let foul = 0
    for (let t = 0; t <= table.seconds; t += 0.25) if (meet(jetBoxes(move.at(t), 0), strip())) foul = t
    clear = Math.max(t0 + stop + foul, td + TIMES.reset)
    landings.at(-1).clear = t0 + stop + foul
    touch = td
    const still = me.last
    me.add(out, TIMES.shutdown, () => ({ ...still, state: 'stopping' }))
    me.add(me.end(), 0, () => ({ ...still, state: found.to !== me.home ? 'waiting' : 'parked' }))
    note(out, id, found.to === me.home ? 'Parks on its own spot' : TO_BOW.includes(id) ? 'Parks on the bow' : TO_STREET.includes(id) ? 'Parks forward of the lift' : LINE[id] ? 'Parks over catapult 2' : id === '207' ? 'Parks beside the landing area' : 'Stops in front of its spot')
    log(`${id} lands ${td.toFixed(0)}, strip clear after ${(clear - td).toFixed(0)}, parked ${out.toFixed(0)} at ${me.last.x.toFixed(0)}, ${me.last.z.toFixed(0)} after ${found.path.length.toFixed(0)} m`)
  })

  // ---------------------------------------------------------------- the respot
  const left = [...TO_BOW, ...TO_STREET, ...TO_LINE, ...TO_FRONT].map(who)
  while (left.length) towOne(left, clear)
  for (const crew of crews) {
    const go = drive(crew, [crew.me.home])
    if (!go) continue
    const t = wait([go], crew.free, go.seconds)
    if (t != null) crew.me.add(t, go.seconds, go.at)
  }
  steps.sort((a, b) => a[0] - b[0])
  const over = Math.max(...actors.filter((a) => a.parts).map((a) => a.end()))
  return {
    jets,
    actors,
    launches,
    landings,
    tows,
    steps,
    start: Math.min(...jets.map((j) => j.parts[0].t0)) - 20,
    launched,
    end: over + 15,
    deflector,
    strip,
    shuttle(n, t) {
      let v = 0
      for (const l of launches)
        if (l.cat === n && t >= l.t0) {
          const s = t - l.fire,
            top = sample(l.run, 'shut', l.run.sum.t0 + 8)
          v = s < 8 ? sample(l.run, 'shut', t - l.t0) : top * (1 - ease((s - 8) / TIMES.shuttle))
        }
      return v
    },
    wire(i, t) {
      let v = 0
      for (const l of landings) if (t >= l.t0 && t < l.t0 + 60) v = Math.max(v, pulled(l.run, i, t - l.t0, 18))
      return v
    },
  }
}
