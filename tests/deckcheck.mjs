// Looks at a finished run of the handler from the outside: only at where everything is, every
// half second. Returns a list of what is wrong. It trusts none of the rules that made the run.
export function inspect(D, h, { most = 12 } = {}) {
  const { map, meet, box } = D,
    { launches: L, landings: N, live, world } = h,
    { limits } = world,
    wrong = [],
    say = (t, ...a) => wrong.length < most && wrong.push(`${(t - h.firstLaunch).toFixed(1)}: ${a.join(' ')}`)
  // The numbers of the rulebook.
  L.slice(1).forEach((l, i) => l.fire - L[i].fire < limits.apart - 0.1 && say(l.fire, 'launches too close'))
  for (const c of [1, 2, 3, 4]) L.filter((l) => l.cat === c).reduce((a, b) => (b.fire - a.fire < limits.recharge - 0.1 && say(b.fire, 'catapult', c, 'not charged'), b), { fire: -1e9 })
  N.slice(1).forEach((l, i) => {
    if (l.td - N[i].td < limits.land - 0.1) say(l.td, 'landings too close')
    if (l.td - Math.max(N[i].clear, N[i].td + limits.reset) < limits.ready - 0.1) say(l.td, 'the deck is not ready')
  })
  const { p, a } = map.recovery,
    strip = [box(p.x, p.z, a, -55, 125, 10)],
    actors = live.actors.filter((q) => q.kind !== 'closing'),
    end = h.report().end,
    pairs = new Set() // tractors that are parked closer than their outlines
  for (const q of actors) for (const w of actors) if (q !== w && meet(q.shape(q.first, true), w.shape(w.first, true))) pairs.add(q.id + w.id)
  // Those that stand are looked at once, those that move at every moment.
  const at = new Map(actors.map((q) => [q, 0])),
    still = new Map()
  let looked = 0
  for (let t = 0; t < end; t += 0.5) {
    const moving = [],
      now = actors.map((q) => {
        let i = at.get(q)
        while (i < q.parts.length && q.parts[i].t1 <= t) i++
        at.set(q, i)
        const part = q.parts[i],
          busy = part && part.t0 <= t
        if (!busy) {
          const key = i ? q.parts[i - 1].end : q.first
          if (still.get(q)?.key !== key) still.set(q, { key, q, p: key, busy, high: q.shape(key, false), low: q.body ? q.body(key, true) : q.shape(key, true) })
          return still.get(q)
        }
        const o = part.at(t - part.t0),
          e = { q, p: o, busy, high: q.shape(o, false), low: q.body ? q.body(o, true) : q.shape(o, true) }
        moving.push(e)
        return e
      })
    if (!moving.length) continue
    looked++
    for (const e of moving) {
      const { q, p: o } = e
      if (o.gone || o.y > 3 || !e.high.length) continue
      if (q.kind !== 'tractor') {
        if (meet(e.high, [map.fixed.island])) say(t, q.id, 'in the island')
        if (!['launch', 'lift', 'hover'].includes(o.state) && !live.wheels(q, o)) say(t, q.id, 'off the deck', o.state)
        for (const l of L) if (l.cat && t > l.up + 3 && t < l.fire + 6 && meet(e.high, [map.fixed.deflectors[l.cat - 1]])) say(t, q.id, 'on raised deflector', l.cat)
      }
      for (const l of N) if (!l.vertical && l.jet !== q.id && t > l.td - 12 && t < l.td + 3 && meet(e.high, strip)) say(t, q.id, 'in the landing area while', l.jet, 'lands')
      for (const w of now) {
        if (w === e || (w.busy && moving.indexOf(w) < moving.indexOf(e)) || w.p.gone || w.p.y > 3 || Math.hypot(o.x - w.p.x, o.z - w.p.z) > 34 || pairs.has(q.id + w.q.id)) continue
        const low = q.kind === 'tractor' || w.q.kind === 'tractor'
        if (low ? meet(e.low, w.low) : meet(e.high, w.high)) say(t, q.id, o.state, 'touches', w.q.id, w.p.state)
      }
      // Nothing rolls without engines or a tractor.
      if (q.kind === 'F18F_folded' && ['taxi', 'taxi_in'].includes(o.state)) {
        const i = at.get(q)
        if (i > 0 && !['taxi', 'taxi_in', 'landing', 'ready', 'hold', 'starting', 'spreading'].includes(q.parts[i - 1].end.state)) say(t, q.id, 'rolls without its engines, after', q.parts[i - 1].end.state)
      }
    }
  }
  return { wrong, looked }
}
