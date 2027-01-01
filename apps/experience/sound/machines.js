import { TIMES } from '../../deck/rulebook.js'

// A platform is measured in ship space once, before any ride starts.
export function machinePositions(app) {
  const lifts = app.lifts.map(({ part, box }) => ({
    part, x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2,
  }))
  const panels = [1, 2, 3, 4].map(n => {
    const part = app.machinery.parts['deflector_' + n]
    const point = part.node.position.clone()
    app.model.worldToLocal(part.node.getWorldPosition(point))
    return { n, part, point }
  })
  // The arresting wires are driven from below the deck. The slack lies between the housings and
  // the hook point, so the sound comes from halfway.
  const wires = [1, 2, 3].map(n => app.machinery.parts['wire_' + n]).filter(p => p?.ends)
  return () => lifts.map(({ part, x, z }) => ({
    id: part.id, value: part.value, max: part.max, x, y: 20 - part.value, z,
  })).concat(panels.map(({ n, part, point }) => ({
    id: part.id, value: part.value, max: part.max, x: point.x, y: point.y, z: point.z,
    owned: !app.live?.on && ['launch', 'hawk'].includes(app.flight.mode()) && +app.flight.catapult() === n,
  }))).concat(wires.map(part => ({
    id: part.id, value: part.value, max: part.max, y: 20,
    x: (part.ends[0][0] + part.ends[1][0] + part.axis[0] * part.value) / 2,
    z: (part.ends[0][2] + part.ends[1][2] + part.axis[2] * part.value) / 2,
  })))
}

// The engine winds the slack wire back after a landing. flight.js owns the pull before it.
const WIND = 7 // metres a second at the fastest
function winder(world) {
  const voice = world.voice([['motor', 'drive', ['lowpass', 1500]], ['drum', 'hoist', ['lowpass', 700]],
    ['rope', 'track', ['bandpass', 1500, .7]], ['strands', 'air', ['bandpass', 3100, 2.5]]], { reach: 14, send: .1 })
  return (s, p, w, speed, at, hit, last, reset) => {
    // Faster than this is a jump of the scene and not the engine.
    const back = -speed
    if (reset || !(back > .03) || back > 3 * WIND) return voice.set(0, { ...w, cut: w.cut || reset }, {}, at)
    const v = Math.min(1, back / WIND)
    if (p.before > .6 && p.value <= .6) hit([['clang', .5, .82], ['pipe', .5, .62, .03], ['clang', .22, 1.25, .21]], .34)
    voice.set(.5 + .75 * v, w, {
      motor: [.8, .5 + .5 * v], drum: [.8, .55 + .4 * v], rope: [.95 * v, .35 + .5 * v], strands: [.5 * v, .8 + .3 * v],
    }, at)
  }
}

function platform(world) {
  const voice = world.voice([['body', 'hoist'], ['motor', 'drive'], ['cable', 'air', ['bandpass', 580, 6]]],
    { reach: 13, send: .08 })
  let manual, moving = false, idle = 0
  return (s, p, w, speed, at, hit, last, reset) => {
    const { live, dt } = s
    if (reset) {
      manual = null
      moving = false
      return voice.set(0, { ...w, cut: true }, {}, at)
    }
    const horn = () => hit([['horn', 1, .92]], .37)
    if (live) {
      for (const ride of live.rides()) {
        if (ride.lift !== p.id) continue
        for (const start of [ride.t0, ride.t1 - TIMES.lift - TIMES.horn])
          for (const delay of [.15, 1.7, 3.25])
            if (last < start + delay && start + delay <= live.t) horn()
      }
    } else if (!moving && speed && (p.before === 0 || p.before === p.max)) {
      manual = 0
      horn()
    } else if (manual != null) {
      for (const delay of [1.3, 2.6]) if (manual < delay && manual + dt >= delay) horn()
      manual += dt
    }
    idle = speed ? 0 : idle + dt
    const end = speed && (p.value === 0 || p.value === p.max)
    if (end) hit([['pipe', .66, .68], ['stop', .56, .85], ['plate', .35, .79, .11]], .53)
    moving = !end && (!!speed || (moving && idle < .08))
    if (!moving) manual = null
    const v = Math.min(1, Math.abs(speed))
    voice.set(moving ? .55 + .85 * v : 0, w, {
      body: [.95, .78 + .25 * v], motor: [.62, .58 + .38 * v], cable: [.46 * v, .7 + .31 * v],
    }, at)
  }
}

// The Ford drive is electric. Keep the extra pump as a separate creative layer.
const PUMP = .76
function panel(world) {
  const voice = world.voice([['pump', 'pump'], ['motor', 'drive'], ['hinge', 'hoist', ['lowpass', 1100]], ['strain', 'air', ['bandpass', 1100, 3]]],
    { reach: 12, send: .09 })
  return (s, p, w, speed, at, hit, last, reset) => {
    if (reset || p.owned) return voice.set(0, { ...w, cut: true }, {}, at)
    const up = speed > 0, v = Math.min(1, Math.abs(speed) / 21)
    const end = speed && (p.value === 0 || p.value === p.max)
    if (end && up) hit([['stop', .83, .84], ['pipe', .27, .66, .04]], .39)
    if (end && !up) hit([['blow', 1, .95], ['plate', .61, .74, .018], ['clang', .27, 1.2, .09]], .46)
    if (speed && (p.before === 0 || p.before === p.max)) hit([['pipe', .32, .85]], .25)
    voice.set(speed && !end ? .65 + .83 * v : 0, w, {
      pump: [PUMP * (up ? 1 : .66), (up ? .57 : .48) + .26 * v],
      motor: [.46, .62 + .37 * v],
      hinge: [1, .58 + .22 * v],
      strain: [.32 + .21 * Math.cos(p.value * 1.6), .61 + .18 * v],
    }, at)
  }
}

export function machineSound(world, spot) {
  const rows = new Map(), hits = new Set()
  let last, deck
  function quiet() {
    for (const cancel of hits) cancel()
    hits.clear()
    last = deck = undefined
    for (const row of rows.values()) row.before = undefined
  }
  function frame(s, at) {
    const { live, dt } = s
    const skip = s.jump || s.paused || s.rate > 4 || !(dt > 0) || deck !== live ||
      (live && (live.t < last || live.t - last > dt + .01))
    if (skip) quiet()
    for (const p of s.machines || []) {
      if (!rows.has(p.id)) rows.set(p.id, { sound: (p.id.startsWith('lift_') ? platform : p.id.startsWith('wire_') ? winder : panel)(world) })
      const row = rows.get(p.id), w = spot(s, p)
      const hit = (parts, gain) => world.hit(parts, w, gain, at, { send: .22, group: hits })
      const before = row.before
      const speed = before == null || !dt ? 0 : (p.value - before) / dt
      row.sound(s, { ...p, before }, w, speed, at, hit, last, skip || before == null)
      if (!s.paused && s.rate <= 4) row.before = p.value
    }
    last = live?.t
    deck = live
  }
  return { frame, quiet }
}
