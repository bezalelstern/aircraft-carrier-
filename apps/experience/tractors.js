// Tow tractors. A selected one leaves the instanced set and drives with a simple
// bicycle model. It stays on the deck and does not enter aircraft, the island or
// other tractors. This is a visualization, not a handling model.
import * as THREE from 'three'
import { DECK as deckLayer } from '../../Ocean/carrier.js'
import equipment from '../../Ford/Data/Equipment.json'

const FRONT = 0.92,
  REAR = 0.965,
  AXLES = FRONT + REAR,
  LOCK = (equipment.types.tractor.steer_limit * Math.PI) / 180,
  TOP = 4,
  UP = new THREE.Vector3(0, 1, 0),
  AXLE = new THREE.Vector3(0, 0, 1)

export function createTractors({ gear, model, aircraft, supported, changed }) {
  const list = gear.list.map((t) => ({
    id: t.id,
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
  }))
  for (const t of list) t.heading = t.heading0
  const input = { drive: 0, steer: 0 }
  let current = null

  // The island: its own bounding box in ship coordinates.
  const island = new THREE.Box3(),
    inverse = model.matrixWorld.clone().invert()
  model.updateMatrixWorld(true)
  inverse.copy(model.matrixWorld).invert()
  model.getObjectByName('Island').traverse((o) => {
    if (!o.isMesh) return
    o.geometry.computeBoundingBox()
    island.union(
      o.geometry.boundingBox
        .clone()
        .applyMatrix4(inverse.clone().multiply(o.matrixWorld)),
    )
  })
  island.expandByScalar(0.5)

  // Inside the footprint of something solid?
  function blocked(x, z, self) {
    if (
      x > island.min.x &&
      x < island.max.x &&
      z > island.min.z &&
      z < island.max.z
    )
      return 'the island'
    for (const a of aircraft()) {
      const c = Math.cos(a.heading),
        s = Math.sin(a.heading),
        dx = x - a.x,
        dz = z - a.z,
        along = dx * c - dz * s,
        across = dx * s + dz * c
      if (
        along > a.tail &&
        along < a.nose &&
        Math.abs(across) < a.half &&
        Math.abs(a.dy - self.dy) < 1
      )
        return a.label
    }
    for (const t of list)
      if (
        t !== self &&
        Math.abs(t.dy - self.dy) < 1 &&
        Math.hypot(x - t.x, z - t.z) < 3
      )
        return 'tractor ' + t.name
    return null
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
    if (current) current.v = 0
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
      if (!dy && !t.moved && t !== current) gear.restore(t.id)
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
      })
      gear.restore(t.id)
    }
    if (all) current = null
    else if (current) release(current)
    changed()
  }
  let note = ''
  function step(dt) {
    const t = current
    if (!t || !dt) return false
    const lock = input.steer * LOCK,
      want = input.drive * (input.drive < 0 ? TOP / 2 : TOP),
      rate = input.drive ? 2 : 4
    const before = t.steer
    t.steer += THREE.MathUtils.clamp(lock - t.steer, -1.5 * dt, 1.5 * dt)
    t.v += THREE.MathUtils.clamp(want - t.v, -rate * dt, rate * dt)
    if (Math.abs(t.v) < 1e-3) {
      t.v = 0
      if (before !== t.steer) {
        t.moved = true
        place(t)
        return true
      }
      return false
    }
    const c = Math.cos(t.heading),
      s = Math.sin(t.heading),
      heading = t.heading + ((t.v * dt) / AXLES) * Math.tan(t.steer),
      x = t.x - c * REAR + c * t.v * dt + Math.cos(heading) * REAR,
      z = t.z + s * REAR - s * t.v * dt - Math.sin(heading) * REAR,
      reach = t.v > 0 ? 2 : -1.8,
      px = x + Math.cos(heading) * reach,
      pz = z - Math.sin(heading) * reach,
      ox = t.x + c * reach,
      oz = t.z - s * reach
    // Only entering an obstacle is refused, so a tractor parked under a wing can leave.
    const hit = blocked(px, pz, t)
    note =
      hit && hit !== blocked(ox, oz, t)
        ? 'Stopped: ' + hit
        : supported(px, pz)
          ? ''
          : 'Stopped: deck edge or opening'
    if (note) {
      t.v = 0
      return false
    }
    Object.assign(t, { x, z, heading, moved: true, roll: t.roll + t.v * dt })
    place(t)
    return true
  }
  return {
    list,
    input,
    select,
    reset,
    ride,
    step,
    current: () => current,
    note: () => note,
  }
}
