// Ordered by priority. Seconds in the bank, including the baked speaker tail.
import { TIMES } from '../../deck/rulebook.js'
export const calls = {
  lift: [10.7, 4.4],
  recover: [7.6, 3.1],
  launch: [2.4, 3],
  away: [5.4, 2.2],
  engines: [0, 2.4],
}

// Read the rendered deck only. Never play events from a skipped interval.
export function deckCues() {
  const previous = new Map()
  let sampled, last, deck, busy = false
  function reset() {
    previous.clear()
    sampled = last = deck = undefined
    busy = false
  }
  function read(live, dt, rate, jump) {
    const t = live?.t
    const cut = jump || (deck !== undefined && deck !== live) ||
      (live && last != null && (t < last || t - last > dt + .01))
    if (cut) reset()
    deck = live
    last = t
    const cues = new Set()
    if (!live || (sampled != null && t - sampled < .1)) return { cues, busy, cut }
    const fresh = sampled == null
    busy = !!live.soon(6 * rate)
    for (const id of live.ids()) {
      const { state, y } = live.at(id)
      const phase = state === 'launch' && y > 2 ? 'airborne' : state
      const before = previous.get(id)
      previous.set(id, phase)
      if (['starting', 'power', 'launch', 'airborne', 'final', 'landing'].includes(phase)) busy = true
      if (fresh || phase === before || !before) continue
      if (phase === 'starting') cues.add('engines')
      if (phase === 'power' && rate <= 2) cues.add('launch')
      if (phase === 'airborne' && (before === 'launch' || before === 'power')) cues.add('away')
      if (phase === 'final') cues.add('recover')
    }
    for (const ride of live.rides()) {
      const { horn, lift } = TIMES
      for (const start of [ride.t0 + horn, ride.t1 - lift]) {
        // Give the voice time to finish at faster replay speeds.
        const warning = start - horn * Math.max(1, rate)
        if (t >= warning - 6 * rate && t <= start + lift) busy = true
        if (!fresh && sampled < warning && warning <= t && start - t >= 4 * rate) cues.add('lift')
      }
    }
    sampled = t
    return { cues, busy, cut }
  }
  return { reset, read }
}
