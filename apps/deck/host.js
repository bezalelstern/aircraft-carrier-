// The flight deck without a picture. It joins the parts that move things in the viewer
// (machinery, tractors, tow bar, obstacles, story) and gives them Map.json in place of
// the ship model. Runs in Node and in a page, many times faster than real time.
// Map.json is measured on the model by tools/deck-map.py.
import { Object3D, Vector3, Quaternion, Euler } from 'three'
import { createMachinery } from '../experience/machinery.js'
import { createTractors } from '../experience/tractors.js'
import { createObstacles } from '../experience/obstacles.js'
import { overlap } from '../experience/shapes.js'
import { createTow } from '../experience/tow.js'
import { createStory, SPOT } from '../experience/story.js'
import { createFlight } from './flight.js'

// The half metre grid of ground.js, stored as runs of empty and solid cells.
export function ground({ cell, x0, z0, nx, nz, runs }) {
  const cells = new Uint8Array(nx * nz)
  let i = 0,
    solid = 0
  for (const n of runs) {
    if (solid) cells.fill(1, i, i + n)
    i += n
    solid ^= 1
  }
  return (x, z) => cells[Math.floor((z - z0) / cell) * nx + Math.floor((x - x0) / cell)] === 1
}

// aircraft: rows of the deck, as in Map.json. Another list is another layout.
export function createDeck(map, { aircraft = map.aircraft } = {}) {
  const onDeck = ground(map.ground),
    // Just enough of a ship model for machinery.js: a node with a place for each part.
    nodes = new Map()
  const node = (name) => {
    if (!nodes.has(name)) nodes.set(name, new Object3D())
    return nodes.get(name)
  }
  node('CVN78_Ford').userData.motions = map.parts
  for (const p of map.parts) node(p.node).position.fromArray(p.rest)
  const machinery = createMachinery({ getObjectByName: node }, () => {}, () => {}),
    at = { x: 0, y: 20.02, z: 0, heading: 0, pitch: 0, bank: 0 },
    flight = createFlight({ map, machinery, at }),
    links = {}
  const inside = (b, x, z, more) => x > b.min[0] - more && x < b.max[0] + more && z > b.min[1] - more && z < b.max[1] + more,
    supported = (x, z) => onDeck(x, z) || links.obstacles?.plate(x, z) || map.lifts.some((l) => machinery.parts[l.id].value < 0.02 && inside(l, x, z, 1.2))
  // Tractors are drawn elsewhere. Here they only need a place.
  const loose = new Map(),
    gear = {
      list: map.tractors.map((t) => ({ id: t.id, position: new Vector3(t.x, t.y, t.z), quaternion: new Quaternion().setFromEuler(new Euler(0, t.heading, 0, 'YXZ')) })),
      loose,
      release(id) {
        if (!loose.has(id)) loose.set(id, new Object3D())
        return loose.get(id)
      },
      restore: (id) => loose.delete(id),
    }
  const tractors = createTractors({ gear, supported, links, changed() {} }),
    tow = (links.tow = createTow({ model: new Object3D(), nose: map.axle, supported, links })),
    rows = aircraft.map((r) => ({ dy: 0, ...r })),
    away = new Set() // spots of aircraft that are in the air
  links.obstacles = createObstacles({
    fixed: map.fixed,
    machinery,
    tractors: () => tractors.list,
    rows: () => rows.filter((r) => !away.has(r.spot)),
  })
  let trailing = null
  const trail = tow.trail
  tow.trail = (bar, raise) => {
    trailing = { ...bar, raise }
    trail(bar, raise)
  }
  const hero = rows.find((r) => r.spot === SPOT),
    home = hero && { x: hero.x, z: hero.z, heading: hero.heading }
  const story =
    hero &&
    createStory({
      flight,
      machinery,
      tractors,
      tow,
      links,
      jet: { axle: map.axle, root: { position: at } },
      supported,
      overlap,
      changed() {},
      moved() {},
      spot: () => ({ ...home }),
      hero(p) {
        if (p) {
          Object.assign(hero, { x: p.x, z: p.z, heading: p.heading })
          away.delete(SPOT)
        } else away.add(SPOT)
      },
      pose(p, v, { tilt }) {
        Object.assign(at, { x: p.x, y: 20.02, z: p.z, heading: p.heading, pitch: tilt, bank: 0 })
      },
    })
  return { map, machinery, flight, tractors, tow, links, supported, rows, away, story, at, bar: () => trailing }
}

// Play the story of a deck and keep what a map needs, every `every` seconds.
// until(state): stop. Returns {frames, log, fault, seconds}.
export function* play(deck, { dt = 0.05, every = 0.25, until = (s) => s.cycle === 2, chunk = 400 } = {}) {
  const { story, machinery, tractors, at } = deck,
    why = story.start()
  if (why) return { frames: [], log: [], fault: why, seconds: 0 }
  const frames = [],
    keep = () => {
      const s = story.state(),
        part = (id) => machinery.parts[id].value
      frames.push({
        t: s.clock,
        state: s.state,
        text: s.text,
        why: s.why || s.note,
        strip: s.strip,
        at: { ...at },
        fold: s.v.wing_fold,
        engines: s.engines,
        attached: s.attached,
        bar: deck.bar() && { ...deck.bar() },
        tractors: tractors.list.map((t) => [t.x, t.z, t.heading]),
        deflectors: [1, 2, 3, 4].map((n) => part('deflector_' + n)),
        shuttles: [1, 2, 3, 4].map((n) => part('shuttle_' + n)),
        wires: [1, 2, 3].map((n) => part('wire_' + n)),
        lifts: deck.map.lifts.map((l) => part(l.id)),
      })
    }
  keep()
  let next = every,
    s = story.state()
  for (let n = 1; !s.fault && !until(s); n++) {
    story.step(dt)
    s = story.state()
    if (s.clock >= next - 1e-9) {
      keep()
      next += every
    }
    if (n % chunk === 0) yield { seconds: s.clock }
  }
  return { frames, log: s.log, asked: s.asked, landed: s.landed, fault: s.fault, seconds: s.clock }
}
export function run(deck, options) {
  const it = play(deck, options)
  for (;;) {
    const { value, done } = it.next()
    if (done) return value
  }
}
