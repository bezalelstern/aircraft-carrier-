// What is heard on and around the deck, from the state of the scene. Places are in ship
// coordinates: x forward from the stern, y up (deck 20), z to starboard, metres.
import { thunderSound } from './thunder.js'
import { rainSound } from './rain.js'
import { crewSound } from './footsteps.js'
import { machineSound } from './machines.js'
import { chance, createBank } from './bank.js'
import { clamp, createWorld } from './world.js'

const ISLAND = { x: [76, 93], z: [19, 38], top: 47 }
const HALF_BEAM = 20
const smooth = (x, a, b) => {
  const t = clamp((x - a) / (b - a), 0, 1)
  return t * t * (3 - 2 * t)
}
// Does the island stand between a and b? A slab test on the plan.
function hidden(a, b) {
  if (Math.min(a.y, b.y) > ISLAND.top) return false
  let from = 0,
    till = 1
  for (const k of ['x', 'z']) {
    const d = b[k] - a[k]
    if (Math.abs(d) < 1e-6) {
      if (a[k] < ISLAND[k][0] || a[k] > ISLAND[k][1]) return false
      continue
    }
    const t = [(ISLAND[k][0] - a[k]) / d, (ISLAND[k][1] - a[k]) / d].sort((p, q) => p - q)
    from = Math.max(from, t[0])
    till = Math.min(till, t[1])
  }
  return from < till && till - from > 0.004
}

export function createDeck(ctx, out, recordings) {
  const bank = createBank(ctx, recordings),
    world = createWorld(ctx, out, bank),
    { voice } = world
  // ---- voices
  // One wind for each ear. They play different parts of the same gusts.
  const wind = [0, 1].map(() => voice([['howl', 'howl', ['lowpass', 1500]], ['buffet', 'buffet', ['lowpass', 260]], ['air', 'air', ['highpass', 300]]])),
    wires = voice([['a', 'air', ['bandpass', 930, 14]], ['b', 'air', ['bandpass', 1370, 18]]], { reach: 14 }),
    side = [0, 1].map(() => voice([['body', 'water', ['lowpass', 1800]], ['foam', 'water', ['highpass', 1500]]], { reach: 16, fall: 0.85 })),
    bow = voice([['body', 'water', ['lowpass', 900]], ['foam', 'water', ['highpass', 900]]], { reach: 14, fall: 1 }),
    wake = voice([['body', 'water', ['lowpass', 650]], ['foam', 'water', ['highpass', 1200]]], { reach: 15, fall: 1 }),
    fans = voice([['fans', 'fans', ['lowpass', 2200]]], { reach: 9, fall: 1 }),
    jets = [0, 1, 2].map(() => voice([['idle', 'idle', ['highpass', 160]], ['turbine', 'turbine', ['peaking', 2600, 0.8]], ['exhaust', 'exhaust']], { send: 0.05, reach: 15, fall: 0.72 })),
    tugs = [0, 1, 2].map(() => voice([['engine', 'diesel'], ['load', 'diesel', ['lowpass', 420]], ['tyres', 'exhaust', ['bandpass', 420, 0.6]]], { send: 0.03, reach: 7, fall: 0.95 })),
    starter = voice([['turbine', 'start']], { send: 0.05, reach: 12, fall: 0.8 }),
    track = voice([['slot', 'track', ['lowpass', 2600]], ['hum', 'fans', ['lowpass', 500]]], { send: 0.12, reach: 16, fall: 0.7, through: true })
  const machines = machineSound(world, spot), crew = crewSound(world, spot)
  const rain = rainSound(world)
  const thunder = thunderSound(world)
  const held = new Map(), // tractor id -> voice
    r = chance(20241224),
    old = { x: 0, y: 0, z: 0 }
  let nextLife = 3,
    time = 0,
    sounding = 0,
    launchSpeed = 0,
    launchSpot = null,
    now = null

  // Distance, side and dullness of a place for the listener s.
  function spot(s, p, cut = s.cut) {
    const dx = p.x - s.cam.x,
      dy = p.y - s.cam.y,
      dz = p.z - s.cam.z,
      dist = Math.hypot(dx, dy, dz),
      d = Math.max(dist, 3),
      front = (dx * s.ahead.x + dy * s.ahead.y + dz * s.ahead.z) / d
    return {
      dist,
      pan: (dx * s.right.x + dy * s.right.y + dz * s.right.z) / d,
      muffle: (0.86 + 0.14 * front) * (hidden(s.cam, p) ? 0.16 : 1),
      cut,
    }
  }
  const block = (w) => (w.muffle < 0.3 ? 0.55 : 1)

  // Small things that happen where people work: chains, tools, a hatch.
  function life(s, at) {
    const near = s.people.filter((p) => Math.hypot(p.x - s.cam.x, p.z - s.cam.z) < 70)
    if (!near.length) return
    const p = near[Math.floor(r() * near.length)],
      w = spot(s, { x: p.x + r() * 4 - 2, y: 20.2, z: p.z + r() * 4 - 2 }, true),
      kind = r()
    if (kind < 0.5) {
      // A tie-down chain is drawn over the deck and dropped.
      const n = 5 + Math.floor(r() * 9),
        parts = []
      let t = 0
      for (let i = 0; i < n; i++) {
        parts.push(['clang', 0.1 + 0.16 * r(), 3.1 + 1.6 * r(), t])
        t += 0.035 + 0.06 * r()
      }
      parts.push(['clang', 0.5, 2.2 + 0.4 * r(), t + 0.05])
      world.hit(parts, w, 0.5 * block(w), at, { send: 0.12, reach: 5 })
    } else if (kind < 0.82) world.hit([['clang', 0.7, 1.7 + 0.9 * r()], ['clang', 0.3, 2.3, 0.16 + 0.1 * r()]], w, 0.42 * block(w), at, { send: 0.2, reach: 5 })
    else world.hit([['pipe', 0.8, 0.7 + 0.25 * r()], ['plate', 0.25, 1.2]], w, 0.5 * block(w), at, { send: 0.35, reach: 6 })
  }

  function frame(s, at = ctx.currentTime) {
    now = s
    s.cut = s.cut || Math.hypot(s.cam.x - old.x, s.cam.y - old.y, s.cam.z - old.z) > 12
    Object.assign(old, { x: s.cam.x, y: s.cam.y, z: s.cam.z })
    const slow = s.rate < 1 ? 0.65 : 1
    world.mix(s.paused ? 0 : slow, s.over, s.inside, at, s.cut)
    if (!s.paused) time += s.dt

    // ---- wind over the deck: the ship's own speed and the weather
    const air = s.speed + 3.5 + 13 * s.storm,
      blow = (air / 17) ** 1.7,
      lee = s.cam.x > 48 && s.cam.x < 79 && s.cam.z > 16 && s.cam.z < 40 && s.cam.y < 44 ? 0.4 : 1,
      open = lee * (0.62 + 0.3 * smooth(s.cam.y, 20, 32)) * (0.8 + 0.3 * smooth(s.cam.x, 250, 334) * smooth(60 - s.cam.y, 0, 30)),
      gust = 0.82 + 0.13 * Math.sin(time * 0.53) + 0.1 * Math.sin(time * 0.19 + 1) + 0.08 * Math.sin(time * 1.13 + 2),
      here = { dist: 0, pan: 0, muffle: 1, cut: s.cut }
    wind.forEach((v, i) => {
      // The wind comes over the bow. The ear on that side gets more of it.
      const facing = (i ? 1 : -1) * s.right.x
      v.set(0.46 * blow * open * gust * (1 + 0.3 * facing), { ...here, pan: i ? 0.85 : -0.85 }, { howl: [0.34 * gust * gust, 0.82 + 0.16 * gust + 0.02 * i], buffet: [0.95], air: [0.36 * gust * (1 + 0.4 * facing)] }, at)
    })
    // Rigging and antennas whistle in strong wind.
    const mast = spot(s, { x: 80, y: 52, z: 28 })
    wires.set(0.5 * smooth(air, 13, 27) * gust, mast, { a: [0.9 * gust * gust, 0.9 + 0.13 * gust], b: [0.6 * gust, 0.92 + 0.1 * gust] }, at)

    // ---- the sea: both sides at the nearest water, the bow wave and the wake
    const run = clamp(s.speed / 12, 0, 1.5),
      rough = 0.5 + 0.9 * s.storm
    side.forEach((v, i) => {
      const z = i ? Math.max(HALF_BEAM, s.cam.z) : Math.min(-HALF_BEAM, s.cam.z),
        x = s.cam.x,
        hull = x > -5 && x < 330 ? Math.exp(-Math.max(0, Math.abs(z) - HALF_BEAM) / 30) : 0,
        w = spot(s, { x, y: 0, z }, s.cut)
      // On the deck the steel of the ship is in the way until the edge is near.
      const over = s.cam.y > 19 && x > 0 && x < 334 ? smooth(Math.abs(s.cam.z) * (Math.sign(s.cam.z) === (i ? 1 : -1) ? 1 : 0), 8, 36) : 1,
        shade = Math.max(over, smooth(s.cam.y, 30, 90))
      w.muffle *= 0.25 + 0.75 * shade
      v.set((rough + 0.9 * run * hull) * (0.35 + 0.65 * shade), w, { body: [0.85, 0.86 + 0.1 * i], foam: [0.35 * run * hull + 0.12 * rough, 0.95] }, at)
    })
    const atBow = spot(s, { x: 326, y: 1, z: 0 }),
      atWake = spot(s, { x: -9, y: 0, z: 0 })
    bow.set(1.5 * run ** 1.5, atBow, { body: [1, 0.72], foam: [0.42 * run, 0.9] }, at)
    wake.set(1.35 * run ** 1.4, atWake, { body: [1.1, 0.62], foam: [0.3 * run, 0.82] }, at)

    // ---- fans at the foot of the island, on both sides of it
    const vent = { x: clamp(s.cam.x, 77, 92), y: 25, z: s.cam.z < 28 ? 19 : 38 },
      v0 = spot(s, vent)
    v0.muffle = Math.max(v0.muffle, 0.6)
    fans.set(0.55, v0, { fans: [1] }, at)

    // ---- aircraft that stand with engines running
    jets.forEach((v, i) => {
      const j = s.jets[i]
      if (!j) return v.set(0, v.w ? { ...v.w, cut: false } : { ...here, dist: 200 }, {}, at)
      const tail = { x: j.x - 6 * Math.cos(j.heading), y: j.y + 2.1, z: j.z + 6 * Math.sin(j.heading) },
        w = spot(s, tail, s.cut || v.id !== j.id),
        // 1 in front of the nose, -1 behind the tail
        nose = ((s.cam.x - tail.x) * Math.cos(j.heading) - (s.cam.z - tail.z) * Math.sin(j.heading)) / Math.max(4, Math.hypot(s.cam.x - tail.x, s.cam.z - tail.z)),
        front = 0.5 + 0.5 * nose
      v.id = j.id
      v.set(0.95 * block(w), w, {
        idle: [0.62 * (0.55 + 0.45 * front), 0.97 + 0.02 * i],
        turbine: [0.1 + 0.2 * front, 0.66 + 0.015 * i],
        exhaust: [0.95 * (1 - 0.72 * front), 1 + 0.03 * i],
      }, at)
    })

    // ---- tractors: the three nearest that run
    const running = s.tractors
      .filter((t) => t.on)
      .map((t) => ({ t, w: spot(s, { x: t.x, y: 20.8 + t.y, z: t.z }) }))
      .sort((a, b) => a.w.dist - b.w.dist)
      .slice(0, tugs.length)
    for (const id of held.keys()) if (!running.some((q) => q.t.id === id)) held.delete(id)
    for (const { t, w } of running) {
      let v = held.get(t.id)
      if (!v) {
        v = tugs.find((q) => ![...held.values()].includes(q))
        held.set(t.id, v)
        w.cut = true
        v.rev = 0
      }
      const go = Math.abs(t.v),
        rev = clamp(go / 4 + (t.pull ? 0.25 : 0), 0, 1)
      v.rev += (rev - v.rev) * Math.min(1, (s.dt || 0.016) * 3)
      const step = (go - (v.last || 0)) / Math.max(s.dt || 0.016, 0.008),
        load = clamp(0.25 + v.rev * 0.5 + step * 0.35 + (t.pull && go > 0.05 ? 0.3 : 0), 0.15, 1.2)
      v.last = go
      v.set(1.5 * block(w), w, { engine: [0.5 + 0.35 * v.rev, 0.86 + 0.75 * v.rev], load: [0.85 * load, 0.86 + 0.75 * v.rev], tyres: [0.35 * clamp(go / 5, 0, 1), 1] }, at)
    }
    for (const v of tugs) if (![...held.values()].includes(v)) v.set(0, v.w ? { ...v.w, cut: false } : { ...here, dist: 200 }, {}, at)

    // ---- start unit beside an aircraft that starts its engines
    const u = s.starting
    starter.set(u ? 0.8 : 0, u ? spot(s, { x: u.x, y: 21, z: u.z }) : { ...here, dist: 60 }, { turbine: [0.8, u ? 0.82 + 0.18 * u.spool : 0.6] }, at)

    // ---- the shuttle in its slot, set by catapult() from the deck sounds of the flight
    const k = clamp(launchSpeed / 70, 0, 1.05)
    track.set(launchSpot && k > 0.004 && !s.paused ? 0.12 + 0.5 * k : 0, launchSpot || { ...here, dist: 100 }, { slot: [0.95 * k, Math.max(0.06, 0.95 * k)], hum: [0.5 * (1 - 0.5 * k), 1 + 1.4 * k] }, at)

    // ---- small things, only when they can be heard
    if (time > nextLife && !s.paused) {
      if (s.over < 0.35 && !s.inside && s.rate === 1) life(s, at)
      nextLife = time + 2.6 + 6.5 * r()
    }
    machines.frame(s, at)
    crew.frame(s, at)
    rain(s, at)
    thunder.frame(s, at)
    sounding = world.settle(at)
  }

  // The hits of launch and landing, with the weight of real steel. w: {dist, pan}
  const RECIPE = {
    clank: { parts: [['pipe', 0.75, 0.62], ['clang', 0.5, 0.72, 0.012], ['blow', 0.9, 1.05]], loud: 0.9, send: 0.55 },
    latch: { parts: [['clang', 0.55, 1.75], ['pipe', 0.3, 1.5, 0.045]], loud: 0.7, send: 0.3 },
    thump: { parts: [['blow', 1.1, 1.2], ['pipe', 0.35, 0.5]], loud: 0.8, send: 0.4 },
    // The motor of the catapult brakes the shuttle. No water brake, so no crash of steel.
    brake: { parts: [['stop', 1, 1], ['growl', 0.35, 1]], loud: 1, send: 0.25, alone: true },
  }
  // In the cockpit the same moments are a push in the back, and the jet gives way to it.
  // duck: what is left of the engines for a moment.
  const FELT = {
    // The holdback lets go and the catapult pulls.
    thump: { parts: [['push', 1, 1]], loud: 1.7, duck: 0.4 },
    // The catapult lets go. The nose leg springs out after it.
    brake: { parts: [['push', 1, 0.86], ['push', 0.45, 1.35, 0.13]], loud: 1.1, duck: 0.4 },
  }
  return {
    bank,
    quietMachines() { machines.quiet(); crew.quiet(); thunder.quiet() },
    world,
    frame,
    // speed of the shuttle in m/s and its place, once per frame while a flight is heard
    catapult(speed, w) {
      launchSpeed = speed
      launchSpot = w && { ...w, muffle: 1, cut: false }
    },
    // Returns how much of the older computed hit is still wanted.
    impact(name, w, gain, at, rate, duck) {
      const f = now?.inside && FELT[name]
      if (f && gain > 0.3) {
        world.feel(f.parts, f.loud * Math.min(1, gain) ** 0.5, at)
        duck?.(at, f.duck, 0.12)
        return 0
      }
      const q = RECIPE[name]
      if (!q || !w) return 1
      world.hit(q.parts.map(([b, g, k, d]) => [b, g, k * rate, d]), { ...w, muffle: now?.inside ? 0.05 : 1 }, q.loud * gain ** 0.7, at, { send: q.send })
      return q.alone ? 0 : 0.5
    },
    recipe: RECIPE,
    felt: FELT,
    state: () => ({
      sounding,
      // How loud each voice wants to be here, for tuning and tests.
      voices: Object.fromEntries(Object.entries({ wind: wind[0], wires, port: side[0], starboard: side[1], bow, wake, fans, jet1: jets[0], jet2: jets[1], tug1: tugs[0], tug2: tugs[1], starter, track }).map(([k, v]) => [k, +v.want.toFixed(3)])),
      jets: now?.jets.length || 0, tractors: held.size, over: now?.over || 0 }),
  }
}
