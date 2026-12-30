// Tow tractors. A selected one leaves the instanced set and drives with a simple
// bicycle model, by hand or along a route. It stays on the deck and does not enter
// aircraft, the island or other tractors. This is a visualization, not a handling
// model.
import * as THREE from 'three'
import { DECK as deckLayer } from '../../Ocean/layers.js'
import equipment from '../../Ford/Data/Equipment.json'
import { box, TUG } from './shapes.js'
import { createMap, findRoute } from './route.js'
import { TOW_SPEED, TOW_REVERSE } from './haul.js'

export const FRONT = 0.92,
  REAR = 0.965,
  AXLES = FRONT + REAR,
  LOCK = (equipment.types.tractor.steer_limit * Math.PI) / 180,
  TOP = 4,
  UP = new THREE.Vector3(0, 1, 0),
  AXLE = new THREE.Vector3(0, 0, 1)

export function createTractors({ gear, supported, changed, links }) {
  // links holds obstacles and tow, which are made after the tractors.
  const kind = (id) => equipment.types[equipment.items[id.replace('Tractor_', '')].type]
  const list = gear.list.map((t) => ({
    id: t.id,
    hook: kind(t.id).rear_hook[0],
    back: kind(t.id).rear_hook[0] - 0.29,
    name: t.id.replace('Tractor_', ''),
    home: t.position.clone(),
    heading0: new THREE.Euler().setFromQuaternion(t.quaternion, 'YXZ').y,
    x: t.position.x,
    z: t.position.z,
    heading: 0,
    v: 0,
    steer: 0,
    roll: 0,
    dy: 0,
    moved: false,
    route: null,
  }))
  for (const t of list) t.heading = t.heading0
  const input = { drive: 0, steer: 0 }
  let current = null

  const body = (t, grow = 0) => [box(t.x, t.z, t.heading, t.back, TUG.front, TUG.half, grow)]
  // What would stop a tractor on its way from one place to the next?
  function obstruction(old, t, self) {
    const { obstacles, tow } = links,
      load = tow.load(),
      world = { part: 'low', dy: self.dy, tractor: self, spot: load?.tractor === self ? load.spot : null }
    // Only entering an obstacle is refused, so a tractor parked under a wing can leave.
    const touched = obstacles.hits(body(old), world),
      hit = obstacles.entered(touched, obstacles.hits(body(t), world))
    if (hit) return hit
    const reach = t.v > 0 ? 2 : t.back,
      c = Math.cos(t.heading),
      d = Math.sin(t.heading)
    return [-0.8, 0.8].every((w) => supported(t.x + c * reach - d * w, t.z - d * reach - c * w))
      ? ''
      : [...touched][0] || 'deck edge or opening'
  }

  const q = new THREE.Quaternion(),
    spin = new THREE.Quaternion()
  function place(t) {
    const free = gear.loose.get(t.id)
    if (!free) return
    free.position.set(t.x, t.home.y + t.dy, t.z)
    free.quaternion.setFromAxisAngle(UP, t.heading)
    for (const o of free.children) {
      const wheel = /Wheel_([FR])/.exec(o.name)
      if (wheel) {
        const front = wheel[1] === 'F'
        if (!t.moved) continue
        spin.setFromAxisAngle(AXLE, -t.roll / (front ? 0.4 : 0.37))
        o.quaternion
          .copy(q.setFromAxisAngle(UP, front ? t.steer : 0))
          .multiply(spin)
      } else if (/Chains/.test(o.name)) o.visible = !t.moved
    }
  }
  function release(t) {
    gear.release(t.id).traverse((o) => o.layers.set(deckLayer))
    place(t)
  }
  function select(id) {
    input.drive = input.steer = 0
    if (current && !current.route) current.v = 0
    current = list.find((t) => t.id === id) || null
    if (current) release(current)
    changed()
  }
  // A lift carries whatever stands on it.
  function ride(height) {
    let any = false
    for (const t of list) {
      const dy = height(t.x, t.z)
      if (dy === t.dy) continue
      t.dy = dy
      any = true
      if (dy) release(t)
      else place(t)
      if (!dy && !t.moved && t !== current && !t.route) gear.restore(t.id)
    }
    return any
  }
  function reset(all) {
    for (const t of all ? list : [current]) {
      if (!t) continue
      Object.assign(t, {
        x: t.home.x,
        z: t.home.z,
        heading: t.heading0,
        v: 0,
        steer: 0,
        roll: 0,
        dy: 0,
        moved: false,
        route: null,
      })
      gear.restore(t.id)
    }
    if (all) current = null
    else if (current) release(current)
    changed()
  }
  let note = ''
  // Take t to its next place unless something is in the way.
  function advance(t, v, steer, dt) {
    const heading = t.heading + ((v * dt) / AXLES) * Math.tan(steer),
      mid = (t.heading + heading) / 2,
      next = {
        ...t,
        v,
        steer,
        heading,
        x: t.x - Math.cos(t.heading) * REAR + Math.cos(mid) * v * dt + Math.cos(heading) * REAR,
        z: t.z + Math.sin(t.heading) * REAR - Math.sin(mid) * v * dt - Math.sin(heading) * REAR,
        roll: t.roll + v * dt,
        moved: true,
      }
    const { tow } = links
    let why = obstruction(t, next, t)
    if (!why && tow.load()?.tractor === t) why = tow.follow(t, next, v)
    if (why) return why
    Object.assign(t, next)
    place(t)
    return ''
  }
  function manual(dt) {
    const t = current,
      { tow } = links,
      towing = tow.load()?.tractor === t,
      top = towing ? TOW_SPEED : TOP,
      back = towing ? TOW_REVERSE : TOP / 2,
      want = input.drive * (input.drive < 0 ? back : top),
      rate = (input.drive ? 2 : 4) * (towing ? 0.5 : 1)
    const before = t.steer,
      v = t.v + THREE.MathUtils.clamp(want - t.v, -rate * dt, rate * dt),
      lock = towing
        ? tow.turns(t, input.steer, v || input.drive, LOCK, AXLES, REAR)
        : input.steer * LOCK
    t.steer += THREE.MathUtils.clamp(lock - t.steer, -1.5 * dt, 1.5 * dt)
    t.v = v
    if (Math.abs(t.v) < 1e-3) {
      t.v = 0
      if (towing) tow.load().speed = 0
      if (before === t.steer) return false
      t.moved = true
      place(t)
      return true
    }
    const why = advance(t, t.v, t.steer, dt)
    note = why && 'Stopped: ' + why
    if (!why) return true
    t.v = 0
    if (towing) tow.load().speed = 0
    return false
  }
  // Along a route, at a speed that allows for its ends and its turning points.
  function guided(t, dt) {
    const r = t.route
    let left = 0
    for (let i = r.i; i < r.path.length - 1; i++) {
      left += r.lengths[i]
      if (r.path[i + 2] && r.path[i + 2].dir !== r.path[i + 1].dir) break
    }
    left -= r.s
    const dir = r.path[r.i + 1].dir,
      top = dir > 0 ? TOP : 1.6
    r.v = Math.min(top, r.v + 1.6 * dt, Math.sqrt(2 * 1.4 * Math.max(0, left)) + 0.12)
    let go = r.v * dt
    t.roll += dir * go
    while (go > 0 && r.i < r.path.length - 1) {
      const room = r.lengths[r.i] - r.s
      if (go < room) {
        r.s += go
        go = 0
      } else {
        go -= room
        r.s = 0
        r.i++
      }
    }
    if (r.i >= r.path.length - 1) {
      const p = r.path.at(-1)
      Object.assign(t, { x: p.x, z: p.z, heading: p.heading, v: 0, route: null })
      place(t)
      r.done(t)
      return
    }
    const a = r.path[r.i],
      b = r.path[r.i + 1],
      k = r.s / r.lengths[r.i]
    t.x = a.x + (b.x - a.x) * k
    t.z = a.z + (b.z - a.z) * k
    t.heading = a.heading + (b.heading - a.heading) * k
    t.steer += THREE.MathUtils.clamp(b.steer - t.steer, -1.5 * dt, 1.5 * dt)
    t.v = b.dir * r.v
    place(t)
  }
  // Find a route for a tractor. extra: more rectangles to stay out of. from: where it
  // will start, if that is not where it stands now.
  function find(t, goals, extra = [], from = t) {
    const boxes = links.obstacles
        .around({ part: 'low', dy: t.dy, tractor: t })
        .flatMap((o) => o.boxes)
        .concat(extra),
      blocked = createMap(boxes, supported),
      vehicle = { rear: REAR, axles: AXLES, back: t.back - 0.1, front: 1.95, half: 1.05, lock: LOCK * 0.85 }
    // goals: the last ones are a straight run that follows the search.
    const path = findRoute({ x: from.x, z: from.z, heading: from.heading }, goals[0], blocked, vehicle)
    if (!path) return null
    for (const g of goals.slice(1)) path.push({ ...g, dir: -1, steer: 0 })
    // Keep headings continuous for the interpolation.
    for (let i = 1; i < path.length; i++) {
      const d = path[i].heading - path[i - 1].heading
      path[i].heading = path[i - 1].heading + Math.atan2(Math.sin(d), Math.cos(d))
    }
    return path
  }
  function send(t, goals, extra, done) {
    const path = find(t, goals, extra)
    if (path) drive(t, path, done)
    return !!path
  }
  function drive(t, path, done) {
    release(t)
    t.moved = true
    t.route = {
      path,
      lengths: path.slice(1).map((p, i) => Math.max(1e-3, Math.hypot(p.x - path[i].x, p.z - path[i].z))),
      i: 0,
      s: 0,
      v: 0,
      done,
    }
  }
  // Move a tractor that is led by something else, such as a planned tow.
  function put(t, pose) {
    if (!gear.loose.get(t.id)) release(t)
    Object.assign(t, pose, { moved: true })
    place(t)
  }
  // One tractor back to its parking place, on its chains.
  function home(t) {
    if (t === current) return
    Object.assign(t, { x: t.home.x, z: t.home.z, heading: t.heading0, v: 0, steer: 0, roll: 0, dy: 0, moved: false, route: null })
    gear.restore(t.id)
  }
  function step(dt) {
    if (!dt) return false
    let any = false
    for (const t of list)
      if (t.route) {
        guided(t, dt)
        any = true
      }
    if (current && !current.route && !links.busy?.()) any = manual(dt) || any
    return any
  }
  return {
    copies: gear.copies,
    list,
    input,
    select,
    reset,
    ride,
    step,
    send,
    find,
    drive,
    put,
    home,
    // The model of a tractor that has left the parked set.
    loose: (id) => gear.loose.get(id),
    // Go to the end of a route at once.
    skip(t) {
      const r = t.route
      if (!r) return
      r.i = r.path.length - 1
      const p = r.path.at(-1)
      Object.assign(t, { x: p.x, z: p.z, heading: p.heading, v: 0, steer: 0, route: null })
      place(t)
      r.done(t)
    },
    halt(t) {
      t.route = null
      t.v = 0
    },
    current: () => current,
    note: () => note,
    quiet: () => (note = ''),
  }
}
