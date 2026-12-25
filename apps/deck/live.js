// A deck that takes orders while it runs. "This aircraft, over there" is answered at once:
// a way from where everything stands now, a start that lets others pass, and a tractor if
// the aircraft cannot do it on its own. Nothing is prepared. Numbers only, no renderer.
import { pace, read } from '../experience/path.js'
import { outline, box, TUG } from '../experience/shapes.js'
import { createDeck } from './host.js'
import { createWays, fine, meet } from './way.js'
import { TIMES } from './cycle.js'

const SPEED = {
  taxi: { top: TIMES.taxi, accel: 0.5, side: 0.5 },
  pull: { top: TIMES.tow, accel: 0.35, side: 0.35 },
  push: { top: TIMES.push, accel: 0.25, side: 0.3 },
  drive: { top: 3, accel: 0.8, side: 0.9 },
  back: { top: 1.2, accel: 0.6, side: 0.6 },
}
export function createLive(map) {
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
      add(t0, seconds, at) {
        a.parts.push({ t0, t1: t0 + seconds, at, end: at(seconds) })
        return t0 + seconds
      },
    }
    actors.push(a)
    return a
  }
  const jetShape = (p, low, grow = 0) => (low ? outline('F18F_folded', 'low', p.x, p.z, p.heading, grow) : fine(p, grow))
  for (const r of map.aircraft)
    actor(r.label.split(' ').pop(), r.kind, r, r.kind === 'F18F_folded' ? jetShape : (p, low, grow = 0) => outline(r.kind, low ? 'low' : 'high', p.x, p.z, p.heading, grow), { spot: { x: r.x, z: r.z, heading: r.heading } })
  for (const t of deck.tractors.list) actor(t.id, 'tractor', t, (p, low, grow = 0) => [box(p.x, p.z, p.heading, t.back, TUG.front, TUG.half, grow)], { spot: { x: t.x, z: t.z, heading: t.heading } })
  const who = (id) => actors.find((a) => a.id === id)

  // The deck when everything ordered so far is done.
  const later = (without) => [island, ...actors.filter((a) => !without.includes(a)).map((a) => ({ id: a.id, high: a.shape(a.last(), false), low: a.shape(a.last(), true) }))]
  // Who meets these movements? movers: [{me, at(t)}], from t0 on.
  function met(movers, t0, seconds) {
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
          return { p, tug: m.me.kind === 'tractor', boxes: m.me.shape(p, false, 0.1) }
        })
      for (const a of others) {
        const q = a.at(t)
        for (const m of shapes) {
          if ((m.p.x - q.x) ** 2 + (m.p.z - q.z) ** 2 > 32 ** 2) continue
          const low = m.tug || a.kind === 'tractor',
            own = low && !m.tug ? jetShape(m.p, true, 0.1) : m.boxes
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
      if (mode === 'tow') list.push({ me: crew, at: (t) => ((p) => ({ x: p.tx, z: p.tz, heading: p.th, state: 'tow' }))(at(t)) })
      return { list, seconds: table.seconds }
    })
  }
  // Put legs into the plan, each as soon as the way is free. Returns the end or null, and
  // then nothing is changed.
  function commit(legs, t0) {
    const undo = legs.flatMap((l) => l.list.map((m) => [m.me, m.me.parts.length]))
    let t = t0
    for (const l of legs) {
      const start = gap(l.list, t, l.seconds)
      if (start == null) {
        for (const [a, n] of undo) a.parts.length = Math.min(a.parts.length, n)
        return null
      }
      for (const m of l.list) {
        const s = m.me.last()
        if (start > Math.max(m.me.end(), t0)) m.me.add(Math.max(m.me.end(), t0), start - Math.max(m.me.end(), t0), () => ({ ...s, state: 'hold' }))
        m.me.add(start, l.seconds, m.at)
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
        way = ways.find('taxi', me.last(), to, all, quick)
      if (!way) return null
      const end = commit(movements('taxi', way, me), Math.max(clock, me.end()))
      if (end != null) return { how: 'taxi', way, end }
    }
    return null
  }
  function byTractor(me, to) {
    const from = me.last(),
      b = deck.tow.berth(from, tug, 0),
      crews = actors.filter((a) => a.kind === 'tractor').sort((p, q) => Math.max(clock, p.end()) - Math.max(clock, q.end()) || Math.hypot(p.last().x - b.x, p.last().z - b.z) - Math.hypot(q.last().x - b.x, q.last().z - b.z))
    // Is there a way at all? That does not depend on the tractor.
    if (!ways.find('tow', from, to, later([me, crews[0]]), { quick: true })) return null
    for (const crew of crews.slice(0, 4)) {
      const marks = [me, crew].map((a) => [a, a.parts.length]),
        back = () => {
          for (const [a, n] of marks) a.parts.length = n
        },
        come = ways.find('drive', crew.last(), { x: b.x, z: b.z, heading: b.heading }, later([crew])),
        way = come && ways.find('tow', from, to, later([me, crew]))
      if (!way) continue
      let t = commit(movements('drive', come, me, crew), Math.max(clock, me.end(), crew.end()))
      if (t == null) {
        back()
        continue
      }
      const still = me.last()
      me.add(t, TIMES.hook, () => ({ ...still, state: 'hooking' }))
      t = commit(movements('tow', way, me, crew), t + TIMES.hook)
      if (t == null) {
        back()
        continue
      }
      const there = me.last()
      t = me.add(t, TIMES.unhook, () => ({ ...there, state: 'unhooking' }))
      const ms = come.ms + way.ms,
        home = ways.find('drive', crew.last(), crew.spot, later([crew]))
      if (home) commit(movements('drive', home, me, crew), t)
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
      fit = noses.map((heading) => ({ x: to.x, z: to.z, heading })).filter((p) => ways.free('taxi', p, things))
    if (!fit.length) return { why: 'no room there' }
    let r = null
    if (how !== 'tow') for (const p of fit) if ((r = byItself(me, p, { quick: fit.length > 1, limit: 15000 }))) break
    if (!r && how !== 'taxi') for (const p of fit.slice(0, 4)) if ((r = byTractor(me, p))) break
    if (!r) return { why: 'no way there now' }
    return { how: r.how, tractor: r.tractor, end: r.end, length: r.way.length, ms: performance.now() - began, path: r.way.legs.flatMap(({ dir, path }) => ((q) => (dir > 0 ? q : q.reverse()))(Array.from({ length: Math.ceil(path.n / 4) }, (_, i) => [path.x[i * 4], path.z[i * 4]]))) }
  }
  return {
    actors,
    who,
    order,
    get clock() {
      return clock
    },
    step(dt) {
      clock += dt
    },
    // The deck now, as draw.js wants it.
    frame() {
      const jets = actors.filter((a) => a.kind === 'F18F_folded'),
        tugs = actors.filter((a) => a.kind === 'tractor')
      return {
        jets: jets.map((a) => ({ id: a.id, y: 0, fold: 1, ...a.at(clock), busy: a.end() > clock })),
        tractors: tugs.map((a) => ((p) => [p.x, p.z, p.heading])(a.at(clock))),
        tows: [],
        deflectors: [0, 0, 0, 0],
        shuttles: [0, 0, 0, 0],
        wires: [0, 0, 0],
        lifts: [0, 0, 0],
        strip: 'clear',
      }
    },
  }
}
