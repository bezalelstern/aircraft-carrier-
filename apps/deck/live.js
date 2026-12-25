// A deck that takes orders while it runs. "This aircraft, over there" is answered at once:
// a way from where everything stands now, a start that lets others pass, and a tractor if
// the aircraft cannot do it on its own. Nothing is prepared. Numbers only, no renderer.
import { pace, read } from '../experience/path.js'
import { outline, box, TUG } from '../experience/shapes.js'
import { createDeck } from './host.js'
import { createWays, fine, meet, BODIES } from './way.js'
import { TIMES } from './rulebook.js'

const speeds = (TIMES) => ({
  taxi: { top: TIMES.taxi, accel: 0.5, side: 0.5 },
  pull: { top: TIMES.tow, accel: 0.35, side: 0.35 },
  push: { top: TIMES.push, accel: 0.25, side: 0.3 },
  drive: { top: 3, accel: 0.8, side: 0.9 },
  back: { top: 1.2, accel: 0.6, side: 0.6 },
})
// Do the engines run in this state?
const HOT = new Set(['starting', 'ready', 'taxi', 'spreading', 'catapult', 'power', 'taxi_in', 'stopping', 'landing'])
export const running = (p) => p.hot ?? HOT.has(p.state)
// limits: the numbers of the rulebook. blast: metres behind a running engine that a tractor
// keeps clear of.
export function createLive(map, { limits = TIMES, blast = 0 } = {}) {
  const SPEED = speeds(limits)
  const deck = createDeck(map),
    tug = deck.tractors.list[0],
    ways = createWays({ supported: deck.supported, axle: map.axle.x, tug }),
    island = { id: 'island', high: [map.fixed.island], low: [map.fixed.island] },
    actors = []
  let clock = 0
  function actor(id, kind, start, shape, more = {}) {
    const a = {
      id,
      kind,
      first: { x: start.x, z: start.z, heading: start.heading, state: 'parked' },
      parts: [], // {t0, t1, at(seconds since t0), end}
      shape,
      ...more,
      end: () => a.parts.at(-1)?.t1 ?? -Infinity,
      last: () => a.parts.at(-1)?.end ?? a.first,
      at(t) {
        let p = a.first
        for (const q of a.parts) {
          if (t < q.t0) break
          p = t < q.t1 ? q.at(t - q.t0) : q.end
        }
        return p
      },
      add(t0, seconds, at, jet = '') {
        a.parts.push({ t0, t1: t0 + seconds, at, end: at(seconds), jet })
        return t0 + seconds
      },
    }
    actors.push(a)
    return a
  }
  // The outline of an aircraft at p. Folded an F/A-18F has its true shape, everything else the
  // rectangles of the viewer. In the air and below deck there is nothing. low: what a tractor
  // can hit.
  function body(type, kind, p, low, grow) {
    if (p.gone || p.y > 6 || p.y < -1) return []
    const open = p.fold < 0.95
    if (type === 'F18F' && !open && !low) return fine(p, grow)
    // Nobody goes under a turning rotor.
    const part = low && !(type === 'MH60' && open) ? 'low' : 'high'
    return outline(type === 'MH60' ? kind.replace('folded', open ? 'spread' : 'folded') : `${type}_${open ? 'spread' : 'folded'}`, part, p.x, p.z, p.heading, grow)
  }
  // A tractor keeps clear of the exhaust, and three metres from propellers.
  function shapeOf(type, kind, p, low, grow = 0) {
    const list = body(type, kind, p, low, grow)
    if (!low || !blast || !list.length || !running(p)) return list
    if (type === 'F18F') list.push(box(p.x, p.z, p.heading, -7 - blast, -7, 2.2))
    if (type === 'E2D') list.push(box(p.x, p.z, p.heading, 0, 8, 8.2))
    return list
  }
  const typeOf = (kind) => (kind.startsWith('MH60') ? 'MH60' : kind.split('_')[0])
  // An aircraft with a number, on its spot, or one that comes up from the hangar later.
  function aircraft(id, kind, at) {
    const type = typeOf(kind),
      a = actor(id, kind, at, (p, low, grow = 0) => shapeOf(type, kind, p, low, grow), { type, spot: { x: at.x, z: at.z, heading: at.heading }, body: (p, low) => body(type, kind, p, low, 0) })
    if (at.gone) a.first.gone = true
    return a
  }
  for (const r of map.aircraft) aircraft(r.label.split(' ').pop(), r.kind, r)
  for (const t of deck.tractors.list) actor(t.id, 'tractor', t, (p, low, grow = 0) => [box(p.x, p.z, p.heading, t.back, TUG.front, TUG.half, grow)], { spot: { x: t.x, z: t.z, heading: t.heading } })
  // Something that is there only at times: a raised deflector, a track during a launch, the
  // landing area during a landing. {on: true} in a movement closes it for the others.
  function closing(id, boxes) {
    const x = boxes.reduce((n, b) => n + b.x, 0) / boxes.length,
      z = boxes.reduce((n, b) => n + b.z, 0) / boxes.length
    return actor(id, 'closing', { x, z, heading: 0 }, (p) => (p.on ? p.boxes || boxes : []), { far: Math.max(...boxes.map((b) => Math.hypot(b.x - x, b.z - z) + Math.hypot(b.a, b.b))) })
  }
  // Does every wheel stand on deck? For a check from the outside.
  const wheels = (a, p) => {
    const c = Math.cos(p.heading),
      s = Math.sin(p.heading),
      { axle, wheels: w } = BODIES[a.type] || BODIES.F18F
    return [
      [axle, 0],
      [0, w],
      [0, -w],
    ].every(([u, v]) => deck.supported(p.x + c * u - s * v, p.z - s * u - c * v))
  }
  const who = (id) => actors.find((a) => a.id === id)

  // The deck when everything ordered so far is done.
  const later = (without) => [island, ...actors.filter((a) => a.kind !== 'closing' && !without.includes(a)).map((a) => ({ id: a.id, high: a.shape(a.last(), false), low: a.shape(a.last(), true) }))]
  // Who meets these movements? movers: [{me, at(t), pass}], from t0 on. pass: what this one
  // may enter, such as the landing area by the one that lands.
  function met(movers, t0, seconds) {
    if (!Number.isFinite(t0 + seconds)) throw Error('A movement without an end')
    const mine = movers.map((m) => m.me),
      others = actors.filter((a) => !mine.includes(a) && a.end() > t0),
      until = Math.max(t0 + seconds, ...others.map((a) => a.end()))
    if (!others.length) return null
    let shapes = null
    for (let t = t0; t <= until + 0.5; t += 0.5) {
      const s = Math.min(t - t0, seconds)
      if (!shapes || s < seconds)
        shapes = movers.map((m) => {
          const p = m.at(s)
          return { p, me: m.me, pass: m.pass, far: m.me.far || 16, tug: m.me.kind === 'tractor', boxes: m.me.shape(p, false, 0.1) }
        })
      for (const a of others) {
        const q = a.at(t)
        for (const m of shapes) {
          if (m.pass?.includes(a.id) || (m.p.x - q.x) ** 2 + (m.p.z - q.z) ** 2 > (m.far + (a.far || 16)) ** 2) continue
          const low = m.tug || a.kind === 'tractor',
            own = low && !m.tug && !m.p.on ? m.me.shape(m.p, true, 0.1) : m.boxes
          if (meet(own, a.shape(q, low, 0.1))) return a
        }
      }
    }
    return null
  }
  // The first moment from t0 on at which nobody comes in the way.
  function gap(movers, t0, seconds, most = 90) {
    for (let w = 0; w <= most; w += w < 10 ? 1 : 3) if (!met(movers, t0 + w, seconds)) return t0 + w
    return null
  }
  // What the way finder says, as movements in time. legs one after the other.
  function movements(mode, way, me, crew) {
    return way.legs.map(({ dir, path }) => {
      const table = pace(path, SPEED[mode === 'taxi' ? 'taxi' : mode === 'tow' ? (dir > 0 ? 'pull' : 'push') : dir > 0 ? 'drive' : 'back']),
        at = (t) => read(path, dir > 0 ? table.at(t) : path.length - table.at(t)),
        state = mode === 'taxi' ? 'taxi' : mode === 'tow' ? (dir > 0 ? 'towed' : 'pushed') : 'drive',
        list = [{ me: mode === 'drive' ? crew : me, at: (t) => (({ x, z, heading }) => ({ x, z, heading, state }))(at(t)) }]
      if (mode === 'tow') list.push({ me: crew, jet: me.id, at: (t) => ((p) => ({ x: p.tx, z: p.tz, heading: p.th, state: 'tow' }))(at(t)) })
      return { list, seconds: table.seconds }
    })
  }
  // Put legs into the plan, each as soon as the way is free. Returns the end or null, and
  // then nothing is changed.
  function commit(legs, t0, most) {
    const undo = legs.flatMap((l) => l.list.map((m) => [m.me, m.me.parts.length]))
    let t = t0
    for (const l of legs) {
      const start = gap(l.list, t, l.seconds, most)
      if (start == null) {
        for (const [a, n] of undo) a.parts.length = Math.min(a.parts.length, n)
        return null
      }
      for (const m of l.list) {
        const s = m.me.last()
        if (start > Math.max(m.me.end(), t0)) m.me.add(Math.max(m.me.end(), t0), start - Math.max(m.me.end(), t0), () => ({ ...s, state: 'hold', hot: running(s) }))
        m.me.add(start, l.seconds, m.at, m.jet)
      }
      t = start + l.seconds
    }
    return t
  }
  // Those who move now as something that stands in their whole way, for a way around them.
  const swept = (without) =>
    actors
      .filter((a) => !without.includes(a) && a.end() > clock)
      .flatMap((a) => {
        const list = []
        for (let t = clock; t < a.end(); t += 6) list.push({ id: a.id, high: a.shape(a.at(t), false), low: a.shape(a.at(t), true) })
        return list
      })

  function byItself(me, to, quick) {
    for (const things of [later([me]), null]) {
      const all = things || [...later([me]), ...swept([me])],
        way = ways.find('taxi', me.last(), to, all, { ...quick, type: me.type })
      if (!way) return null
      const end = commit(movements('taxi', way, me), Math.max(clock, me.end()))
      if (end != null) return { how: 'taxi', way, end }
    }
    return null
  }
  // Where a tractor goes when it is done: home, or if that is blocked to another free pocket.
  // It never stays in front of the aircraft.
  const PADS = [[92, 16], [97, 16], [102, 16], [122, 20], [127, 20], [196, 4], [190, 4], [184, 14], [176, 16], [100, -6], [206, -4]].map(([x, z]) => ({ x, z, heading: 0 }))
  const pockets = (crew) => [{ ...crew.spot, cost: 0 }, ...actors.filter((a) => a.kind === 'tractor' && a !== crew).map((a, i) => ({ ...a.spot, cost: 60 + i })), ...PADS.map((p, i) => ({ ...p, cost: 90 + i }))]
  // A tractor that stands somewhere else drives home once it can.
  function goHome(crew) {
    const way = ways.find('drive', crew.last(), crew.spot, later([crew]), { quick: true })
    return !!way && commit(movements('drive', way, crew, crew), Math.max(clock, crew.end())) != null
  }
  // deep: search long, for the last ones that find no way otherwise.
  function byTractor(me, to, most, deep = false) {
    const from = me.last(),
      b = ways.berth(from, me.type),
      crews = actors.filter((a) => a.kind === 'tractor').sort((p, q) => Math.max(clock, p.end()) - Math.max(clock, q.end()) || Math.hypot(p.last().x - b.x, p.last().z - b.z) - Math.hypot(q.last().x - b.x, q.last().z - b.z))
    // Is there a way at all? That does not depend on the tractor.
    const first = ways.find('tow', from, to, later([me, crews[0]]), { quick: !deep, patient: deep, type: me.type })
    if (!first) return null
    for (const crew of crews.slice(0, 3)) {
      const marks = [me, crew].map((a) => [a, a.parts.length]),
        back = () => {
          for (const [a, n] of marks) a.parts.length = n
        },
        come = ways.find('drive', crew.last(), { x: b.x, z: b.z, heading: b.heading }, later([crew]), { quick: !deep, patient: deep }),
        rest = later([me, crew]),
        way = come && (crew === crews[0] || ways.still('tow', first, rest, me.type) ? first : ways.find('tow', from, to, rest, { quick: true, type: me.type }))
      if (!way) continue
      let t = commit(movements('drive', come, me, crew), Math.max(clock, me.end(), crew.end()), most)
      if (t == null) {
        back()
        continue
      }
      const still = me.last()
      me.add(t, limits.hook, () => ({ ...still, state: 'hooking' }))
      t = commit(movements('tow', way, me, crew), t + limits.hook, most)
      if (t == null) {
        back()
        continue
      }
      const there = me.last()
      t = me.add(t, limits.unhook, () => ({ ...there, state: 'unhooking' }))
      const ms = come.ms + way.ms,
        home = ways.find('drive', crew.last(), pockets(crew), later([crew]), { quick: true })
      if (home) commit(movements('drive', home, me, crew), t, most)
      return { how: 'tow', way, come, end: t, tractor: crew.id, ms }
    }
    return null
  }
  // Send one there. to: {x, z} and, if it matters, heading. how: 'taxi', 'tow' or '' for
  // whatever works. Returns {how, end, length, ms, wait} or {why}.
  function order(id, to, how = '') {
    const began = performance.now(),
      me = who(id),
      from = me.last(),
      things = later([me]),
      ahead = Math.atan2(-(to.z - from.z), to.x - from.x),
      // Without a wish the nose points where the aircraft comes to, or as near as it can.
      noses = to.heading != null ? [to.heading] : [0, 30, -30, 60, -60, 90, -90, 120, -120, 150, -150, 180].map((a) => ahead + (a * Math.PI) / 180),
      fit = noses.map((heading) => ({ x: to.x, z: to.z, heading })).filter((p) => ways.free('taxi', p, things, false, me.type))
    if (!fit.length) return { why: 'no room there' }
    let r = null
    if (how !== 'tow') r = byItself(me, fit, { quick: true, limit: 40000 })
    if (!r && how !== 'taxi') r = byTractor(me, fit.slice(0, 4))
    if (!r) return { why: 'no way there now' }
    return { how: r.how, tractor: r.tractor, end: r.end, length: r.way.length, ms: performance.now() - began, at: me.last() }
  }
  // Who is in the way? Each neighbour alone, whose leaving would let the aircraft taxi there.
  function blockers(id, to) {
    const me = who(id),
      p = me.last(),
      near = actors
        .filter((a) => a !== me)
        .map((a) => ({ a, d: Math.hypot(a.last().x - p.x, a.last().z - p.z) }))
        .filter((q) => q.d < 28)
        .sort((q, w) => q.d - w.d)
        .slice(0, 7),
      ahead = Math.atan2(-(to.z - p.z), to.x - p.x),
      ends = [0, 45, -45, 90, -90, 135, -135, 180].map((d) => ({ x: to.x, z: to.z, heading: ahead + (d * Math.PI) / 180 }))
    return near.filter(({ a }) => ways.find('taxi', p, ends, later([me, a]), { quick: true, limit: 8000, type: me.type })).map(({ a }) => a.id)
  }
  // What each one does from now on, as plain rows for a page: {id, first, parts: [{t0, step,
  // rows: [x, z, heading, height, fold], state, jet}]}.
  // from: how many parts of each one are known already, for a page that keeps them.
  function tracks(step = 0.5, from = null) {
    return actors
      .filter((a) => a.kind !== 'closing' && (from ? a.parts.length > (from.get(a.id) || 0) : a.end() > clock))
      .map((a) => ({
        id: a.id,
        kind: a.kind,
        first: a.first,
        parts: a.parts.slice(from?.get(a.id) || 0).map((p) => {
          const seconds = p.t1 - p.t0,
            n = Math.max(1, Math.ceil(seconds / (p.end.state === 'launch' || p.end.state === 'landing' ? 0.1 : step))),
            still = ['hold', 'hooking', 'unhooking', 'catapult', 'power', 'stopping', 'starting', 'ready', 'guard', 'chained'].includes(p.end.state)
          return { t0: p.t0, t1: p.t1, state: p.end.state, jet: p.jet, rows: Array.from({ length: still ? 2 : n + 1 }, (_, i) => ((q) => [q.x, q.z, q.heading, q.y || 0, q.fold ?? 1])(p.at(still ? i * seconds : (seconds * i) / n))) }
        }),
      }))
  }
  // Forget what is long over.
  function forget(before) {
    for (const a of actors)
      while (a.parts.length && a.parts[0].t1 < before) a.first = { ...a.parts.shift().end, state: 'parked' }
  }
  return {
    actors,
    who,
    order,
    blockers,
    tracks,
    // For the handler, which plans with them.
    deck,
    wheels,
    ways,
    tug,
    closing,
    aircraft,
    later,
    met,
    gap,
    commit,
    movements,
    byItself,
    byTractor,
    goHome,
    jump(t) {
      clock = t
    },
    get clock() {
      return clock
    },
    step(dt) {
      clock += dt
      forget(clock - 60)
    },
  }
}
