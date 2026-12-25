// The handler: decides who goes when, by the rules of rulebook.js. At every event on deck
// it looks at everything that could be done now, drops what a rule forbids, and does what
// costs least time. Nothing is planned from the start to the end, so another layout, number
// of aircraft or rule gives another day without a change here.
//
//   const h = createHandler(map, { waves: [8, 8], preset: 'day' })
//   while (h.next()) {}      // one decision or one event at a time
//   h.report()
//
// live.js moves things and keeps them apart. Numbers only, no renderer.
import { createPlans, sample, pulled } from '../experience/flightplan.js'
import { pace, read } from '../experience/path.js'
import { outline, box, TUG } from '../experience/shapes.js'
import { createLive, running } from './live.js'
import { inbound, rollout } from './pattern.js'
import { createRulebook, places } from './rulebook.js'
import { meet } from './way.js'

const D = Math.PI / 180,
  ease = (t) => ((t = Math.min(1, Math.max(0, t))), t * t * (3 - 2 * t))
const LEAD = 13 // metres straight ahead onto the shuttle

// waves: how many aircraft fly in each. aircraft: the same for one wave.
export function createHandler(map, { aircraft = 8, waves: wanted = [aircraft], preset = 'day', off = [], limits: own = {} } = {}) {
  const book = createRulebook({ off, limits: own, preset }),
    { limits } = book,
    live = createLive(map, { limits, blast: book.has('clear_of_exhaust') ? limits.blast : 0 }),
    { ways, tug } = live,
    flights = createPlans({ catapults: map.catapults, recovery: map.recovery, gear: map.gear }),
    line = map.recovery,
    strip = [box(line.p.x, line.p.z, line.a, -55, 125, 10)],
    jets = live.actors.filter((a) => a.kind === 'F18F_folded'),
    // Every parking spot of the layout. Any aircraft may stand on any of them.
    spots = jets.map((a) => ({ id: a.id, x: a.first.x, z: a.first.z, heading: a.first.heading, spot: a.id })),
    waitPlaces = [...spots.map((s) => ({ ...s, zone: 'spot' })), ...places()],
    CATS = [1, 2, 3, 4],
    area = live.closing('landing area', strip),
    decisions = [],
    launches = [],
    landings = [],
    refused = new Map() // the reasons of the last look, for the report
  // where: deck or air. wave: the one it is meant for. ready: from when it may fly again.
  for (const a of jets) Object.assign(a, { where: 'deck', wave: null, ready: 0, warm: Infinity })
  // ---------------------------------------------------------------- catapults
  const cats = Object.fromEntries(
    CATS.map((n) => {
      const c = map.catapults[n],
        at = (u) => ({ x: c.p.x + Math.cos(c.a) * u, z: c.p.z - Math.sin(c.a) * u, heading: c.a }),
        sweep = []
      for (let u = 0; u < c.end + 3; u += 1.5) sweep.push(...outline('F18F_spread', 'high', at(u).x, at(u).z, c.a, 0.2))
      return [n, { n, c, stop: at(0), at, sweep, plate: [map.fixed.deflectors[n - 1]], track: live.closing('track ' + n, [box(c.p.x, c.p.z, c.a, -7, c.end + 8, 6.6)]), deflector: live.closing('deflector ' + n, [map.fixed.deflectors[n - 1]]), jobs: [], free: -Infinity, down: -Infinity }]
    }),
  )
  let fired = -Infinity,
    lastCatapult = 0,
    touched = -Infinity,
    cleared = -Infinity,
    fault = ''
  const T = () => live.clock,
    firstLaunch = Math.max(limits.man, limits.engines, limits.start),
    // launch: the planned second. planned: launches that are decided. first: the real one.
    waves = wanted.map((want, i) => ({ n: i + 1, want, launch: firstLaunch + i * limits.mission, jets: [], planned: 0, first: null, called: false, swaps: 0 })),
    // The wave whose launch goes on or comes next, from the first taxi on.
    now = () => waves.find((w) => w.planned < w.want && T() >= w.launch - limits.start),
    fires = (w) => launches.filter((l) => l.wave === w.n)

  // ---------------------------------------------------------------- what the rules see
  const standing = (boxes, without = []) => live.actors.filter((a) => a.kind !== 'closing' && !without.includes(a) && meet(a.shape(a.last(), false), boxes)),
    fits = (p) => {
      const b = live.deck.tow.berth(p, tug, 0),
        c = Math.cos(b.heading),
        s = Math.sin(b.heading)
      return [tug.back - 0.5, 5].every((u) => [-1.5, 1.5].every((v) => live.deck.supported(b.x + c * u - s * v, b.z - s * u - c * v))) && !standing([box(b.x, b.z, b.heading, tug.back - 0.3, 5, 1.4)], jets.filter((a) => a.last().x === p.x && a.last().z === p.z)).some((a) => a.kind !== 'tractor')
    },
    onSpot = (a) => spots.find((s) => Math.hypot(a.last().x - s.x, a.last().z - s.z) < 0.4),
    taken = (s) => jets.some((a) => a.where !== 'air' && Math.hypot(a.last().x - s.x, a.last().z - s.z) < 0.4)
  // How deep each spot lies in its row: 0 can be left when the whole deck is full, 1 only
  // when those are gone, and so on. Worked out from the layout, once.
  const depth = new Map(),
    known = new Map()
  {
    let left = [...jets]
    const gone = []
    for (let n = 0; left.length; n++) {
      const out = left.filter((a) => n > 8 || ways.leaves(a.first, live.later([...gone, a])))
      for (const a of out.length ? out : left) depth.set(a.id, n)
      gone.push(...(out.length ? out : left))
      left = left.filter((a) => !gone.includes(a))
    }
  }
  const near = (s, p) => Math.hypot(s.x - p.x, s.z - p.z),
    // An empty spot in the same row that has to be filled before this one.
    away = new Set(), // aircraft that a wave being put together will take away
    deeper = (spot) => spots.find((s) => !taken(s) && near(s, spot) < 45 && depth.get(s.id) > depth.get(spot.spot))?.id || '',
    leavesHole = (jet) => ((o) => !!o && jets.some((b) => b !== jet && !away.has(b) && b.where !== 'air' && ((q) => q && near(q, o) < 32 && depth.get(q.id) < depth.get(o.id))(onSpot(b))))(onSpot(jet))
  // Whom would an aircraft on this spot shut in? jet: the one that goes there.
  function shutsIn(spot, jet) {
    const key = 'in ' + sign() + '|' + spot.x.toFixed(1) + spot.z.toFixed(1) + (jet?.id || '')
    if (!known.has(key)) {
      const one = { id: 'one more', high: jets[0].shape({ ...spot, fold: 1 }, false), low: jets[0].shape({ ...spot, fold: 1 }, true) }
      known.set(
        key,
        askew().find((b) => {
          if (b === jet || Math.hypot(b.last().x - spot.x, b.last().z - spot.z) > 45) return false
          const others = live.later([b, ...(jet ? [jet] : [])])
          return ways.leaves(b.last(), others) && !ways.leaves(b.last(), [...others, one])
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
    toCatapult: (jet) => Math.min(...CATS.map((n) => Math.hypot(cats[n].stop.x - jet.last().x, cats[n].stop.z - jet.last().z))),
    get lastCatapult() {
      return lastCatapult
    },
    onTrack: (n) => standing(cats[n].sweep).map((a) => a.id),
    coversTrack: (jet) => CATS.some((n) => meet(jet.shape(jet.last(), false), cats[n].sweep)),
    queue: (n) => cats[n].jobs.filter((t) => t > T()).length,
    onStrip: () => standing(strip).map((a) => a.id),
    inStrip: (p) => meet(jets[0].shape({ ...p, fold: 1 }, false), strip),
    // Metres from the middle of the landing area.
    fromStrip: (jet) => Math.abs((jet.last().x - line.p.x) * Math.sin(line.a) + (jet.last().z - line.p.z) * Math.cos(line.a)),
    launchNumber: (jet) => launches.findLastIndex((l) => l.jet === jet.id),
    tractorFits: fits,
    towing: () => tows.filter((w) => w.t1 > T()).length,
    deeper,
    leavesHole,
    shutsIn,
    // Could it be pulled out of there again, as things stand?
    leaves: (p, jet) => ways.leaves(p, live.later([jet])) > 0,
  }
  const tows = [],
    // When an aircraft in the air is expected back.
    due = (a) => ((w) => (w.first ?? w.launch) + limits.mission)(waves[a.wave - 1])
  // Everything that was added since can be taken back, when only a part of a job works out.
  const mark = () => {
    const list = live.actors.map((a) => [a, a.parts.length])
    return () => list.forEach(([a, n]) => (a.parts.length = n))
  }
  const tell = (t, jet, what, why = '') => decisions.push({ t, jet, what, why })
  // When nothing goes any more, rules that may bend are left out, one decision at a time.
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
  function holdAt(path, cat) {
    let last = 0
    for (let s = 0; s < path.length; s += 0.5) {
      if (meet(outline('F18F_folded', 'high', ...((p) => [p.x, p.z, p.heading])(read(path, s)), limits.behind), cat.plate)) break
      last = s
    }
    return last > 6 && last < path.length - 8 ? last : null
  }
  // Who flies in this wave? One after the other, so that each has a way out once the ones
  // before it are gone. The rules for launches say who is liked.
  function call(w) {
    w.called = true
    const fit = jets.filter((a) => a.where === 'deck' && !a.wave && a.ready <= w.launch - limits.start)
    away.clear()
    // Bow and waist take turns here too, or a wave of the bow alone has to queue.
    const kept = lastCatapult,
      closest = (a) => CATS.reduce((m, n) => (Math.hypot(cats[n].stop.x - a.last().x, cats[n].stop.z - a.last().z) < Math.hypot(cats[m].stop.x - a.last().x, cats[m].stop.z - a.last().z) ? n : m))
    while (w.jets.length < w.want) {
      const list = fit.filter((a) => !away.has(a)).map((a) => ({ a, c: book.cost('launch', { jet: a, cat: closest(a) }, world) + world.toCatapult(a) / limits.taxi }))
      list.sort((p, q) => p.c - q.c)
      const pick = list.find(({ a }) => ways.open(a.last(), live.later([...away, a])))
      if (!pick) break
      away.add(pick.a)
      w.jets.push(pick.a)
      pick.a.wave = w.n
      lastCatapult = closest(pick.a)
    }
    lastCatapult = kept
    away.clear()
    if (w.jets.length < w.want) short(w, w.jets.length)
    tell(T(), `Wave ${w.n}`, `Crews go to ${w.jets.length} aircraft`, w.jets.map((a) => a.id).join(', '))
    return true
  }
  const short = (w, n) => {
    tell(T(), `Wave ${w.n}`, `Flies with ${n} instead of ${w.want}`, 'no other aircraft can get out')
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
      spare = stuck && jets.filter((a) => a.where === 'deck' && !a.wave && a.ready <= T() && a.end() <= T()).sort((a, b) => world.toCatapult(a) - world.toCatapult(b)).find((a) => ways.open(a.last(), live.later([a])))
    if (!spare) return false
    w.swaps++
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
    const open = CATS.filter((n) => {
      const r = book.refuse('catapult', { cat: n }, world)
      if (r) no('catapult ' + n, r)
      return !r
    })
    if (!open.length) return null
    const ready = (n) => Math.max(T(), cats[n].down),
      list = jets
        .filter((a) => a.where === 'deck' && a.wave === wave.n && a.warm <= T() && a.end() <= T())
        .flatMap((jet) => {
          const at = open.map((n) => {
            const s = cats[n].stop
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
      const goals = at.map(({ n, cost }) => ({ ...cats[n].stop, n, cost: limits.taxi * (cost + 90) - Math.hypot(cats[n].stop.x - jet.last().x, cats[n].stop.z - jet.last().z) }))
      for (const g of goals) g.cost = Math.max(0, g.cost)
      const way = ways.find('taxi', jet.last(), goals, live.later([jet]), { quick: true, limit: 25000, tail: LEAD })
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
      hold = onto > t0 ? holdAt(path, cat) : null,
      go = (p) => live.movements('taxi', { legs: [{ dir: 1, path: p }] }, jet)
    let there
    if (hold) {
      if (live.commit(go(piece(path, 0, hold)), t0, 600) == null) return back(), null
      there = live.commit(go(piece(path, hold, path.length)), Math.max(jet.end(), onto), 900)
    } else there = live.commit(go(path), Math.max(t0, onto), 900)
    if (there == null) return back(), null
    const began = jet.parts.find((p) => p.t1 > t0 && p.end.state === 'taxi')?.t0 ?? t0
    flights.settings.catapult = cat.n
    const run = flights.solve('launch'),
      lead = run.sum.t0,
      stand = { ...cat.stop, y: 0, fold: 0, hot: true },
      on = (c) => ({ me: c, at: () => ({ ...c.first, on: true }), pass: [jet.id, cat.deflector.id, cat.track.id] }),
      wings = { me: jet, at: () => stand, pass: [cat.track.id, cat.deflector.id] },
      open = live.gap([wings], there, limits.spread, 900)
    if (open == null) return back(), null
    if (open > there) jet.add(there, open - there, () => ({ ...stand, fold: 1, state: 'hold' }))
    const soonest = Math.max(open + limits.spread + limits.checks + lead, fired + limits.apart, cat.free, wave.launch),
      // The deflector is up and the track closed from half a minute before.
      from = live.gap([on(cat.track), on(cat.deflector)], soonest - 20, 20 + limits.deflector, 900)
    if (from == null) return back(), null
    const fire = from + 20,
      seconds = run.x.length / 60
    jet.add(open, limits.spread, (t) => ({ ...stand, fold: 1 - ease(t / limits.spread), state: 'spreading' }))
    jet.add(jet.end(), fire - 6 - jet.end(), () => ({ ...stand, state: 'catapult' }))
    jet.add(fire - 6, 6, () => ({ ...stand, state: 'power' }))
    jet.add(fire, seconds - lead, (t) => ({ ...cat.at(sample(run, 'x', t + lead)), y: sample(run, 'z', t + lead), fold: 0, state: 'launch' }))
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
    cat.free = fire + limits.recharge
    cat.down = fire + limits.deflector
    cat.jobs.push(fire)
    launches.push({ jet: jet.id, wave: wave.n, cat: cat.n, up: Math.max(there + 2, from), fire, run })
    tell(began, jet.id, `Taxis to catapult ${cat.n}`, hold ? 'and waits behind the deflector' : '')
    tell(fire, jet.id, `Launch, catapult ${cat.n}`)
    return true
  }

  // ---------------------------------------------------------------- landing
  function park(jet, things) {
    const list = waitPlaces
      .filter((p) => !(p.spot && taken(p)))
      .map((p) => ({ ...p, cost: book.cost('park', { jet, place: p }, world) }))
      .filter((p) => ways.free('taxi', p, things) && !book.refuse('park', { jet, place: p }, world))
    if (!list.length) return null
    const low = Math.min(...list.map((p) => p.cost)),
      count = {}
    for (const p of list) p.cost -= low
    // Some of every zone, or a full bow hides the free places behind it.
    return list.sort((a, b) => a.cost - b.cost).filter((p) => (count[p.zone] = (count[p.zone] || 0) + 1) <= 16)
  }
  // A place and the way to it. The rules that take long are asked for the found one only.
  function berthing(jet, from) {
    const things = live.later([jet])
    let goals = park(jet, things) || []
    // The best places first, a few at a time, or the search spends itself on closed ones.
    for (let n = 0; goals.length && n < 40; n++) {
      const some = goals.slice(0, 6),
        way = ways.find('taxi', from, some, things, { spread: 17, quick: true, limit: 6000 })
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
    const way_ = inbound(flights, pass + 1),
      { run } = way_,
      S = run.sum,
      stop = S.stop + 4.6,
      from = rollout(run, line, stop),
      found = vain.has('land ' + sign()) ? null : berthing(jet, from)
    if (!found) {
      vain.add('land ' + sign())
      return no('landing', { rule: 'park', why: 'no parking place can be reached from the wires', by: [] })
    }
    const { way, goal } = found
    const path = way.legs.at(-1).path,
      table = pace(path, { top: limits.clear, accel: 0.8, brake: 0.6, side: 0.9 }),
      out = (t) => ({ ...(({ x, z, heading }) => ({ x, z, heading }))(read(path, table.at(t))), y: 0, fold: ease((t - 1) / 7), state: 'taxi_in' })
    let foul = 0
    for (let t = 0; t <= table.seconds; t += 0.25) if (meet(jet.shape(out(t), false), strip)) foul = t
    const closed = { me: area, at: () => ({ ...area.first, on: true }), pass: [jet.id] },
      ready = S.td + limits.ready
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
    jet.wave = null
    tell(end, jet.id, goal.zone === 'spot' ? `Parks on spot ${goal.spot}` : 'Parks ' + goal.text)
    jet.where = 'deck'
    touched = td
    cleared = Math.max(t0 + stop + foul, td + limits.reset)
    landings.push({ jet: jet.id, t0, td, run, wire: S.wire, clear: t0 + stop + foul })
    return true
  }

  // ---------------------------------------------------------------- tow
  const askew = () => jets.filter((a) => a.where !== 'air' && !onSpot(a) && !running(a.last()))
  function tow() {
    if (world.launching) return null
    const left = askew().filter((a) => a.end() <= T()),
      free = spots.filter((s) => !taken(s))
    if (!left.length) return null
    const pairs = []
    for (const spot of free) {
      const r = book.refuse('tow', { spot }, world, false, bent)
      if (r) no('spot ' + spot.id, r)
      else for (const jet of left) pairs.push({ jet, spot, cost: Math.hypot(jet.last().x - spot.x, jet.last().z - spot.z) + book.cost('tow', { jet, spot }, world) })
    }
    pairs.sort((p, q) => p.cost - q.cost)
    const key = (p) => `${p.jet.id} ${p.spot.id} ${sign()}`
    // A spot that nobody could leave cannot be entered either, and the same for a place where
    // an aircraft stands: that is quick to find out, and saves most of the long searches.
    const gate = (name, spot, jet) => {
        const k = `gate ${name} ${jet.id} ${sign()}`
        if (!known.has(k)) known.set(k, ways.leaves(spot, live.later([jet]), name === 'stand' ? 28 : 14))
        return known.get(k)
      }
    for (const p of pairs) {
      const goal = held.get(p.spot.id)
      if (goal && !taken(goal)) continue
      if ((!deep && vain.has(key(p))) || !gate('spot ' + p.spot.id, p.spot, p.jet) || (!gate('stand', p.jet.last(), p.jet) && Math.hypot(p.jet.last().x - p.spot.x, p.jet.last().z - p.spot.z) > 40)) continue
      const shut = book.refuse('tow', p, world, true, bent)
      if (shut) {
        no('spot ' + p.spot.id, shut)
        continue
      }
      const at = T(),
        r = live.byTractor(p.jet, { x: p.spot.x, z: p.spot.z, heading: p.spot.heading }, 400, deep)
      if (!r) {
        vain.add(key(p))
        continue
      }
      const done = p.jet.end()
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
    sign = () => jets.map((a) => (a.where === 'air' ? '-' : ((p) => (p.x | 0) + ',' + (p.z | 0))(a.last()))).join(' ')

  // ---------------------------------------------------------------- make room
  // Nothing else is possible and nothing moves any more. Somebody has to go aside.
  const moved = new Map(),
    held = new Map(), // a spot that was emptied to reach another one stays empty until that is filled
    runway = []
  for (let u = 20; u <= 118; u += 14) for (const h of [0, 90, 180, 270]) runway.push({ zone: 'landing area', x: line.p.x + Math.cos(line.a) * u, z: line.p.z - Math.sin(line.a) * u, heading: line.a + h * D })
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
          to = cats[2].stop
        for (const b of live.blockers(id, to)) add(b)
      }
    }
    const empty = spots.filter((s) => !taken(s)),
      close = (p) => empty.reduce((n, s) => Math.min(n, Math.hypot(s.x - p.x, s.z - p.z)), Infinity)
    if (refused.has('tow')) {
      // Whose leaving opens an empty spot? And those that wait close to one.
      for (const s of empty) {
        if (ways.leaves(s, live.later([]))) continue
        const beside = jets.filter((b) => b.where !== 'air' && Math.hypot(b.last().x - s.x, b.last().z - s.z) < 32).sort((b, c) => Math.hypot(b.last().x - s.x, b.last().z - s.z) - Math.hypot(c.last().x - s.x, c.last().z - s.z)),
          key = beside.filter((b) => ways.leaves(s, live.later([b])))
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
      if (!jets.includes(a) || (moved.get(id) || 0) > 3 || a.end() > T() || a.where === 'air') continue
      const at = T(),
        left = onSpot(a),
        things = live.later([a]),
        // The landing area is a good place for it once nobody has to land.
        open = world.toLand || world.enginesOn ? waitPlaces : [...waitPlaces, ...runway],
        goals = open
          .filter((p) => !p.spot && Math.hypot(p.x - a.last().x, p.z - a.last().z) > 12 && (open !== waitPlaces || !world.inStrip(p)) && ways.free('taxi', p, things) && fits(p))
          .map((p) => ({ ...p, cost: Math.hypot(p.x - a.last().x, p.z - a.last().z) + 3 * Math.max(0, 45 - close(p)) }))
      if (!goals.length) {
        heldIn(a)
        continue
      }
      goals.sort((p, q) => p.cost - q.cost)
      for (let i = 0; i < goals.length && i < 12; ) ways.leaves(goals[i], things) ? i++ : goals.splice(i, 1)
      // One that waits for a tow goes where the tow will work, if there is such a place.
      if (refused.has('tow') && !onSpot(a)) {
        const good = [],
          tried = [],
          // The empty spots that can be entered at all, the innermost first.
          open_ = empty.filter((q) => !deeper({ ...q, spot: q.id }) && ways.leaves(q, things)).slice(0, 2)
        let looks = 0
        for (const p of goals) {
          if (good.length > 1 || tried.length > 13) break
          if (tried.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 9)) continue
          tried.push(p)
          if (looks > 8 || !ways.leaves(p, things)) continue
          if (open_.some((q) => ++looks < 10 && ways.find('tow', p, q, things, { quick: true }))) good.push(p)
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
  function tidy() {
    for (const c of live.actors) {
      if (c.kind !== 'tractor' || c.end() > T() || Math.hypot(c.last().x - c.spot.x, c.last().z - c.spot.z) < 0.5) continue
      const key = `home ${c.id} ${c.last().x | 0} ${sign()}`
      if (vain.has(key)) continue
      vain.add(key)
      if (live.goHome(c)) return true
    }
    return false
  }
  function step() {
    if (fault) return false
    refused.clear()
    const w = waves.find((q) => !q.called)
    if (w && T() >= w.launch - limits.man) return call(w)
    if (engines()) return true
    const l = chooseLaunch()
    if (l) return sendOff(launch(l))
    if (land() || tow() || tidy()) return true
    const times = [
        ...live.actors.map((a) => a.end()),
        ...CATS.flatMap((n) => [...cats[n].jobs, cats[n].down]),
        ...landings.map((q) => q.clear),
        ...waves.flatMap((q) => [q.launch - limits.man, q.launch - limits.engines, q.launch - limits.start]),
        ...jets.flatMap((a) => [a.warm, a.where === 'air' ? due(a) - 330 : 0]),
      ].filter((t) => t > T() + 1e-6 && t < Infinity),
      open = waves.some((q) => q.planned < q.want) || jets.some((a) => a.where === 'air') || world.toLand || askew().length
    if (!open) {
      if (times.length) live.jump(Math.max(...times))
      return false
    }
    // While others move, the way may open by itself.
    if (times.length) return live.jump(Math.min(...times)), true
    if (swap() || makeRoom()) return true
    // The wave goes without those that cannot get out.
    const late = now()
    if (late) return short(late, late.planned), true
    bent = true
    held.clear()
    let done = tow()
    if (!done && !world.toLand) (deep = true), (done = tow())
    bent = deep = false
    if (done) return true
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
    return { deflectors, shuttles, wires, foul: landings.map((l) => [l.td - 15, l.clear]) }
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
    report: () => ({ fault, launched: launches.length, landed: landings.length, towed: tows.length, moved: [...moved.keys()], end: Math.max(...live.actors.filter((a) => a.parts.length).map((a) => a.end())), askew: askew().map((a) => a.id) }),
  }
}
