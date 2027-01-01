// The landing officer speaks when an aircraft misses the wires or is waved off. Outside the
// voice comes from the platform to port of the landing area, in the cockpit from the radio.
// s.call: {what: 'bolter' or 'waveoff', since: seconds, at: place}, or null.
const DELAY = 0.12
export function officerSound(world, spot, bank) {
  const hits = new Set()
  let what = null,
    last = -1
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
    if (!due || !bank[c.what]) return
    if (s.inside) world.feel([[c.what, 1]], 0.3, at)
    else world.hit([[c.what, 1]], spot(s, c.at, true), 0.62, at, { reach: 18, fall: 0.62, send: 0.12, group: hits })
  }
  return { frame, quiet }
}
