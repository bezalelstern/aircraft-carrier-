// Answers the page: "this aircraft, over there, at this second". Runs in a worker (worker.js),
// or in the page itself where a page may not start one.
import { createLive } from './live.js'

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
