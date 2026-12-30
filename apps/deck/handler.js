// The handler: decides who goes when, by the rules of rulebook.js. At every event on deck
// it looks at everything that could be done now, drops what a rule forbids, and does what
// costs least time. Nothing is planned from the start to the end, so another layout, number
// of aircraft or rule gives another day without a change here.
//
//   const h = createHandler(map, { waves: [{ F18F: 8, E2D: 1 }, 8], preset: 'day', rescue: true, exchange: 1 })
//   while (h.next()) {}      // one decision or one event at a time
//   h.report()
//
// live.js moves things and keeps them apart. Numbers only, no renderer.
import { createPlans, sample, pulled } from '../experience/flightplan.js'
import { pace, read } from '../experience/path.js'
import { outline, box, TUG } from '../experience/shapes.js'
import { createLive, running } from './live.js'
import { inbound, rollout } from './pattern.js'
import { HANGAR, ROOM } from './hangar.js'
import { createRulebook, places } from './rulebook.js'
import { meet } from './way.js'

const D = Math.PI / 180,
  ease = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t))
const LEAD = 13 // metres straight ahead onto the shuttle

// waves: how many aircraft fly in each, a number of F/A-18F or {F18F, E2D}. aircraft: the same
// for one wave. rescue: with the helicopter that is in the air all the time. exchange: how
// many aircraft come back broken and are exchanged by lift.
export function createHandler(map, { aircraft = 8, waves: wanted = [aircraft], preset = 'day', off = [], limits: own = {}, rescue = false, exchange = 0 } = {}) {
  const book = createRulebook({ off, limits: own, preset }),
    { limits } = book,
    live = createLive(map, { limits, blast: book.has('clear_of_exhaust') ? limits.blast : 0 }),
    { ways, tug } = live,
    flights = createPlans({ catapults: map.catapults, recovery: map.recovery, gear: map.gear }),
    line = map.recovery,
    strip = [box(line.p.x, line.p.z, line.a, -55, 125, 10)],
    jets = live.actors.filter((a) => a.type === 'F18F' || a.type === 'E2D'),
    helo = live.actors.find((a) => a.kind.startsWith('MH60S')),
    // Every parking spot of the layout. Any aircraft may stand on any of them.
    spots = jets.map((a) => ({ type: a.type, id: a.id, x: a.first.x, z: a.first.z, heading: a.first.heading, spot: a.id })),
    waitPlaces = [...spots.map((s) => ({ ...s, zone: 'spot' })), ...places()],
    CATS = [1, 2, 3, 4],
    area = live.closing('landing area', strip),
    decisions = [],
    launches = [],
    landings = [],
    refused = new Map() // the reasons of the last look, for the report
  // The outline of a type at a place, folded.
  const shapeAt = (type, p) => jets.find((a) => a.type === type).shape({ ...p, fold: 1, state: 'parked', hot: false }, false),
    asThing = (type, p) => ({ id: 'one more', high: shapeAt(type, p), low: shapeAt(type, p) })
  // where: deck, air or hangar. wave: the one it is meant for. ready: from when it may fly again.
  for (const a of jets) Object.assign(a, { where: 'deck', wave: null, ready: 0, warm: Infinity })
  // ---------------------------------------------------------------- catapults
  const cats = Object.fromEntries(
    CATS.map((n) => {
      const c = map.catapults[n],
        at = (u) => ({ x: c.p.x + Math.cos(c.a) * u, z: c.p.z - Math.sin(c.a) * u, heading: c.a }),
        sweep = { F18F: [], E2D: [] }
      for (const type in sweep) for (let u = 0; u < c.end + 3; u += 1.5) sweep[type].push(...outline(type + '_spread', 'high', at(u).x, at(u).z, c.a, 0.2))
      return [n, { n, c, stop: { F18F: at(0), E2D: at(-flights.REACH) }, at, sweep, wide: { F18F: [box(c.p.x, c.p.z, c.a, -7, c.end + 8, 6.6)], E2D: [box(c.p.x, c.p.z, c.a, -9, c.end + 8, 12.5)] }, plate: [map.fixed.deflectors[n - 1]], track: live.closing('track ' + n, [box(c.p.x, c.p.z, c.a, -9, c.end + 8, 12.5)]), deflector: live.closing('deflector ' + n, [map.fixed.deflectors[n - 1]]), jobs: [], free: -Infinity, down: -Infinity }]
    }),
  )
  let fired = -Infinity,
    lastCatapult = 0,
    lastType = '',
    rescueUp = rescue ? Infinity : -Infinity,
    touched = -Infinity,
    cleared = -Infinity,
    fault = ''
  const T = () => live.clock,
    firstLaunch = Math.max(limits.man, limits.engines, limits.start),
    // launch: the planned second. planned: launches that are decided. first: the real one.
    waves = wanted.map((q) => (typeof q === 'number' ? { F18F: q, E2D: 0 } : { F18F: 0, E2D: 0, ...q })).map((types, i) => ({ n: i + 1, types, want: types.F18F + types.E2D, launch: firstLaunch + i * limits.mission, jets: [], planned: 0, first: null, called: false, swaps: 0 })),
    // The wave whose launch goes on or comes next, from the first taxi on.
    now = () => waves.find((w) => w.planned < w.want && T() >= w.launch - limits.start),
    fires = (w) => launches.filter((l) => l.wave === w.n)

  // ---------------------------------------------------------------- what the rules see
  const standing = (boxes, without = []) => live.actors.filter((a) => a.kind !== 'closing' && !without.includes(a) && meet(a.shape(a.last(), false), boxes)),
    fits = (p, type = 'F18F') => {
      const b = ways.berth(p, type),
        c = Math.cos(b.heading),
        s = Math.sin(b.heading)
      return [tug.back - 0.5, 5].every((u) => [-1.5, 1.5].every((v) => live.deck.supported(b.x + c * u - s * v, b.z - s * u - c * v))) && !standing([box(b.x, b.z, b.heading, tug.back - 0.3, 5, 1.4)], jets.filter((a) => a.last().x === p.x && a.last().z === p.z)).some((a) => a.kind !== 'tractor')
    },
    onSpot = (a) => spots.find((s) => Math.hypot(a.last().x - s.x, a.last().z - s.z) < 0.4),
    taken = (s) => jets.some((a) => a.where !== 'air' && a.where !== 'hangar' && Math.hypot(a.last().x - s.x, a.last().z - s.z) < 0.4)
  // How deep each spot lies in its row: 0 can be left when the whole deck is full, 1 only
  // when those are gone, and so on. Worked out from the layout, once.
  const depth = new Map(),
    known = new Map()
  {
    let left = [...jets]
    const gone = []
    for (let n = 0; left.length; n++) {
      const out = left.filter((a) => n > 8 || ways.leaves(a.first, live.later([...gone, a]), 14, a.type))
      for (const a of out.length ? out : left) depth.set(a.id, n)
      gone.push(...(out.length ? out : left))
      left = left.filter((a) => !gone.includes(a))
    }
  }
  const near = (s, p) => Math.hypot(s.x - p.x, s.z - p.z),
    // An empty spot in the same row that has to be filled before this one.
    away = new Set(), // aircraft that a wave being put together will take away
    deeper = (spot) => spots.find((s) => s.type === spot.type && !taken(s) && near(s, spot) < 45 && depth.get(s.id) > depth.get(spot.spot))?.id || '',
    leavesHole = (jet) => ((o) => !!o && jets.some((b) => b !== jet && !away.has(b) && b.where !== 'air' && b.where !== 'hangar' && ((q) => q && near(q, o) < 32 && depth.get(q.id) < depth.get(o.id))(onSpot(b))))(onSpot(jet))
  // Whom would an aircraft on this spot shut in? jet: the one that goes there.
  function shutsIn(spot, jet) {
    const key = 'in ' + sign() + '|' + spot.x.toFixed(1) + spot.z.toFixed(1) + (jet?.id || '')
    if (!known.has(key)) {
      const one = asThing(spot.type, spot)
      known.set(
        key,
        askew().find((b) => {
          if (b === jet || Math.hypot(b.last().x - spot.x, b.last().z - spot.z) > 45) return false
          const others = live.later([b, ...(jet ? [jet] : [])])
          return ways.leaves(b.last(), others, 14, b.type) && !ways.leaves(b.last(), [...others, one], 14, b.type)
        })?.id || '',
      )
    }
    return known.get(key)
  }
  const world = {
    limits,
    get clock() {
      return T()
    },
    get toLaunch() {
      const w = now()
      return w ? w.want - w.planned : 0
    },
    // Still in the air and meant to land soon, or not yet out of the landing area.
    get toLand() {
      return jets.filter((a) => a.where === 'air' && due(a) - 330 <= T()).length + landings.filter((l) => l.clear > T()).length
    },
    // One aircraft is in the air, and nobody comes for a long time after it.
    get lastDown() {
      return jets.filter((a) => a.where === 'air' && due(a) - limits.mission / 2 <= T()).length === 1
    },
    // Aircraft that are on their way to a catapult or still have to go.
    get launching() {
      return waves.reduce((n, w) => n + (T() >= w.launch - limits.start ? w.want - fires(w).filter((l) => l.fire <= T()).length : 0), 0)
    },
    get enginesOn() {
      return waves.some((w) => T() >= w.launch - limits.engines && fires(w).filter((l) => l.fire <= T()).length < w.want)
    },
    get recovering() {
      return world.toLand > 0
    },
    lastFire: (n) => Math.max(-Infinity, ...cats[n].jobs),
    toCatapult: (jet) => Math.min(...CATS.map((n) => Math.hypot(cats[n].stop.F18F.x - jet.last().x, cats[n].stop.F18F.z - jet.last().z))),
    get lastCatapult() {
      return lastCatapult
    },
    onTrack: (n, type = 'F18F') => standing(cats[n].sweep[type]).map((a) => a.id),
    coversTrack: (jet) => CATS.some((n) => meet(jet.shape(jet.last(), false), cats[n].sweep.F18F)),
    queue: (n) => cats[n].jobs.filter((t) => t > T()).length,
    onStrip: (type) => standing(type === 'E2D' ? wideStrip : strip).map((a) => a.id),
    inStrip: (p, type = 'F18F') => meet(shapeAt(type, p), strip),
    // Does anything with wings still fly, or will it?
    get flying() {
      return waves.some((w) => w.planned < w.want) || jets.some((a) => a.where === 'air') || world.toLand > 0
    },
    get rescueUp() {
      return rescueUp
    },
    get lastType() {
      return lastType
    },
    get fired() {
      return fired
    },
    // Metres from the middle of the landing area.
    fromStrip: (jet) => Math.abs((jet.last().x - line.p.x) * Math.sin(line.a) + (jet.last().z - line.p.z) * Math.cos(line.a)),
    launchNumber: (jet) => launches.findLastIndex((l) => l.jet === jet.id),
    tractorFits: fits,
    towing: () => tows.filter((w) => w.t1 > T()).length,
    deeper,
    leavesHole,
    shutsIn,
    // Could it be pulled out of there again, as things stand?
    leaves: (p, jet) => ways.leaves(p, live.later([jet]), 14, jet.type) > 0,
  }
  const tows = [],
    // When an aircraft in the air is expected back.
    due = (a) => ((w) => (w.first ?? w.launch) + limits.mission)(waves[a.wave - 1])
  // Everything that was added since can be taken back, when only a part of a job works out.
  const mark = () => {
    const list = live.actors.map((a) => [a, a.parts.length])
    return () => list.forEach(([a, n]) => (a.parts.length = n))
  }
  // An E-2D needs its whole span along the landing line.
  const wideStrip = [...strip]
  for (let u = 0; u < 112; u += 2) wideStrip.push(...outline('E2D_spread', 'high', line.p.x + Math.cos(line.a) * u, line.p.z - Math.sin(line.a) * u, line.a, 0.3))
  const tell = (t, jet, what, why = '') => decisions.push({ t, jet, what, why })
  // When nothing goes any more, rules that may bend are left out, one decision at a time.
  // How often somebody made room since the last launch, landing or tow.
  let rooms = 0
  let bent = false,
    deep = false
  const no = (what, r) => (refused.set(what, r), null)

  // ---------------------------------------------------------------- launch
  // A piece of a path, and the last place on it that keeps clear of the deflector.
  const piece = (path, a, b) => {
    const n = Math.max(3, Math.ceil((b - a) / 0.2) + 1),
      out = { n, length: b - a }
    for (const k of ['x', 'z', 'heading', 'k']) out[k] = Float64Array.from({ length: n }, (_, i) => read(path, a + ((b - a) * i) / (n - 1))[k])
    return out
  }
  function holdAt(path, cat, type) {
    let last = 0
    for (let s = 0; s < path.length; s += 0.5) {
      if (meet(outline(type + '_folded', 'high', ...((p) => [p.x, p.z, p.heading])(read(path, s)), limits.behind), cat.plate)) break
      last = s
    }
    return last > 6 && last < path.length - 8 ? last : null
  }
  // Who flies in this wave? One after the other, so that each has a way out once the ones
  // before it are gone. The rules for launches say who is liked.
  function call(w) {
    w.called = true
    const left = { ...w.types },
      fit = jets.filter((a) => a.where === 'deck' && !a.wave && !a.broken && a.ready <= w.launch - limits.start)
    away.clear()
    // Bow and waist take turns here too, or a wave of the bow alone has to queue.
    const kept = lastCatapult,
      closest = (a) => CATS.reduce((m, n) => (Math.hypot(cats[n].stop.F18F.x - a.last().x, cats[n].stop.F18F.z - a.last().z) < Math.hypot(cats[m].stop.F18F.x - a.last().x, cats[m].stop.F18F.z - a.last().z) ? n : m))
    while (w.jets.length < w.want) {
      const list = fit.filter((a) => !away.has(a) && left[a.type] > 0).map((a) => ({ a, c: book.cost('launch', { jet: a, cat: closest(a) }, world) + world.toCatapult(a) / limits.taxi }))
      list.sort((p, q) => p.c - q.c)
      const pick = list.find(({ a }) => ways.open(a.last(), live.later([...away, a]), a.type))
      if (!pick) break
      away.add(pick.a)
      left[pick.a.type]--
      w.jets.push(pick.a)
      pick.a.wave = w.n
      lastCatapult = closest(pick.a)
    }
    lastCatapult = kept
    away.clear()
    if (w.jets.length < w.want) short(w, w.jets.length, left.F18F > 0 ? 'no other aircraft can get out' : 'the E-2D is still in the air')
    tell(T(), `Wave ${w.n}`, `Crews go to ${w.jets.length} aircraft`, w.jets.map((a) => a.id).join(', '))
    return true
  }
  const short = (w, n, why = 'the others cannot get out') => {
    tell(T(), `Wave ${w.n}`, `Flies with ${n} instead of ${w.want}`, why)
    w.want = n
  }
  const startUp = (a) => {
    const s = a.last()
    a.add(Math.max(T(), a.end()), limits.startup, () => ({ ...s, state: 'starting', hot: true }))
    a.add(a.end(), 0, () => ({ ...s, state: 'ready', hot: true }))
    a.warm = a.end() + limits.warm
  }
  const shutDown = (a) => {
    const s = a.last()
    a.add(Math.max(T(), a.end()), limits.shutdown, () => ({ ...s, fold: 1, state: 'stopping', hot: true }))
    a.add(a.end(), 0, () => ({ ...s, fold: 1, state: 'parked', hot: false }))
    a.warm = Infinity
  }
  function engines() {
    for (const w of waves) {
      if (T() < w.launch - limits.engines) break
      const list = w.jets.filter((a) => a.where === 'deck' && a.wave === w.n && a.warm === Infinity && a.end() <= T())
      if (!list.length) continue
      const a = list.map((jet) => ({ jet, c: book.cost('start', { jet }, world) })).sort((p, q) => p.c - q.c)[0].jet
      startUp(a)
      tell(T(), a.id, 'Starts its engines', `wave ${w.n}`)
      return true
    }
    return false
  }
  // Nobody of the wave has a way out: another aircraft flies instead.
  function swap() {
    const w = now()
    if (!w || w.swaps > 5) return false
    const stuck = w.jets.find((a) => a.where === 'deck' && a.wave === w.n && a.end() <= T()),
      spare = stuck && jets.filter((a) => a.type === stuck.type && a.where === 'deck' && !a.wave && !a.broken && !w.out?.has(a.id) && a.ready <= T() && a.end() <= T()).sort((a, b) => world.toCatapult(a) - world.toCatapult(b)).find((a) => ways.open(a.last(), live.later([a]), a.type))
    if (!spare) return false
    w.swaps++
    ;(w.out ??= new Set()).add(stuck.id)
    w.jets.splice(w.jets.indexOf(stuck), 1, spare)
    stuck.wave = null
    spare.wave = w.n
    if (running(stuck.last())) shutDown(stuck)
    startUp(spare)
    tell(T(), spare.id, `Flies instead of ${stuck.id}`, 'which is blocked')
    return true
  }
  function chooseLaunch() {
    const wave = now()
    if (!wave) return null
    const types = [...new Set(wave.jets.filter((a) => a.where === 'deck').map((a) => a.type))],
      opens = Object.fromEntries(
        types.map((type) => [
          type,
          CATS.filter((n) => {
            const r = book.refuse('catapult', { cat: n, type }, world)
            if (r) no('catapult ' + n, r)
            return !r
          }),
        ]),
      )
    if (!types.some((q) => opens[q].length)) return null
    const ready = (n) => Math.max(T(), cats[n].down),
      list = jets
        .filter((a) => a.where === 'deck' && a.wave === wave.n && a.warm <= T() && a.end() <= T() && opens[a.type].length)
        .flatMap((jet) => {
          const at = opens[jet.type].map((n) => {
            const s = cats[n].stop[jet.type]
            return { n, cost: Math.max(ready(n), T() + Math.hypot(s.x - jet.last().x, s.z - jet.last().z) / limits.taxi) - T() + book.cost('launch', { jet, cat: n }, world) }
          })
          return [{ jet, at, best: Math.min(...at.map((q) => q.cost)) }]
        })
        .sort((p, q) => p.best - q.best)
    let best = null,
      seen = 0
    const blocked = []
    for (const { jet, at, best: bound } of list) {
      if ((best && bound > best.score) || seen > 4) break
      const goals = at.map(({ n, cost }) => ((q) => ({ ...q, n, cost: limits.taxi * (cost + 90) - Math.hypot(q.x - jet.last().x, q.z - jet.last().z) }))(cats[n].stop[jet.type]))
      for (const g of goals) g.cost = Math.max(0, g.cost)
      const way = ways.find('taxi', jet.last(), goals, live.later([jet]), { quick: true, limit: 25000, tail: LEAD, type: jet.type })
      if (!way) {
        blocked.push(jet.id)
        continue
      }
      seen++
      const path = way.legs.at(-1).path,
        end = goals.reduce((p, q) => (Math.hypot(q.x - path.x[path.n - 1], q.z - path.z[path.n - 1]) < Math.hypot(p.x - path.x[path.n - 1], p.z - path.z[path.n - 1]) ? q : p)),
        // Try it for real, look when it would launch, and take it back.
        back = mark(),
        plan = { jet, cat: cats[end.n], path, wave },
        job = launch(plan)
      back()
      if (!job) continue
      const score = job.fire - Math.max(T(), wave.launch) + book.cost('launch', { jet, cat: end.n }, world) + (job.there - T()) / 10
      if (!best || score < best.score) best = { ...plan, score }
    }
    if (!best && !list.length) return null
    if (!best) return no('launch', { rule: 'way', why: 'nobody has a way to a catapult', by: [], blocked })
    return best
  }
  // The movements of a launch. Returns when it fires, or null and leaves nothing behind.
  function launch({ jet, cat, path, wave }) {
    const back = mark(),
      t0 = T(),
      onto = Math.max(cat.down, book.after('onto', { cat: cat.n }, world)),
      hold = onto > t0 ? holdAt(path, cat, jet.type) : null,
      go = (p) => live.movements('taxi', { legs: [{ dir: 1, path: p }] }, jet)
    let there
    if (hold) {
      if (live.commit(go(piece(path, 0, hold)), t0, 600) == null) return back(), null
      there = live.commit(go(piece(path, hold, path.length)), Math.max(jet.end(), onto), 900)
    } else there = live.commit(go(path), Math.max(t0, onto), 900)
    if (there == null) return back(), null
    const began = jet.parts.find((p) => p.t1 > t0 && p.end.state === 'taxi')?.t0 ?? t0
    flights.settings.catapult = cat.n
    const mode = jet.type === 'E2D' ? 'hawk' : 'launch',
      unfold = jet.type === 'E2D' ? limits.spreadE2D : limits.spread,
      from0 = jet.type === 'E2D' ? -flights.REACH : 0,
      run = flights.solve(mode),
      lead = run.sum.t0,
      stand = { ...cat.stop[jet.type], y: 0, fold: 0, hot: true },
      on = (c) => ({ me: c, at: () => ({ ...c.first, on: true, boxes: c === cat.track ? cat.wide[jet.type] : null }), pass: [jet.id, cat.deflector.id, cat.track.id] }),
      wings = { me: jet, at: () => stand, pass: [cat.track.id, cat.deflector.id] },
      open = live.gap([wings], there, unfold, 900)
    if (open == null) return back(), null
    if (open > there) jet.add(there, open - there, () => ({ ...stand, fold: 1, state: 'hold' }))
    const soonest = Math.max(open + unfold + limits.checks + lead, fired + limits.apart, cat.free, wave.launch, book.after('fire', { jet, cat: cat.n }, world)),
      // The deflector is up and the track closed from half a minute before.
      from = live.gap([on(cat.track), on(cat.deflector)], soonest - 20, 20 + limits.deflector, 900)
    if (from == null || from === Infinity) return back(), null
    const fire = from + 20,
      seconds = run.x.length / 60
    jet.add(open, unfold, (t) => ({ ...stand, fold: 1 - ease(t / unfold), state: 'spreading' }))
    // Full power comes 3.6 s after the stop on the shuttle.
    const power = Math.max(6, lead - 3.6)
    jet.add(jet.end(), fire - power - jet.end(), () => ({ ...stand, state: 'catapult' }))
    jet.add(fire - power, power, () => ({ ...stand, state: 'power' }))
    jet.add(fire, seconds - lead, (t) => ({ ...cat.at(from0 + sample(run, 'x', t + lead)), y: sample(run, 'z', t + lead), fold: 0, state: 'launch' }))
    const v = sample(run, 'x', seconds - 0.1) - sample(run, 'x', seconds - 1.1),
      end = jet.last()
    jet.add(jet.end(), 25, (t) => ({ ...end, x: end.x + Math.cos(end.heading) * (v * t + t * t), z: end.z - Math.sin(end.heading) * (v * t + t * t), y: end.y + 4 * t, gone: t >= 25, state: 'away' }))
    for (const c of [cat.track, cat.deflector]) {
      c.add(from, 20 + limits.deflector, on(c).at)
      c.add(c.end(), 0, () => ({ ...c.first, on: false }))
    }
    return { jet, cat, hold, there, from, fire, run, began, wave }
  }
  // It is decided.
  function sendOff({ jet, cat, hold, there, from, fire, run, began, wave }) {
    jet.where = 'air'
    jet.warm = Infinity
    wave.first ??= fire
    wave.planned++
    fired = fire
    lastCatapult = cat.n
    lastType = jet.type
    cat.free = fire + limits.recharge
    cat.down = fire + limits.deflector
    cat.jobs.push(fire)
    rooms = 0
    launches.push({ jet: jet.id, type: jet.type, wave: wave.n, cat: cat.n, up: Math.max(there + 2, from), fire, run })
    tell(began, jet.id, `Taxis to catapult ${cat.n}`, hold ? 'and waits behind the deflector' : '')
    tell(fire, jet.id, `Launch, catapult ${cat.n}`)
    return true
  }

  // ---------------------------------------------------------------- landing
  function park(jet, things, all = waitPlaces) {
    const list = all
      .filter((p) => !p.spot || (p.type === jet.type && !taken(p)))
      .map((p) => ({ ...p, cost: book.cost('park', { jet, place: p }, world) }))
      .filter((p) => ways.free('taxi', p, things, false, jet.type) && !book.refuse('park', { jet, place: p }, world))
    if (!list.length) return null
    const low = Math.min(...list.map((p) => p.cost)),
      count = {}
    for (const p of list) p.cost -= low
    // Some of every zone, or a full bow hides the free places behind it.
    return list.sort((a, b) => a.cost - b.cost).filter((p) => (count[p.zone] = (count[p.zone] || 0) + 1) <= 16)
  }
  // A place and the way to it. The rules that take long are asked for the found one only.
  function berthing(jet, from, all) {
    const things = live.later([jet])
    let goals = park(jet, things, all) || []
    // The best places first, a few at a time, or the search spends itself on closed ones.
    for (let n = 0; goals.length && n < 40; n++) {
      const some = goals.slice(0, 6),
        way = ways.find('taxi', from, some, things, { spread: jet.type === 'E2D' ? 34 : 17, quick: true, limit: 6000, type: jet.type })
      if (!way) {
        goals = goals.slice(some.length)
        continue
      }
      const { path } = way.legs.at(-1),
        x = path.x[path.n - 1],
        z = path.z[path.n - 1],
        goal = some.reduce((p, q) => (Math.hypot(q.x - x, q.z - z) + Math.abs(Math.sin((q.heading - path.heading[path.n - 1]) / 2)) < Math.hypot(p.x - x, p.z - z) + Math.abs(Math.sin((p.heading - path.heading[path.n - 1]) / 2)) ? q : p))
      if (!book.refuse('park', { jet, place: goal }, world, true)) return { way, goal }
      goals = goals.filter((p) => Math.hypot(p.x - goal.x, p.z - goal.z) > 4)
    }
    return null
  }
  let pass = 0
  function land() {
    const air = jets.filter((a) => a.where === 'air' && a.end() <= T() && T() >= due(a) - 330)
    if (!air.length) return null
    const jet = air.map((a) => ({ a, c: book.cost('land', { jet: a }, world) })).sort((p, q) => p.c - q.c)[0].a,
      r = book.refuse('land', { jet }, world)
    if (r) return no('landing', r)
    const hawk = jet.type === 'E2D',
      way_ = inbound(flights, pass + 1, hawk ? 'trap' : 'landing'),
      { run } = way_,
      S = run.sum,
      stop = S.stop + 4.6,
      from = rollout(run, line, stop),
      found = vain.has(jet.type + ' land ' + sign()) ? null : berthing(jet, from)
    let stays = null
    if (!found) {
      vain.add(jet.type + ' land ' + sign())
      // The last one does not circle until all others are towed away.
      if (world.lastDown && T() >= Math.max(due(jet), touched + limits.land)) stays = berthing(jet, from, runway)
    }
    if (!found && !stays) {
      return no('landing', { rule: 'park', why: 'no parking place can be reached from the wires', by: [] })
    }
    const { way, goal } = found || stays
    const path = way.legs.at(-1).path,
      table = pace(path, { top: hawk ? Math.min(3, limits.clear) : limits.clear, accel: 0.8, brake: 0.6, side: 0.9 }),
      out = (t) => ({ ...(({ x, z, heading }) => ({ x, z, heading }))(read(path, table.at(t))), y: 0, fold: ease((t - 1) / (hawk ? 11 : 7)), state: 'taxi_in' })
    let foul = 0
    for (let t = 0; t <= table.seconds; t += 0.25) if (meet(jet.shape(out(t), false), strip)) foul = t
    const closed = { me: area, at: () => ({ ...area.first, on: true }), pass: [jet.id] },
      ready = S.td + limits.ready
    // When it would touch down if the deck always had a place.
    const before = landings.filter((l) => l.wave === jet.wave).length,
      expected = due(jet) + before * limits.land
    let td = Math.max(due(jet), touched + limits.land, cleared + limits.ready, T() + S.td + way_.seconds)
    for (let n = 0; ; n++, td += 3) {
      if (n > 200) return no('landing', { rule: 'way', why: 'the landing area does not get free', by: [] })
      if (!live.met([closed], td - ready, ready - S.td + stop + foul) && !live.met([{ me: jet, at: out, pass: [area.id] }], td - S.td + stop, table.seconds)) break
    }
    const t0 = td - S.td
    pass++
    jet.add(t0 - way_.seconds, way_.seconds, (t) => ({ ...way_.at(t), state: 'flight' }))
    jet.add(t0, S.td, (t) => ({ ...rollout(run, line, t), state: 'final' }))
    jet.add(td, stop - S.td, (t) => ({ ...rollout(run, line, t + S.td), state: 'landing' }))
    jet.add(jet.end(), table.seconds, out)
    area.add(td - ready, ready - S.td + stop + foul, closed.at)
    area.add(area.end(), 0, () => ({ ...area.first, on: false }))
    tell(td, jet.id, `Lands, wire ${S.wire + 1}`)
    const end = jet.end()
    shutDown(jet)
    jet.ready = jet.end() + limits.turnaround
    jet.back = jet.wave
    jet.wave = null
    // Some come back broken: spread over the landings, always the same ones.
    if (exchange > jets.filter((a) => a.broken).length && jet.type === 'F18F' && landings.length % 3 === 1) {
      jet.broken = true
      tell(end, jet.id, 'Reports a fault, cannot fly again today')
    }
    tell(end, jet.id, goal.zone === 'spot' ? `Parks on spot ${goal.spot}` : 'Parks ' + goal.text, stays ? 'the last one, and no other place is free' : '')
    jet.where = 'deck'
    touched = td
    cleared = Math.max(t0 + stop + foul, td + limits.reset)
    rooms = 0
    landings.push({ jet: jet.id, type: jet.type, pass, wave: jet.back, late: td - expected, t0, td, run, wire: S.wire, clear: t0 + stop + foul })
    return true
  }

  // ---------------------------------------------------------------- tow
  const askew = () => jets.filter((a) => a.where !== 'air' && !onSpot(a) && !running(a.last()) && a.where !== 'hangar' && !a.broken)
  function tow() {
    if (world.launching) return null
    const left = askew().filter((a) => a.end() <= T()),
      free = spots.filter((s) => !taken(s))
    if (!left.length) return null
    const pairs = []
    for (const spot of free) {
      const r = book.refuse('tow', { spot }, world, false, bent)
      if (r) no('spot ' + spot.id, r)
      else for (const jet of left) if (jet.type === spot.type) pairs.push({ jet, spot, cost: Math.hypot(jet.last().x - spot.x, jet.last().z - spot.z) + book.cost('tow', { jet, spot }, world) })
    }
    pairs.sort((p, q) => p.cost - q.cost)
    const key = (p) => `${p.jet.id} ${p.spot.id} ${sign()}`
    const nearestTractor = (jet) => {
      const b = ways.berth(jet.last(), jet.type),
        far = (c) => Math.hypot(c.last().x - b.x, c.last().z - b.z)
      return live.actors.filter((c) => c.kind === 'tractor').reduce((c, d) => (far(d) < far(c) ? d : c))
    }
    // A spot that nobody could leave cannot be entered either, and the same for a place where
    // an aircraft stands: that is quick to find out, and saves most of the long searches.
    const gate = (name, spot, jet) => {
        const k = `gate ${name} ${jet.id} ${sign()}`
        // The tractor that brought it here may still stand right in front: that one takes the job.
        if (!known.has(k)) known.set(k, ways.leaves(spot, live.later([jet, nearestTractor(jet)]), name === 'stand' ? 28 : 14, jet.type))
        return known.get(k)
      }
    let looks = 0
    for (const p of pairs) {
      const goal = held.get(p.spot.id)
      if (goal && !taken(goal)) continue
      if ((!deep && vain.has(key(p))) || (deep !== true && !gate('spot ' + p.spot.id, p.spot, p.jet)) || (deep !== true && !gate('stand', p.jet.last(), p.jet) && Math.hypot(p.jet.last().x - p.spot.x, p.jet.last().z - p.spot.z) > 40)) continue
      const shut = book.refuse('tow', p, world, true, bent)
      if (shut) {
        no('spot ' + p.spot.id, shut)
        continue
      }
      // A longer look for the same is only worth it once.
      if (deep === 2 && (++looks > 2 || vain.has('long ' + key(p)))) continue
      if (deep === 2) vain.add('long ' + key(p))
      const at = T(),
        r = live.byTractor(p.jet, { x: p.spot.x, z: p.spot.z, heading: p.spot.heading }, 400, !!deep)
      if (!r) {
        vain.add(key(p))
        continue
      }
      const done = p.jet.end()
      rooms = 0
      tows.push({ jet: p.jet.id, tractor: r.tractor, t0: at, t1: done })
      tell(at, p.jet.id, `Towed to spot ${p.spot.id}`, r.tractor.replace('_', ' ') + (bent ? ', to make room for a landing' : ''))
      tell(done, p.jet.id, 'Chocked and chained')
      return true
    }
    if (left.length && !left.some((a) => a.end() > T())) no('tow', { rule: 'way', why: 'no way for a tow', by: [], blocked: left.map((a) => a.id) })
    return null
  }
  // Where everybody will stand. The same again cannot give another answer.
  const vain = new Set(),
    sign = () => jets.map((a) => (a.where === 'air' || a.where === 'hangar' ? '-' : ((p) => (p.x | 0) + ',' + (p.z | 0))(a.last()))).join(' ')

  // ---------------------------------------------------------------- rescue helicopter
  // It goes up from its own spot before the first launch and comes back when all are down.
  // The flight is simple: straight up, out over the nearest deck edge, and a place abeam.
  const RESCUE = { unfold: 60, start: 90, up: 12, out: 75, stop: 60, fold: 60, x: 90, z: 1100, y: 60 }
  let guard = rescue && helo ? 'deck' : 'none'
  function helicopter() {
    if (guard === 'none' || guard === 'done' || helo.end() > T()) return false
    const home = helo.first,
      base = { x: home.x, z: home.z, heading: home.heading, y: 0, fold: 0, hot: true },
      // Somebody under the rotor?
      rotor = outline(helo.kind.replace('folded', 'spread'), 'high', home.x, home.z, home.heading, 0.3)
    if (guard === 'deck') {
      if (T() < firstLaunch - limits.rescue) return false
      const by = standing(rotor, [helo]).map((a) => a.id)
      if (by.length) return no('rescue', { rule: 'rotor', why: 'somebody stands under the rotor', by })
      const seconds = RESCUE.unfold + RESCUE.start + RESCUE.up,
        at = live.gap([{ me: helo, at: () => base }], T(), seconds, 600)
      if (at == null) return false
      helo.add(at, RESCUE.unfold, (t) => ({ ...base, hot: false, fold: 1 - ease(t / RESCUE.unfold), state: 'unfolding' }))
      helo.add(helo.end(), RESCUE.start, () => ({ ...base, state: 'rotor' }))
      helo.add(helo.end(), RESCUE.up, (t) => ({ ...base, y: 12 * ease(t / RESCUE.up), state: 'hover' }))
      rescueUp = helo.end()
      const side = Math.sign(home.z) || 1
      helo.add(rescueUp, RESCUE.out, (t) => ((u) => ({ ...base, x: home.x + (RESCUE.x - home.x) * u, z: home.z + (side * RESCUE.z - home.z) * u * u, y: 12 + (RESCUE.y - 12) * u, state: 'guard flight' }))(ease(t / RESCUE.out)))
      guard = 'up'
      tell(at, helo.id, 'Rescue helicopter starts its rotor')
      tell(rescueUp, helo.id, 'Rescue helicopter is in the air')
      return true
    }
    if (book.refuse('rescue', { jet: helo }, world)) return false
    const by = standing(rotor, [helo]).map((a) => a.id)
    if (by.length) return no('rescue', { rule: 'rotor', why: 'somebody stands on its spot', by })
    const from = helo.last(),
      down = RESCUE.up + RESCUE.stop + RESCUE.fold,
      at = live.gap([{ me: helo, at: () => base }], T() + RESCUE.out, down, 900)
    if (at == null) return false
    if (at - RESCUE.out > helo.end()) helo.add(helo.end(), at - RESCUE.out - helo.end(), () => ({ ...from, state: 'guard' }))
    helo.add(helo.end(), RESCUE.out, (t) => ((u) => ({ ...base, x: home.x + (from.x - home.x) * (1 - u), z: home.z + (from.z - home.z) * (1 - u) ** 2, y: 12 + (from.y - 12) * (1 - u), state: 'guard flight' }))(ease(t / RESCUE.out)))
    helo.add(helo.end(), RESCUE.up, (t) => ({ ...base, y: 12 * (1 - ease(t / RESCUE.up)), state: 'hover' }))
    tell(helo.end(), helo.id, 'Rescue helicopter lands')
    helo.add(helo.end(), RESCUE.stop, () => ({ ...base, state: 'rotor' }))
    helo.add(helo.end(), RESCUE.fold, (t) => ({ ...base, hot: false, fold: ease(t / RESCUE.fold), state: 'unfolding' }))
    helo.add(helo.end(), 0, () => ({ ...base, hot: false, fold: 1, state: 'parked' }))
    guard = 'done'
    return true
  }

  // ---------------------------------------------------------------- lifts and hangar
  // The hangar is a number of aircraft that are ready. One that came back broken is towed onto a
  // lift, tied down and lowered. The lift brings a ready one up, which is towed to a free spot.
  const lifts = map.lifts.map((l, i) => {
    const [x0, z0] = l.min,
      [x1, z1] = l.max,
      port = z0 + z1 < 0,
      // Nose inboard and clear of the edge, the tail over the water, as on the spots beside it.
      place = { x: (x0 + x1) / 2, z: port ? z1 - 11.8 : z0 + 11.8, heading: port ? -90 * D : 90 * D }
    return { i, id: l.id, port, place, floor: [{ x: (x0 + x1) / 2, z: (z0 + z1) / 2, c: 1, s: 0, a: (x1 - x0) / 2 + 1, b: (z1 - z0) / 2 + 1 }], shut: live.closing(l.id, [{ x: (x0 + x1) / 2, z: (z0 + z1) / 2, c: 1, s: 0, a: (x1 - x0) / 2 + 1, b: (z1 - z0) / 2 + 1 }]), runs: [], with: null }
  })
  const rides = []
  let fresh = 0
  const NAME = { lift_starboard_aft: 'aft starboard lift', lift_starboard_forward: 'forward starboard lift', lift_port_aft: 'port lift' }
  // Bring a broken aircraft onto a lift.
  const stuckAt = new Map()
  function toLift() {
    const slow = deep === 2
    if (world.enginesOn || world.toLand || world.towing() >= limits.tractors) return false
    for (const jet of jets.filter((a) => a.broken && a.where === 'deck' && !a.lift && a.end() <= T() && !running(a.last()))) {
      const list = lifts
        // Below deck there must be room for one more, and the next ready one in its place.
        .filter((l) => !l.with && l.shut.end() <= T() && l.runs.length / 2 < ROOM[l.id] && !(l.runs.length && T() < l.runs[0][0] + limits.lift + HANGAR.ready))
        .map((l) => ({ l, c: Math.hypot(l.place.x - jet.last().x, l.place.z - jet.last().z) + book.cost('lift', { jet, lift: l }, world) }))
        .sort((p, q) => p.c - q.c)
      for (const { l } of list) {
        const why = book.refuse('lift', { jet, lift: l }, world),
          by = standing(l.floor, [jet]).map((a) => a.id),
          key = `lift ${l.id} ${jet.id} ${slow} ${sign()}`
        if (why || by.length || vain.has(key)) continue
        const at = T(),
          r = live.byTractor(jet, l.place, 400, slow)
        if (!r) {
          vain.add(key)
          stuckAt.set(jet.id, l.place)
          no('lift', { rule: 'way', why: 'no way to a lift', by: [], blocked: [jet.id] })
          continue
        }
        jet.lift = l
        l.with = jet
        rooms = 0
        tows.push({ jet: jet.id, tractor: r.tractor, t0: at, t1: jet.end() })
        tell(at, jet.id, `Broken, towed to the ${NAME[l.id]}`, r.tractor.replace('_', ' '))
        return true
      }
    }
    return false
  }
  function runLift() {
    for (const l of lifts) {
      const jet = l.with
      if (!jet || jet.where !== 'deck' || jet.end() > T()) continue
      // The lift moves only when nobody but the tied aircraft is on it, the tractor included.
      const alone = !standing(l.floor, [jet]).length,
        begin = T() + limits.chain,
        total = limits.horn + limits.lift + limits.hangar + limits.horn + limits.lift
      if (!alone || live.met([{ me: l.shut, at: () => ({ ...l.shut.first, on: true }), pass: [jet.id] }], begin, total)) continue
      const p = { ...jet.last(), hot: false },
        down = begin + limits.horn,
        up = down + limits.lift + limits.hangar + limits.horn,
        deep = 11
      jet.add(T(), limits.chain, () => ({ ...p, state: 'chained' }))
      jet.add(begin, limits.horn, () => ({ ...p, state: 'chained' }))
      jet.add(down, limits.lift, (t) => ({ ...p, y: -deep * ease(t / limits.lift), state: 'lift' }))
      jet.add(jet.end(), 0, () => ({ ...p, y: -deep, gone: true, state: 'hangar' }))
      l.shut.add(begin, total, () => ({ ...l.shut.first, on: true }))
      l.shut.add(l.shut.end(), 0, () => ({ ...l.shut.first, on: false }))
      jet.where = 'hangar'
      jet.lift = null
      // The next number that is not on board yet.
      let id
      do id = String(230 + fresh++)
      while (live.who(id))
      const next = live.aircraft(id, jet.kind, { ...l.place, gone: true })
      next.add(up, limits.lift, (t) => ({ ...p, ...l.place, y: -deep * (1 - ease(t / limits.lift)), fold: 1, state: 'lift' }))
      next.add(next.end(), limits.chain, () => ({ ...p, ...l.place, y: 0, fold: 1, state: 'chained' }))
      next.add(next.end(), 0, () => ({ ...p, ...l.place, y: 0, fold: 1, state: 'parked' }))
      Object.assign(next, { where: 'deck', wave: null, ready: next.end(), warm: Infinity })
      jets.push(next)
      l.with = null
      l.runs.push([down, limits.lift, 1], [up, limits.lift, 0])
      rides.push({ lift: l.id, down: jet.id, up: id, t0: begin, t1: begin + total })
      tell(begin, jet.id, `Three horns, the ${NAME[l.id]} goes down`)
      tell(next.end() - limits.chain, id, 'Comes up from the hangar, ready to fly')
      return true
    }
    return false
  }
  // The lift itself, tied aircraft and all, is asked about in values().

  // ---------------------------------------------------------------- make room
  // Nothing else is possible and nothing moves any more. Somebody has to go aside.
  const moved = new Map(),
    held = new Map(), // a spot that was emptied to reach another one stays empty until that is filled
    runway = []
  for (let u = 20; u <= 118; u += 14) for (const h of [0, 90, 180, 270]) runway.push({ zone: 'landing area', text: 'in the landing area', x: line.p.x + Math.cos(line.a) * u, z: line.p.z - Math.sin(line.a) * u, heading: line.a + h * D })
  // Engines on, over there, engines off.
  function onItsOwn(a, goals) {
    const back = mark(),
      warm = a.warm,
      cold = !running(a.last())
    if (cold) startUp(a)
    const r = live.byItself(a, goals, { quick: true, limit: 20000 })
    if (!r) {
      back()
      a.warm = warm
      return null
    }
    if (cold) shutDown(a)
    return r
  }
  function makeRoom() {
    const target = new Map(), // whom to move, for which empty spot
      names = new Map(),
      add = (id, n = 1) => names.set(id, (names.get(id) || 0) + n)
    for (const [what, r] of refused) {
      r.by.forEach((id) => add(id, 3))
      if (what === 'tow') continue
      for (const id of (r.blocked || []).slice(0, 5)) {
        const a = live.who(id),
          to = (what === 'lift' && stuckAt.get(id)) || cats[2].stop.F18F
        for (const b of live.blockers(id, to)) add(b)
      }
    }
    const empty = spots.filter((s) => !taken(s)),
      close = (p) => empty.reduce((n, s) => Math.min(n, Math.hypot(s.x - p.x, s.z - p.z)), Infinity)
    if (refused.has('tow')) {
      // Whose leaving opens an empty spot? And those that wait close to one.
      for (const s of empty) {
        if (ways.leaves(s, live.later([]), 14, s.type)) continue
        const beside = jets.filter((b) => b.where !== 'air' && b.where !== 'hangar' && Math.hypot(b.last().x - s.x, b.last().z - s.z) < 32).sort((b, c) => Math.hypot(b.last().x - s.x, b.last().z - s.z) - Math.hypot(c.last().x - s.x, c.last().z - s.z)),
          key = beside.filter((b) => ways.leaves(s, live.later([b]), 14, s.type))
        for (const b of key.length ? key : beside.slice(0, 2)) target.set(b.id, s)
        for (const b of key) add(b.id, 3)
        // Nobody alone: then the nearest first.
        if (!key.length) beside.slice(0, 2).forEach((b, i) => add(b.id, 2.5 - i))
      }
      for (const b of askew()) add(b.id, 1 + 20 / (10 + close(b.last())))
    }
    const queue = [...names].sort((a, b) => b[1] - a[1]).map(([id]) => id),
      asked = new Set()
    // When one cannot get out itself, whoever holds it in goes first.
    const heldIn = (a) => {
      const middle = { x: line.p.x + Math.cos(line.a) * 75, z: line.p.z - Math.sin(line.a) * 75 }
      const more = live.blockers(a.id, middle).filter((id) => !asked.has(id))
      for (const id of more) if (target.has(a.id)) target.set(id, target.get(a.id))
      queue.unshift(...more)
    }
    while (queue.length) {
      const id = queue.shift(),
        a = live.who(id)
      if (asked.has(id)) continue
      asked.add(id)
      if (!jets.includes(a) || (moved.get(id) || 0) > 3 || a.end() > T() || a.where !== 'deck' || a.lift) continue
      const at = T(),
        left = onSpot(a),
        things = live.later([a]),
        // The landing area is a good place for it once nobody has to land.
        open = world.toLand || world.enginesOn ? waitPlaces : [...waitPlaces, ...runway],
        goals = open
          .filter((p) => !p.spot && Math.hypot(p.x - a.last().x, p.z - a.last().z) > 12 && (open !== waitPlaces || !world.inStrip(p, a.type)) && ways.free('taxi', p, things, false, a.type) && fits(p, a.type))
          .map((p) => ({ ...p, cost: Math.hypot(p.x - a.last().x, p.z - a.last().z) + 3 * Math.max(0, 45 - close(p)) }))
      if (!goals.length) {
        heldIn(a)
        continue
      }
      goals.sort((p, q) => p.cost - q.cost)
      for (let i = 0; i < goals.length && i < 12; ) ways.leaves(goals[i], things, 14, a.type) ? i++ : goals.splice(i, 1)
      // One that waits for a tow goes where the tow will work, if there is such a place.
      if (refused.has('tow') && !onSpot(a)) {
        const good = [],
          tried = [],
          // The empty spots that can be entered at all, the innermost first.
          open_ = empty.filter((q) => q.type === a.type && !deeper({ ...q, spot: q.id }) && ways.leaves(q, things, 14, a.type)).slice(0, 2)
        let looks = 0
        for (const p of goals) {
          if (good.length > 1 || tried.length > 13) break
          if (tried.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 9)) continue
          tried.push(p)
          if (looks > 8 || !ways.leaves(p, things, 14, a.type)) continue
          if (open_.some((q) => ++looks < 10 && ways.find('tow', p, q, things, { quick: true, type: a.type }))) good.push(p)
        }
        if (good.length) goals.splice(0, Infinity, ...good)
      }
      const r = (!running(a.last()) && live.byTractor(a, goals.slice(0, 4), 400)) || onItsOwn(a, goals.slice(0, 12))
      if (!r) {
        heldIn(a)
        continue
      }
      if (left && target.has(id)) held.set(left.id, target.get(id))
      moved.set(id, (moved.get(id) || 0) + 1)
      tell(at, id, 'Makes room', r.how === 'tow' ? 'with ' + r.tractor.replace('_', ' ') : 'on its own')
      return true
    }
    return false
  }

  // ---------------------------------------------------------------- the clock
  // One decision, or on to the next moment at which something changes. false when all is done.
  function next() {
    const n = decisions.length,
      going = step()
    // One order at a time, as a person gives them.
    if (decisions.length > n) live.jump(T() + limits.order)
    return going
  }
  // Tractors that wait somewhere else go home when the way is free again.
  const tractorsAt = () => live.actors.filter((c) => c.kind === 'tractor').map((c) => (c.last().x | 0) + ',' + (c.last().z | 0)).join(' ')
  let retried = ''
  function tidy() {
    for (const c of live.actors) {
      if (c.kind !== 'tractor' || c.end() > T() || Math.hypot(c.last().x - c.spot.x, c.last().z - c.spot.z) < 0.5) continue
      const key = `home ${c.id} ${tractorsAt()} ${sign()}`
      if (vain.has(key)) continue
      vain.add(key)
      if (live.goHome(c)) return true
    }
    return false
  }
  // Nobody moves and no flight is near: the time to bring home whoever still stands about, with
  // a longer look and by making room. Once for every picture of the deck, and not for ever.
  function putAway() {
    if (rooms > 8 || world.toLand || world.enginesOn || world.launching || live.actors.some((a) => a.end() > T())) return false
    if (!askew().length && !jets.some((a) => a.broken && a.where === 'deck' && !a.lift)) return false
    const key = 'away ' + sign() + tractorsAt()
    if (vain.has(key)) return false
    vain.add(key)
    deep = 2
    const found = toLift() || tow()
    deep = false
    if (found) return true
    return makeRoom() && ((rooms += 1), true)
  }
  function step() {
    if (fault) return false
    refused.clear()
    const w = waves.find((q) => !q.called)
    if (w && T() >= w.launch - limits.man) return call(w)
    if (guard === 'deck' && helicopter()) return true
    if (engines()) return true
    const l = chooseLaunch()
    if (l) return sendOff(launch(l))
    if (land() || helicopter() || runLift() || toLift() || tow() || tidy()) return true
    if (putAway()) return true
    const times = [
        ...live.actors.map((a) => a.end()),
        ...CATS.flatMap((n) => [...cats[n].jobs, cats[n].down]),
        ...landings.map((q) => q.clear),
        ...waves.flatMap((q) => [q.launch - limits.man, q.launch - limits.engines, q.launch - limits.start]),
        ...(guard === 'deck' ? [firstLaunch - limits.rescue] : []),
        ...jets.flatMap((a) => [a.warm, a.where === 'air' ? due(a) - 330 : 0, a.where === 'air' ? Math.max(due(a), touched + limits.land) : 0]),
      ].filter((t) => t > T() + 1e-6 && t < Infinity),
      open = waves.some((q) => q.planned < q.want) || jets.some((a) => a.where === 'air') || world.toLand || askew().length || guard === 'up' || jets.some((a) => a.broken && a.where === 'deck')
    if (!open) {
      if (times.length) live.jump(Math.max(...times))
      return false
    }
    // Nothing moves, and a wave still has aircraft on deck: the calendar will not help it.
    const still = now()
    if (still && !live.actors.some((a) => a.end() > T()) && !still.jets.some((a) => a.where === 'deck' && a.warm > T())) {
      if (swap() || (rooms++ < 10 && makeRoom())) return true
      return short(still, still.planned), true
    }
    // While others move, the way may open by itself.
    if (times.length) return live.jump(Math.min(...times)), true
    if (swap()) return true
    // Before anybody makes room: a longer look for the two best tows.
    if (refused.has('tow') && !world.toLand) {
      deep = 2
      const found = tow()
      deep = false
      if (found) return true
    }
    if (makeRoom()) return true
    // The wave goes without those that cannot get out.
    const late = now()
    if (late) return short(late, late.planned), true
    bent = true
    held.clear()
    let done = tow()
    if (!done && !world.toLand) (deep = true), (done = tow())
    bent = deep = false
    if (done) return true
    // Ask everything once more: tractors may have moved since an answer was no.
    if (retried !== tractorsAt() + sign()) {
      retried = tractorsAt() + sign()
      vain.clear()
      known.clear()
      return true
    }
    fault = [...refused].map(([what, r]) => `${what}: ${r.why}`).join('; ') || 'nothing can be done'
    return false
  }

  // ---------------------------------------------------------------- for the map
  function values() {
    const deflectors = CATS.map((n) => [[-1e4, 0], ...launches.filter((l) => l.cat === n).flatMap((l) => [[l.up, 0], [l.up + 3, 50], [l.fire + limits.deflector - 4, 50], [l.fire + limits.deflector - 1, 0]])]),
      shuttles = CATS.map((n) => [
        [-1e4, 0],
        ...launches
          .filter((l) => l.cat === n)
          .flatMap((l) => {
            const rows = Array.from({ length: 17 }, (_, i) => [l.fire + i / 5, sample(l.run, 'shut', l.run.sum.t0 + i / 5)])
            return [[l.fire - 0.01, 0], ...rows, [l.fire + 8, rows.at(-1)[1]], [l.fire + 8 + limits.shuttle, 0]]
          }),
      ]),
      wires = [0, 1, 2].map((i) => [[-1e4, 0], ...landings.filter((l) => l.wire === i).flatMap((l) => Array.from({ length: 121 }, (_, k) => [l.t0 + l.run.sum.td + k / 3 - 0.3, pulled(l.run, i, l.run.sum.td + k / 3 - 0.3, 18)]))])
    // In small steps, like the aircraft that stands on it. Both start and stop softly together.
    const depths = lifts.map((l) => [[-1e4, 0], ...l.runs.flatMap(([t, d, down]) => Array.from({ length: 31 }, (_, i) => [t + (d * i) / 30, 11 * (down ? ease(i / 30) : 1 - ease(i / 30))]))])
    return { deflectors, shuttles, wires, lifts: depths, foul: landings.map((l) => [l.td - 15, l.clear]) }
  }
  return {
    live,
    world,
    next,
    values,
    decisions,
    waves,
    launches,
    landings,
    tows,
    rides,
    spots,
    onSpot,
    get fault() {
      return fault
    },
    // Up to here nothing changes any more: what is decided is never taken back, and a new
    // decision begins now at the earliest.
    get sure() {
      return T()
    },
    firstLaunch,
    report: () => ({ fault, short: decisions.filter((d) => /instead of \d/.test(d.what)).map((d) => `${d.jet}: ${d.what}`), launched: launches.length, waited: Math.round(Math.max(0, ...landings.map((l) => l.late))), landed: landings.length, towed: tows.length, lifted: rides.length, rescue: guard, moved: [...moved.keys()], end: Math.max(...live.actors.filter((a) => a.parts.length).map((a) => a.end())), askew: askew().map((a) => a.id) }),
  }
}
