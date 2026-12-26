// Answers the page: "this aircraft, over there, at this second". Runs in a worker (worker.js),
// or in the page itself where a page may not start one.
import { createPeople } from './people.js'
import { createLive } from './live.js'
import { createHandler } from './handler.js'

export function createDesk(map) {
  let live = createLive(map)
  // {id, to, clock}: one order. {any: seed, clock}: some free aircraft to some free place.
  return ({ id, to, clock, any, reset }) => {
    if (reset) live = createLive(map)
    if (clock > live.clock) live.step(clock - live.clock)
    let r = null
    if (any) {
      let seed = any
      const chance = () => (seed = (seed * 48271) % 2147483647) / 2147483647,
        idle = live.actors.filter((a) => a.kind === 'F18F_folded' && a.end() <= live.clock)
      for (let i = 0; i < 40 && idle.length && !r?.how; i++) {
        id = idle[Math.floor(chance() * idle.length)].id
        to = { x: 60 + chance() * 240, z: -30 + chance() * 55 }
        r = live.order(id, to, 'taxi')
      }
    } else if (id) {
      r = live.order(id, to)
      if (r.why === 'no way there now') r.blockers = live.blockers(id, to)
    }
    return { id, to, clock, any, ...r, tracks: live.tracks() }
  }
}

// The handler, a little at a time, so that the page can play what is decided already.
// tell(news) gets {handler: number of this run, tracks: new parts, decisions: new ones,
// flights: launches and landings that a viewer can solve again, people: new ways and tasks of
// everybody on deck (people.js), rides: all exchanges by lift, values, sure: seconds up to which all is decided, zero, done, report}.
// slice: milliseconds of work between two answers. In the page itself it is short, so that the
// picture keeps moving. whole: plan the people at the end, with everything known. The result is
// then the same every time.
export function runHandler(map, options, number, tell, { slice = 250, whole = false } = {}) {
  const h = createHandler(map, options),
    known = new Map(),
    people = createPeople(map, h),
    seen = new Map()
  let told = 0,
    flown = [0, 0],
    on = true,
    deciding = true
  function more() {
    if (!on) return
    const began = performance.now()
    while (deciding && performance.now() - began < slice) deciding = h.next()
    // People need to see what comes, so they are planned a bit behind, some seconds at a time.
    const goal = deciding ? (whole ? 0 : h.sure - 90) : h.report().end + 30
    do people.plan(Math.min(goal, people.until + 20))
    while (people.until < goal && performance.now() - began < 2 * slice)
    const going = deciding || people.until < goal
    const tracks = h.live.tracks(0.5, known)
    for (const a of h.live.actors) known.set(a.id, a.parts.length)
    const decisions = h.decisions.slice(told)
    told = h.decisions.length
    const flights = [
      ...h.launches.slice(flown[0]).map((l) => ({ jet: l.jet, key: l.type === 'E2D' ? 'hawk' : 'launch', cat: l.cat, at: l.fire - l.run.sum.t0, from: l.fire - 6 })),
      ...h.landings.slice(flown[1]).map((l) => ({ jet: l.jet, key: l.type === 'E2D' ? 'trap' : 'landing', pass: l.pass, at: l.t0, from: l.t0, td: l.td })),
    ]
    flown = [h.launches.length, h.landings.length]
    tell({ handler: number, tracks, decisions, flights, people: people.tracks(seen), rides: h.rides, values: h.values(), sure: going ? Math.min(h.sure, people.until) : Infinity, zero: h.firstLaunch, launches: h.launches.length, landings: h.landings.length, done: !going, report: going ? null : h.report() })
    if (going) setTimeout(more, slice < 50 ? 30 : 0)
  }
  setTimeout(more)
  return () => (on = false)
}
