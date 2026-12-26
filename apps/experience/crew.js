// People on the flight deck. Each has a job at a place: a launch crew at the catapult,
// teams at the parked aircraft, the lifts, the island and behind the landing area.
// Everything is a function of time, so replay, slow motion and frame steps repeat the
// same picture. Only stepping aside for a moving tractor depends on what came before.
import * as THREE from 'three'
import { DECK as deckLayer } from '../../Ocean/carrier.js'
import { assets } from '../../Ocean/assets.js'
import { createCrew } from '../../Crew/Web/crew.js'
import { partners, exchange, wheelContact } from '../../Crew/Web/team.js'
import { react } from '../../Crew/Web/reaction.js'
import { planWalk } from '../../Crew/Web/gait.js'
import { box, outline } from './obstacles.js'
import { TUG } from './shapes.js'
import { parseModel } from '../../Ocean/carrier.js'
import body from '../../Crew/Web/Crew-C01-web.glb'
import motion from '../../Crew/Web/Crew-Motion.bin'
import info from '../../Crew/Web/Crew-Motion.json'
import color from '../../Crew/Web/Crew-C01-Color.webp'
import normal from '../../Crew/Web/Crew-C01-Normal.webp'
import surface from '../../Crew/Web/Crew-C01-Surface.webp'
import tint from '../../Crew/Web/Crew-C01-Tint.webp'

const { clamp, lerp, smoothstep } = THREE.MathUtils,
  D = Math.PI / 180,
  R = 0.45, // room that a person takes
  WALK = info.clips.walk.speed,
  BLEND = (clip) => (CALM.includes(clip) ? 1 : 0.55) // seconds from one motion to the next
const picture = async (src) => {
  const i = new Image()
  i.src = src
  await i.decode()
  return i
}
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a))
// A repeatable random number from a text.
const chance = (key) => {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

// ------------------------------------------------------------------ the launch crew
// u: metres ahead of the aircraft origin on the shuttle. v: metres to the side of the
// director. Nobody stands within 8.5 m of the track when the catapult fires: the wing
// tips pass at 6.8 m. Every row of a script: from this second of the launch, this motion.
// { loop } runs on the deck clock, { to } moves there first.
const AWAY = 8.8
const LAUNCH = [
  // The yellow shirt: beckons the aircraft in, stops it, takes tension, steps clear.
  { id: 'director', jersey: 'yellow', label: '1', u: 17, v: 4.4, rest: 'arms', script: (s) => [
    [-99, 'come', { loop: 1 }], [-0.45, 'stop', { loop: 1 }], [1, 'tension', { from: 0.75 }], [5.7, 'jog', { to: [15.5, 9.6] }], [8, 'brace', { loop: 1 }], [s.t0 + 1.8, 'wait', { loop: 1 }] ] },
  // Returns the salute, touches the deck and points down the track as the catapult fires.
  { id: 'officer', jersey: 'yellow', label: 'CATAPULT', u: 9.5, v: 10.4, face: 0, rest: 'wait', script: (s) => [
    [-99, 'wait', { loop: 1 }], [s.t0 - 3.35, 'launch'], [s.t0 + 4, 'wait', { loop: 1 }] ] },
  // Fits the holdback at the nose gear, then runs clear.
  { id: 'holdback', jersey: 'green', label: 'CATAPULT', u: 6.4, v: -4.9, rest: 'shift', script: (s) => [
    [-99, 'shift', { loop: 1 }], [0, 'jog', { to: [6.1, -.91] }], [1.9, 'kneel', { from: 1.4, rate: 1.45 }], [3.9, 'jog', { to: [10.5, -9.8] }], [7.2, 'brace', { loop: 1 }], [s.t0 + 2, 'wait2', { loop: 1 }] ] },
  { id: 'checker port', jersey: 'white', label: 'SAFETY', u: -3.5, v: 9.4, rest: 'hips', script: (s) => [[-99, 'wait2', { loop: 1 }], [5.4, 'thumb'], [s.t0 + 0.6, 'wait2', { loop: 1 }]] },
  { id: 'checker starboard', jersey: 'white', label: 'SAFETY', u: -3, v: -9.4, rest: 'wait2', script: (s) => [[-99, 'wait', { loop: 1 }], [5.8, 'thumb'], [s.t0 + 0.4, 'wait', { loop: 1 }]] },
  { id: 'observer', jersey: 'white', label: 'SAFETY', u: 21, v: -9.8, rest: 'arms', script: (s) => crouch(s, 'arms', 5.6) },
  { id: 'weapons 1', jersey: 'red', label: 'ORDNANCE', u: 3, v: -9.6, rest: 'talk', script: (s) => crouch(s, 'hips', 4.9) },
  { id: 'weapons 2', jersey: 'red', label: 'ORDNANCE', u: 0.8, v: -10.9, rest: 'wait', script: (s) => crouch(s, 'wait', 5.2) },
  { id: 'catapult 1', jersey: 'green', label: 'CATAPULT', u: 2.5, v: 11, rest: 'talk', script: (s) => crouch(s, 'shift', 5.0) },
  { id: 'catapult 2', jersey: 'green', label: 'GEAR', u: -13, v: 11.4, rest: 'wait', script: (s) => crouch(s, 'wait2', 4.6) },
  { id: 'chocks', jersey: 'blue', label: '3', u: 13.5, v: -11.2, rest: 'shift', script: (s) => crouch(s, 'wait', 5.3) },
  { id: 'captain', jersey: 'brown', label: 'LINE', u: 7.5, v: -11.8, rest: 'arms', script: (s) => crouch(s, 'arms', 5.5) },
]
const crouch = (s, calm, from) => [[-99, calm, { loop: 1 }], [from, 'brace', { loop: 1 }], [s.t0 + 1.9 + from * 0.1, calm, { loop: 1 }]]

// ------------------------------------------------------------------ everybody else
// Places around a parked F/A-18F: metres ahead of its origin and to its left.
const AROUND = [
  [13.4, 0.7, 'wait'], [7.6, 2.5, 'kneel'], [4.3, 4.6, 'talk'], [7.4, -2.6, 'shift'], [0.6, 6.3, 'hips'], [-8.8, 1.4, 'arms'], [-1.2, -6.4, 'wait2'], [3.6, -5, 'kneel'],
]
const TEAMS = {
  // name: [people, jerseys, lettering]
  aircraft: [14, ['brown', 'green', 'green'], ['LINE', '', '']],
  weapons: [5, ['red'], ['ORDNANCE']],
  fuel: [4, ['purple'], ['FUELS']],
  tow: [7, ['blue', 'blue', 'yellow', 'blue', 'white', 'blue', 'brown'], ['TRACTOR', '5', '2', '6', 'SAFETY', 'TRACTOR', 'LINE']],
  landing: [8, ['yellow', 'green', 'green', 'white', 'white', 'white', 'white', 'green'], ['GEAR', 'GEAR', 'GEAR', '', '', '', '', 'GEAR']],
  crash: [4, ['red'], ['CRASH']],
  lifts: [3, ['blue'], ['E']],
  spare: [3, ['yellow'], ['3', '4', '6']],
}
const CALM = ['wait', 'wait2', 'shift', 'arms', 'hips', 'talk']

// Sample the non-skid surface once, in carrier space. Ignore paint, studs,
// crew shadows, vehicles and moving elevators. Keep the original fallback
// when a different carrier has no matching deck geometry.
function deckSurface(model) {
  model.updateWorldMatrix(true,true)
  const meshes=[]
  model.traverse(m=>{
    if(m.isMesh && /^FlightDeck/.test(m.name) && /^Non-Skid/.test(m.material?.name)) meshes.push(m)
  })
  const ray=new THREE.Raycaster()
  ray.layers.enableAll()
  ray.far=.4
  const samples=[]
  for (const [x,z] of [[62.3,-14.92],[63,-14.12],[61,-13.98]]) {
    ray.set(model.localToWorld(new THREE.Vector3(x,20.2,z)),new THREE.Vector3(0,-1,0).transformDirection(model.matrixWorld))
    const hit=ray.intersectObjects(meshes,false)[0]
    if(hit)samples.push(model.worldToLocal(hit.point).y)
  }
  samples.sort((a,b)=>a-b)
  return samples.length ? samples[Math.floor(samples.length/2)] : 20.02
}

export async function createDeckCrew({ model, supported, flight, machinery, tractors, links, lifts, deck }) {
  const files = await Promise.all([color, normal, surface, tint].map(picture)),
    crew = createCrew(
      { model: await parseModel(body), motion: motion.buffer.slice(motion.byteOffset, motion.byteOffset + motion.byteLength), info, color: files[0], normal: files[1], surface: files[2], tint: files[3] },
      64,
    ),
    group = crew.group
  const DECK = deckSurface(model)
  group.position.y = DECK
  model.add(group)
  group.traverse((o) => {
    o.layers.set(deckLayer)
    if (!o.isMesh) return
    o.castShadow = false
    // Left out of the mesh view and of the lamp depth maps, which cannot bend them.
    o.isShade = true
    o.isPerson = o.name !== 'Crew_Shade' && o.name !== 'Crew_Wands'
  })

  let pairs = []
  let wanted = 60,
    signature = '',
    people = [],
    side = 1,
    cat = 2,
    dirty = true,
    was = 0
  const kept = new Map() // where someone stood before the deck changed

  // ---------------------------------------------------------------- free places
  let solid = []
  const inside = (b, x, z, r) => {
    const dx = x - b.x,
      dz = z - b.z
    return Math.abs(dx * b.c + dz * b.s) < b.a + r && Math.abs(dz * b.c - dx * b.s) < b.b + r
  }
  const blocked = (x, z, r = R) =>
    solid.some((b) => inside(b, x, z, r)) ||
    [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => !supported(x + a * (r + 0.35), z + b * (r + 0.35)))
  // The nearest free place, in rings around the wanted one. ok: a further condition.
  function near(x, z, far = 9, ok = () => true) {
    for (let r = 0; r <= far; r += 0.6)
      for (let i = 0, n = r ? Math.ceil((2 * Math.PI * r) / 0.9) : 1; i < n; i++) {
        const a = (i / n) * 2 * Math.PI + r,
          p = { x: x + Math.cos(a) * r, z: z + Math.sin(a) * r }
        if (!blocked(p.x, p.z) && ok(p) && !people.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.95)) return p
      }
    return null
  }
  const faceTo = (from, to) => Math.atan2(to.x - from.x, to.z - from.z)
  const place = (T, u, v) => ({ x: T.p.x + Math.cos(T.a) * u - Math.sin(T.a) * v, z: T.p.z - Math.sin(T.a) * u - Math.cos(T.a) * v })

  // Nobody waits on a lift, a deflector, the landing area, the catapult in use or on the
  // way of the deck story.
  function obstacles(story) {
    solid = links.obstacles.around({ part: 'low' }).flatMap((o) => o.boxes)
    for (const o of links.obstacles.around({ part: 'high' })) if (/^aircraft/.test(o.label)) solid.push(...o.boxes)
    const T = flight.recovery,
      c = flight.catapults[cat]
    // Catapult 4 lies in the landing area. Nothing lands while it is in use.
    if (cat < 3) solid.push(box(T.p.x, T.p.z, T.a, -70, 150, 15.5))
    solid.push(box(c.p.x, c.p.z, c.a, -10, c.end, AWAY - 0.6 - R))
    solid.push(box(c.p.x, c.p.z, c.a, -34, -9.9, 6.6))
    for (const { box: b } of lifts) solid.push({ x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2, c: 1, s: 0, a: (b.max.x - b.min.x) / 2 + 1.4, b: (b.max.z - b.min.z) / 2 + 1.4 })
    for (const n of [1, 2, 3, 4]) {
      const j = links.obstacles.plates?.[n - 1]
      if (j) solid.push(j)
    }
    if (story) solid.push(...story)
    // Nobody stands under the rotor of an MH-60 that starts, nor on its way out.
    if (flight.mode() === 'helo' || flight.mode() === 'touch') {
      const { p, a } = flight.pad()
      solid.push(box(p.x, p.z, a, -15, 11, 11.5), box(p.x - Math.sin(a) * 14, p.z - Math.cos(a) * 14, a, -14, 60, 9.5))
    }
  }
  // Everything that the aircraft and the tractor of the deck story sweep over.
  function swept(plans) {
    const out = [],
      tug = (x, z, h) => box(x, z, h, -1.9, 1.95, 1.05, 0.7)
    for (const p of [plans.out, plans.back, plans.taxiOut, plans.taxiIn]) {
      const skip = Math.max(1, Math.round((1.6 / p.length) * p.n))
      for (let i = 0; i < p.n; i += skip) {
        out.push(...outline('F18F_folded', 'high', p.x[i], p.z[i], p.heading[i], 1.1))
        if (p.tx) out.push(tug(p.tx[i], p.tz[i], p.th[i]))
      }
    }
    for (const way of Object.values(plans.drive)) way.forEach((p, i) => i % 2 || out.push(tug(p.x, p.z, p.heading)))
    return out
  }

  // ---------------------------------------------------------------- who stands where
  function add(key, p, { jersey, label = '', clip = 'wait', heading = 0, ...more }) {
    people.push({ key, x: p.x, z: p.z, jersey, label, clip, heading, push: { x: 0, z: 0, walk: 0 }, ...more })
  }
  // The living deck: only the launch crew goes to another catapult, all others stay.
  function reseat() {
    const old = people
    settle(null, true)
    people = [...people, ...old.filter((p) => !p.role)].slice(0, wanted)
    crew.clear()
    for (const p of people) p.body = crew.add({ x: p.x, z: p.z, heading: p.heading, jersey: p.jersey, label: p.label, seed: Math.floor(chance(p.key) * 997) })
    pairs = partners(people)
  }
  function settle(plans, crewOnly = false) {
    obstacles(plans && swept(plans))
    people = []
    const c = flight.catapults[cat],
      spot = (u, v) => place(c, u, v)
    // The launch crew works on the side where director and officer find room.
    const room = (s) => LAUNCH.slice(0, 2).reduce((n, r) => n + !blocked(spot(r.u, s * 9.8).x, spot(r.u, s * 9.8).z), 0)
    side = room(1) >= room(-1) ? 1 : -1
    for (const r of LAUNCH) {
      const v = r.v * side,
        // Inside the wing tips only for a task, and never while the catapult fires.
        close = Math.abs(r.v) < AWAY
      let p = spot(r.u, v),
        shift = { u: 0, v: 0 }
      if (!close) {
        const q = near(p.x, p.z, 11)
        if (!q) continue
        p = q
      }
      add('launch ' + r.id, p, { jersey: r.jersey, label: r.label, clip: r.rest, heading: faceTo(p, spot(5, 0)), role: r, shift })
    }
    if (crewOnly) return
    if (wanted > LAUNCH.length) teams(spot)
    if (people.length > wanted) people.length = wanted
    crew.clear()
    people.forEach((p) => {
      let seed = Math.floor(chance(p.key) * 997)
      p.body = crew.add({ x: p.x, z: p.z, heading: p.heading, jersey: p.jersey, label: p.label, seed })
      kept.set(p.key, { x: p.x, z: p.z })
    })
    pairs = partners(people)
  }
  function teams() {
    const rows = links.obstacles.parked(),
      jets = rows.filter((r) => /^F18F/.test(r.kind)).sort((a, b) => chance(a.spot) - chance(b.spot)),
      count = (n) => (wanted >= 60 ? n : Math.round((n * (wanted - LAUNCH.length)) / 48)),
      local = (r, u, v) => ({ x: r.x + Math.cos(r.heading) * u - Math.sin(r.heading) * v, z: r.z - Math.sin(r.heading) * u - Math.cos(r.heading) * v })
    // Small groups at parked aircraft.
    const atJets = (name, first, each) => {
      const [n, jerseys, labels] = TEAMS[name]
      let k = 0
      for (let j = 0; j < jets.length && k < count(n); j++) {
        const r = jets[(first + j) % jets.length],
          from = Math.floor(chance(name + r.spot) * AROUND.length)
        for (let i = 0, m = 0; i < AROUND.length && m < each && k < count(n); i++) {
          const [u, v, clip] = AROUND[(from + i * 3) % AROUND.length],
            p = local(r, u, v)
          if (blocked(p.x, p.z) || people.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 1)) continue
          add(`${name} ${k}`, p, { jersey: jerseys[k % jerseys.length], label: labels[k % labels.length], clip, heading: faceTo(p, local(r, u > 10 ? 0 : clamp(u, -6, 6), 0)) })
          m++
          k++
        }
      }
      return k
    }
    atJets('aircraft', 0, 2)
    atJets('weapons', 5, 3)
    atJets('fuel', 9, 2)
    // Groups at fixed places. at: the wanted place, look: what they face.
    const T = flight.recovery,
      crowd = (name, at, look, far = 14) => {
        const [n, jerseys, labels] = TEAMS[name]
        for (let k = 0; k < count(n); k++) {
          const w = at(k),
            p = w && near(w.x, w.z, far)
          if (!p) continue
          const l = look(k, p)
          add(`${name} ${k}`, p, { jersey: jerseys[k % jerseys.length], label: labels[k % labels.length], clip: CALM[Math.floor(chance(name + k) * CALM.length)], heading: l ? faceTo(p, l) : chance(name + k + 'h') * 2 * Math.PI })
        }
      },
      line = (u, v) => place(T, u, v),
      // Behind the foul lines: arresting gear crew to starboard, landing officers to port.
      gear = [[28, -17.4], [44, -17.2], [47, -18.4], [-26, 17.5], [-24, 18.3], [-28, 18.2], [-22, 17.4], [92, -17.2]]
    crowd('landing', (k) => line(...gear[k]), (k, p) => (k > 2 && k < 7 ? line(-160, 0) : line(gear[k][0] - 20, 0)))
    const island = links.obstacles.around({ part: 'low' }).find((o) => o.label === 'the island').boxes[0]
    crowd('crash', (k) => ({ x: island.x + island.a + 3 + (k % 2) * 1.5, z: island.z - island.b * 0.4 + (k >> 1) * 1.6 }), (k, p) => ({ x: island.x + island.a + 3.8, z: island.z - island.b * 0.4 + 0.8 }))
    crowd('lifts', (k) => {
      const b = lifts[k]?.box
      return b && { x: lerp(b.min.x, b.max.x, 0.12), z: b.min.z + b.max.z > 0 ? b.min.z - 2 : b.max.z + 2 }
    }, (k) => { const b = lifts[k].box; return { x: (b.min.x + b.max.x) / 2, z: (b.min.z + b.max.z) / 2 } })
    const tugs = tractors.list
    crowd('tow', (k) => { const t = tugs[Math.floor((k * tugs.length) / 7)]; return { x: t.home.x + Math.sin(t.heading) * 2.1 * (k % 2 ? 1 : -1), z: t.home.z + Math.cos(t.heading) * 2.1 * (k % 2 ? 1 : -1) } }, (k, p) => { const t = tugs[Math.floor((k * tugs.length) / 7)]; return { x: t.home.x, z: t.home.z } })
    crowd('spare', (k) => [{ x: 118, z: -6 }, { x: 172, z: 14 }, { x: 246, z: 9 }][k], () => null, 20)
    walkers()
  }
  // Some of them are on an errand: to another place and back, for as long as one looks.
  function walkers() {
    let n = 0
    for (const p of people) {
      if (n >= Math.round(wanted / 7)) break
      if (p.role || chance(p.key + 'walk') > 0.42) continue
      for (let i = 0; i < 14; i++) {
        const a = chance(p.key + i) * 2 * Math.PI,
          d = 9 + chance(p.key + i + 'd') * 22,
          steps = Math.ceil(d / 0.5)
        let ok = true
        for (let k = 1; k <= steps && ok; k++) ok = !blocked(p.x + (Math.sin(a) * d * k) / steps, p.z + (Math.cos(a) * d * k) / steps, 0.6)
        if (!ok || people.some((q) => q !== p && Math.abs((q.x - p.x) * Math.cos(a) - (q.z - p.z) * Math.sin(a)) < 0.7 && Math.abs((q.x - p.x) * Math.sin(a) + (q.z - p.z) * Math.cos(a) - d / 2) < d / 2 + 0.7)) continue
        p.errand = { a, d, wait: 6 + chance(p.key + 'w') * 12, phase: chance(p.key + 'p') * 60 }
        n++
        break
      }
    }
  }

  // ---------------------------------------------------------------- motion
  const loopAt = (p, t) => t * p.body.pace + p.body.phase
  const clipTime = (p, row, k, clock) => (row[2]?.loop ? loopAt(p, clock) : (row[2]?.from || 0) + Math.max(0, k) * (row[2]?.rate || 1))
  // The script of one person with every walk planned, from the place where they stand now.
  const launchTiming = () => flight.solve(flight.mode() === 'hawk' ? 'hawk' : 'launch').sum
  function plot(p) {
    const c = flight.catapults[cat],
      r = p.role,
      sum = launchTiming(),
      key = `${cat} ${side} ${sum.t0} ${p.x.toFixed(2)} ${p.z.toFixed(2)}`
    if (p.plot?.key === key) return p.plot
    const rows = r.script(sum).filter((x, i, a) => i === 0 || x[0] > a[i - 1][0]),
      facing = (q) => (r.face === 0 ? faceTo({ x: 0, z: 0 }, dir(c, 0, -side)) : faceTo(q, place(c, r.id === 'holdback' ? 6.1 : 4.5, 0)))
    let at = { x: p.x, z: p.z }
    const list = rows.map((row, i) => {
      const o = { from: { ...at, heading: facing(at) } }
      if (!row[2]?.to) return o
      at = place(c, row[2].to[0], row[2].to[1] * side)
      const until = (rows[i + 1]?.[0] ?? row[0] + 9) - row[0],
        walk = (hurry) => planWalk(crew.rig, {
          from: o.from,
          to: { ...at, heading: facing(at) },
          gait: row[1],
          hurry,
          size: p.body,
          before: { clip: rows[i - 1][1], time: clipTime(p, rows[i - 1], row[0] - rows[i - 1][0], 0) },
          after: { clip: rows[i + 1][1], time: clipTime(p, rows[i + 1], 0, 0) },
        })
      o.plan = walk(1)
      if (o.plan.T > until) o.plan = walk(Math.min(1.3, o.plan.T / until))
      return o
    })
    return (p.plot = { key, rows, list })
  }
  const clear = (b) => {
    b.clipB = b.over = b.steps = null
    b.mix = b.overMix = 0
  }
  // Yellow shirts signal with lit wands in the dark, or when the panel says so.
  let wandsUp = false
  function launchPose(p, s, clock) {
    const { rows, list } = plot(p),
      b = p.body,
      mirror = (clip) => (side < 0 && ['tension', 'launch'].includes(clip) ? clip + 'R' : wandsUp && info.clips[clip + 'W'] ? clip + 'W' : clip)
    let i = 0
    while (i + 1 < rows.length && rows[i + 1][0] <= s) i++
    clear(b)
    // A walk that takes longer than planned goes on into the next row.
    const w = list[i].plan ? i : i && list[i - 1].plan && s - rows[i - 1][0] < list[i - 1].plan.T ? i - 1 : -1
    if (w >= 0) {
      list[w].plan.pose(b, s - rows[w][0], clipTime(p, rows[w - 1], s - rows[w - 1][0], clock), clipTime(p, rows[w + 1], s - rows[w + 1][0], clock))
      b.clip = mirror(b.clip)
      if (b.clipB) b.clipB = mirror(b.clipB)
      return
    }
    const q = list[i].from,
      k = (s - rows[i][0]) / BLEND(rows[i][1])
    b.at.set(q.x, 0, q.z)
    b.heading = q.heading
    b.clip = mirror(rows[i][1])
    b.time = clipTime(p, rows[i], s - rows[i][0], clock)
    if (i && k < 1 && !list[i - 1].plan) {
      b.clipB = b.clip
      b.timeB = b.time
      b.clip = mirror(rows[i - 1][1])
      b.time = clipTime(p, rows[i - 1], s - rows[i - 1][0], clock)
      b.mix = smoothstep(k, 0, 1)
    }
  }
  const dir = (c, u, v) => ({ x: Math.cos(c.a) * u - Math.sin(c.a) * v, z: -Math.sin(c.a) * u - Math.cos(c.a) * v })
  // Standing people change their pose now and then.
  function rest(p, clock) {
    const b = p.body
    clear(b)
    b.at.set(p.x, 0, p.z)
    b.heading = p.heading
    b.clip = p.clip
    b.time = loopAt(p, clock)
    if (!CALM.includes(p.clip)) return
    const long = 13 + 11 * chance(p.key + 'long'),
      x = clock / long + chance(p.key + 'turn') * 40,
      n = Math.floor(x),
      pick = (i) => (i % 2 ? CALM[Math.floor(chance(p.key + 'rest' + (((i % 14) + 14) % 14)) * (CALM.length - 1))] : p.clip),
      k = (x - n) * long / 1.3
    b.clip = pick(n)
    if (k < 1 && pick(n - 1) !== b.clip) {
      b.clipB = b.clip
      b.timeB = b.time
      b.clip = pick(n - 1)
      b.mix = smoothstep(k, 0, 1)
    }
  }
  // To another place and back again, with a wait at both ends.
  function errand(p, clock) {
    const e = p.errand,
      b = p.body
    if (!e.go) {
      const stand = { clip: p.clip === 'kneel' ? 'shift' : p.clip, time: b.phase },
        home = { x: p.x, z: p.z, heading: p.heading },
        away = { x: p.x + Math.sin(e.a) * e.d, z: p.z + Math.cos(e.a) * e.d, heading: e.a + (chance(p.key + 'end') - 0.5) * 1.6 },
        walk = (from, to) => planWalk(crew.rig, { from, to, size: b, before: stand, after: stand })
      e.go = walk(home, away)
      e.back = walk(away, home)
    }
    const { go, back, wait } = e,
      round = go.T + back.T + 2 * wait,
      s = (((clock + e.phase) % round) + round) % round,
      first = s < wait + go.T,
      time = loopAt(p, clock)
    clear(b)
    ;(first ? go : back).pose(b, first ? s - wait : s - 2 * wait - go.T, time, time)
  }

  // Step aside for a tractor or a towed aircraft that comes close, and go back after.
  const hull = []
  function movers(live) {
    hull.length = 0
    if (live) return hull.push(...live.hulls())
    for (const t of tractors.list) if (Math.hypot(t.x - t.home.x, t.z - t.home.z) > 0.3) hull.push(box(t.x, t.z, t.heading, t.back, TUG.front, TUG.half, 1))
    const load = links.tow?.load()
    if (load) hull.push(...outline('F18F_folded', 'high', load.x, load.z, load.heading, 1))
    return hull.length
  }
  function dodge(p, dt) {
    const o = p.push,
      b = p.body
    let gx = 0,
      gz = 0
    for (const h of hull)
      for (let i = 0; i < 2; i++) {
        const dx = b.at.x + gx - h.x,
          dz = b.at.z + gz - h.z,
          u = dx * h.c + dz * h.s,
          v = dz * h.c - dx * h.s,
          eu = h.a + R - Math.abs(u),
          ev = h.b + R - Math.abs(v)
        if (eu <= 0 || ev <= 0) break
        // Out over the nearer long side.
        const w = Math.sign(v || 1) * ev
        gx -= h.s * w
        gz += h.c * w
      }
    // Speed up and slow down softly, no faster than a quick walk.
    const w = 5,
      step = Math.min(dt, 0.05)
    for (let left = dt; left > 1e-6; left -= step) {
      const h = Math.min(step, left)
      for (const [k, to] of [['x', gx], ['z', gz]]) o['v' + k] = (o['v' + k] || 0) + h * (w * w * (to - o[k]) - 2 * w * (o['v' + k] || 0))
      const v = Math.hypot(o.vx, o.vz),
        f = v > 2.1 ? 2.1 / v : 1
      o.x += (o.vx *= f) * h
      o.z += (o.vz *= f) * h
    }
    const v = dt ? Math.hypot(o.vx || 0, o.vz || 0) : 0,
      want = dt ? smoothstep(v, 0.08, 0.7) : o.walk
    o.walk += clamp(want - o.walk, -dt * 4, dt * 4)
    if (Math.abs(o.x) + Math.abs(o.z) < 1e-3 && v < 1e-3 && o.walk < 0.01) return void (o.x = o.z = o.vx = o.vz = 0)
    b.at.x += o.x
    b.at.z += o.z
    if (o.walk > 0.01 && !b.steps) {
      if (v > 0.2) o.way = o.walk < 0.1 ? Math.atan2(o.vx, o.vz) : (o.way ?? 0) + turn(Math.atan2(o.vx, o.vz) - (o.way ?? 0)) * Math.min(1, dt * 6)
      b.over = 'walk'
      b.overTime = o.time = (o.time || 0) + (dt * Math.max(0.5, v)) / WALK
      b.overMix = o.walk
      b.heading += turn((o.way ?? b.heading) - b.heading) * smoothstep(o.walk, 0, 1)
    }
  }

  // ---------------------------------------------------------------- every frame
  const eye = new THREE.Vector3(),
    cockpit = new THREE.Vector3(), gearPoint = new THREE.Vector3(),
    jetAt = new THREE.Vector3(),
    light = new THREE.Vector3(),
    Q = new THREE.Quaternion()
  /** clock: seconds on deck. script: second of the launch, or null. jet: its root while something happens. */
  function update({ clock, dt, script, watch, plans, live = null, night, storm, wands: lit = night > 0.4 }) {
    wandsUp = lit
    group.visible = wanted > 0
    if (!wanted) return
    const mark = [wanted, cat, deck(), !!plans, (flight.mode() === 'helo' || flight.mode() === 'touch') && flight.settings.helo.type, links.obstacles.parked().map((r) => (r.spot === links.tow?.load()?.spot ? r.spot : `${r.spot}${r.x.toFixed(1)},${r.z.toFixed(1)},${r.dy.toFixed(0)}`)).join()].join('|')
    if (live && !dirty && signature.startsWith('live')) {
      if (signature !== 'live' + cat) {
        signature = 'live' + cat
        reseat()
      }
    } else if (dirty || mark !== signature) {
      dirty = false
      signature = live ? 'live' + cat : mark
      settle(plans)
    }
    const busy = movers(live)
    let axle = null
    if (watch) {
      jetAt.copy(watch.position)
      // Match the pilot camera in aircraft coordinates. Apply the root
      // transform once per frame and keep all gaze calculations ship-local.
      const subject = flight.subject()
      cockpit.set(...(subject.sight?.pilot || [6.42,3.05,0])).applyQuaternion(watch.quaternion).add(jetAt)
      if(subject.axle) axle = gearPoint.copy(subject.axle)
      else gearPoint.set(6.1,.26,0)
      gearPoint.applyQuaternion(watch.quaternion).add(jetAt)
    }
    const release = script == null ? null : script - launchTiming().t0
    for (const p of people) {
      const b = p.body
      b.wands = !!lit && p.role?.id === 'director'
      if (p.role && script != null) launchPose(p, script, clock)
      else if (p.errand) errand(p, clock)
      else rest(p, clock)
      if (busy || p.push.walk > 0.01 || p.push.x || p.push.z || p.push.vx || p.push.vz) dodge(p, dt)
      // Heads: a glance around, or at the aircraft that everyone is waiting for.
      // free: how much the motion leaves to the head. It follows the blend, so the head never jumps.
      const s = clock * 0.23 + b.phase,
        mixed = (f) => lerp(lerp(f(b.clip), f(b.clipB || b.clip), b.mix), b.over ? f(b.over) : 0, b.over ? b.overMix : 0),
        calm = mixed((c) => (CALM.includes(c) || c === 'walk' ? 1 : c === 'jog' ? 0.25 : 0)),
        free = mixed((c) => (CALM.includes(c) || ['walk', 'brace', 'thumb'].includes(c) ? 1 : c === 'jog' ? 0.5 : 0))
      let watching = 0
      let yaw = calm * Math.sin(s * 2.1) * Math.sin(s * 0.83 + 1) * 0.7,
        pitch = calm * Math.sin(s * 1.6) * 0.06
      // While signalling, keep arms on their authored path. Only the
      // neck tracks the cockpit. The technician looks down at the gear.
      const pilot = p.role?.id === 'director' && script != null
      const tech = p.role?.id === 'holdback' && script != null
      const signal = pilot ? mixed(c => ['come','comeW','stop','tension','tensionR'].includes(c) ? 1 : 0) : 0
      const inspecting = tech ? mixed(c => c === 'kneel' ? 1 : 0) : 0
      b.touch = tech && b.clip === 'kneel' && !b.steps && !b.over
        ? wheelContact(b,axle,DECK,inspecting) : null
      b.headOnly = Math.max(signal, inspecting)
      if (watch && (free || signal || inspecting)) {
        const target = tech ? gearPoint : pilot ? cockpit : jetAt,
          dx = target.x - b.at.x,
          dz = target.z - b.at.z,
          far = Math.hypot(dx, dz),
          rel = turn(Math.atan2(dx, dz) - b.heading),
          // Most look, a few keep working. Nobody turns the head past the shoulder.
          k = (1 - smoothstep(Math.abs(rel), 1.5, 2.1)) * (1 - smoothstep(far, 260, 420)) * (p.role || chance(p.key + 'look') < 0.72 ? 1 : 0) * Math.min(1, free + signal + inspecting)
        watching = k
        yaw = lerp(yaw, clamp(rel, -1.15, 1.15), k)
        const eye = (1.60 - inspecting * .76) * b.tall
        const height = target.y + (target === jetAt ? 1.8 : 0) - DECK - eye
        pitch = lerp(pitch, clamp(-Math.atan2(height, far), -.48, .32), k)
      }
      b.busy = Math.max(watching, 1-calm, b.overMix || 0)
      b.yaw = yaw
      b.pitch = pitch
      react(b, clock, p.role ? release : null, calm, mixed(c => c === 'brace' ? 1 : 0), watching)
    }
    for(const [a,b,phase] of pairs) exchange(a.body,b.body,clock,phase)
    crew.wind.value = 0.55 + 0.75 * storm
    crew.glow.value = lit ? Math.max(0.6, night) : 0
    was = clock
  }
  // The camera is final now, and the picture not drawn yet.
  function draw(renderer, cam, pixels, { dusk, night, storm }) {
    if (!wanted) return
    group.updateWorldMatrix(true, false)
    crew.update(was, cam, pixels)
    light.copy(assets.solar.value).applyQuaternion(group.getWorldQuaternion(Q).invert())
    crew.cast(renderer, cam, light, light.y > 0.02 ? lerp(0.62, 0.5, dusk) * (1 - 0.85 * storm) * (1 - 0.45 * night) : 0)
  }
  const find = (id) => people.find((p) => p.key === 'launch ' + id)
  return {
    update,
    draw,
    group,
    count: (n) => {
      if (n != null) {
        wanted = n
        dirty = true
      }
      return wanted
    },
    catapult(n) {
      cat = n
    },
    // Where a member of the launch crew is, for the cameras: place and direction.
    spot(id) {
      const p = find(id)
      return p && wanted ? { at: p.body.at.clone().setY(DECK), heading: p.body.heading, side } : null
    },
    // For the sounds of people at work.
    places: () => people.map((p) => p.body.at),
    // For the tests.
    state: () => ({
      side,
      people: people.map((p) => ({ key: p.key, jersey: p.jersey, x: p.body.at.x, z: p.body.at.z, heading: p.body.heading, clip: p.body.overMix > 0.5 ? p.body.over : p.body.mix > 0.5 ? p.body.clipB : p.body.clip, yaw: p.body.yaw, level: p.body.level, walks: !!p.errand })),
      blocked: people.filter((p) => !p.role && !p.errand && blocked(p.x, p.z, R - 0.05)).map((p) => p.key),
      pairCount: pairs.length,
      touch: find('holdback')?.body.touch,
      drawn: crew.levels.map((l) => l.count),
      // Places of joints in ship coordinates, [person][joint] = [x, height above the deck, z]
      joints: (names) =>
        crew.people.map((b, n) => {
          crew.rig.solve(n, b)
          const w = Math.cos(b.heading), q = Math.sin(b.heading)
          return names.map((k) => {
            const h = crew.rig.joint(crew.rig.id[k]), x = h[0] * b.wide, z = h[2] * b.wide
            return [b.at.x + w * x + q * z, h[1] * b.tall, b.at.z - q * x + w * z]
          })
        }),
    }),
  }
}
