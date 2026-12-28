// A boot lands at the end of the swing measured by the animation rig.
// Keep the clock unwrapped so one foot never fires twice in the same stride.
export function crewSound(world, spot, random = Math.random) {
  const hits = new Set(), feet = new Map()
  let remaining = 12 + 16 * random(), last, source, reply, previous, speaker
  const samples = [0, 0]
  function quiet() {
    for (const cancel of hits) cancel()
    hits.clear()
    feet.clear()
    reply = null
    last = source = undefined
    remaining = 12 + 16 * random()
  }
  function frame(s, at) {
    const { dt, live, crew = [] } = s
    const jump = s.jump || source !== live || (live && (live.t < last || live.t - last > dt + .01))
    if (s.paused || s.rate > 4 || !(dt > 0) || s.inside) return quiet()
    if (jump) quiet()
    source = live
    last = live?.t
    const nearby = crew.filter(p => p.dist <= 12 && p.curve).sort((a,b) => a.dist - b.dist).slice(0,4)
    for (const id of feet.keys()) if (!nearby.some(p => p.id === id)) feet.delete(id)
    let mask = 1 - .97 * Math.min(1, s.over || 0)
    for (const j of s.jets) {
      const d = Math.hypot(s.cam.x - j.x, s.cam.z - j.z)
      mask = Math.min(mask, .035 + .965 * Math.max(0, (d - 12) / 24))
    }
    for (const p of nearby) {
      const old = feet.get(p.id)
      feet.set(p.id, p)
      if (!old || p.curve !== old.curve || p.time <= old.time || p.time - old.time > dt * 3 + .03) continue
      const v = Math.hypot(p.x - old.x, p.z - old.z) / dt
      if (v < .12 || v > 6) continue
      for (const [side, leg] of p.curve.legs.entries()) {
        const contact = t => Math.floor(t / p.curve.T - leg.lift - leg.swing)
        if (contact(old.time) >= contact(p.time)) continue
        // Each boot has its own six takes and a position across the stride.
        samples[side] = (samples[side] + 1 + Math.floor(random() * 5)) % 6
        const sample = side + 2 * samples[side]
        const offset = leg.side * p.wide
        const foot = { x: p.x + offset * Math.cos(p.heading), y: p.y, z: p.z - offset * Math.sin(p.heading) }
        const rate = (p.jog ? 1.035 : .93) + .075 * random()
        const weight = (.81 + .26 * random()) * Math.min(1, v / .75) * Math.min(1, 12 - p.dist)
        world.hit([['boot' + sample, 1, rate]], spot(s, foot), mask * weight * (p.jog ? .5 : .33), at,
          { reach: 2.6, fall: 1.15, send: .09, group: hits })
      }
    }
    remaining -= dt / Math.max(1, s.rate)
    const audible = mask >= .4 && s.rate === 1
    if (!audible) reply = null
    if (reply && (reply.delay -= dt) <= 0) {
      const a = crew.find(p => p.id === reply.from), b = crew.find(p => p.id === reply.to)
      if (a && b && together(a, b)) call(b, reply.name, .72)
      reply = null
    }
    if (remaining > 0) return
    remaining = 27 + 45 * random()
    if (!audible) return
    const team = crew.filter(p => crew.some(q => together(p, q)))
    if (!team.length) return
    const pick = list => list[Math.floor(random() * list.length)]
    const person = pick(team.filter(p => p.id !== speaker))
    const name = pick(['hey', 'call', 'whistle'].filter(n => n !== previous))
    call(person, name, 1)
    if (name !== 'whistle' && random() < .26) {
      const other = pick(team.filter(p => together(person, p)))
      reply = { from: person.id, to: other.id, delay: 1.18 + .68 * random(),
        name: name === 'hey' ? 'call' : 'whistle' }
    }

    function together(a, b) {
      return a.id !== b.id && a.working && b.working && a.dist < 26 && b.dist < 26 &&
        Math.hypot(a.x - b.x, a.z - b.z) < 7
    }
    function call(person, name, strength) {
      previous = name
      speaker = person.id
      const w = spot(s, { ...person, y: person.y + 1.58 })
      const level = name === 'whistle' ? .125 : .32
      world.hit([[name, 1, .955 + .085 * random()]], w, mask * strength * level, at,
        { reach: 6, send: .18, group: hits })
    }
  }
  return { frame, quiet }
}
