// The landing officer speaks when an aircraft misses the wires or is waved off. Outside the
// voice comes from the platform to port of the landing area, in the cockpit from the radio.
// Three takes of each call, never the same one twice in a row. s.call: {what: 'bolter' or 'waveoff', since: seconds, at: place}, or null.
const DELAY = 0.12
// A bolter is called into the afterburner, a wave-off while the jet is still far.
const LOUD = { bolter: 2.8, waveoff: 0.75 }
export function officerSound(world, spot, bank, random = Math.random) {
  const hits = new Set()
  let what = null,
    last = -1,
    take = 0
  function quiet() {
    for (const cancel of hits) cancel()
    hits.clear()
  }
  function frame(s, at) {
    const c = s.call
    if (!c) return void (what = null)
    if (s.paused || s.rate > 4) {
      quiet()
      what = c.what
      last = c.since
      return
    }
    // Who comes in later, or jumps there, hears no old call.
    if (c.what !== what) last = c.since < 0.6 ? -1 : c.since
    what = c.what
    const due = last < DELAY && c.since >= DELAY && c.since < 1.2
    last = c.since
    if (!due) return
    take = (take + 1 + Math.floor(random() * 2)) % 3
    const name = c.what + take
    if (!bank[name]) return
    // The flying jet gives way for a moment, or nobody would understand the words.
    world.yield?.(at, 0.5, 0.8)
    if (s.inside) world.feel([[name, 1]], 0.85, at)
    else world.hit([[name, 1]], spot(s, c.at, true), LOUD[c.what], at, { reach: 18, fall: 0.62, send: 0.12, group: hits })
  }
  return { frame, quiet }
}
