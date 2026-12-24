// Towing an F/A-18F. The bar is fixed to the nose axle, so the nose wheels always
// point along it. The main wheels do not slip sideways. Tractor, bar and aircraft
// are then a tractor with two trailers, which folds up when it is pushed back.
// The angles in turns() and MAX_* keep it from doing that.
import * as THREE from 'three'
import { DECK } from '../../Ocean/carrier.js'
import { outline, box } from './obstacles.js'

const D = Math.PI / 180,
  { clamp } = THREE.MathUtils,
  V = (...args) => new THREE.Vector3(...args)
export const LENGTH = 6 // Nose axle to tractor hook. The Navy bar comes in four lengths
const MAX_STEER = 68 * D, // nose wheels, of 75 degrees
  MAX_HITCH = 72 * D, // between tractor and bar
  WHEEL_TRACK = 1.6
export const TOW_SPEED = 2,
  TOW_REVERSE = 1.2
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// The tow bar: a fork to both ends of the nose axle, a tube, two small wheels and
// a ring for the tractor hook. Drawn along +X from the axle.
function bar() {
  const group = new THREE.Group(),
    paint = new THREE.MeshStandardMaterial({ color: '#c79a1e', roughness: 0.55, metalness: 0.1 }),
    steel = new THREE.MeshStandardMaterial({ color: '#53585c', roughness: 0.4, metalness: 0.8 }),
    rubber = new THREE.MeshStandardMaterial({ color: '#17181a', roughness: 0.9 })
  const tube = (a, b, r, m) => {
    const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 14), m)
    mesh.position.copy(a).add(b).multiplyScalar(0.5)
    mesh.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())
    group.add(mesh)
  }
  for (const s of [-1, 1]) {
    tube(V(0, 0, s * 0.36), V(0, 0, s * 0.2), 0.024, steel)
    tube(V(-0.03, 0, s * 0.36), V(0.5, 0, s * 0.36), 0.032, steel)
    tube(V(0.48, 0, s * 0.36), V(1.25, 0, s * 0.06), 0.034, paint)
    tube(V(2.9, 0, 0), V(2.98, -0.16, s * 0.2), 0.022, steel)
    const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.06, 20), rubber)
    wheel.rotation.x = Math.PI / 2
    wheel.position.set(2.98, -0.17, s * 0.23)
    group.add(wheel)
  }
  tube(V(0.98, 0, -0.17), V(0.98, 0, 0.17), 0.026, paint)
  tube(V(1.15, 0, 0), V(3.4, 0, 0), 0.062, paint)
  tube(V(3.3, 0, 0), V(LENGTH - 0.24, 0, 0), 0.05, paint)
  tube(V(3.3, 0, 0), V(3.42, 0, 0), 0.076, steel)
  tube(V(LENGTH - 0.3, 0, 0), V(LENGTH - 0.07, 0, 0), 0.034, steel)
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.07, 0.02, 10, 24), steel)
  ring.rotation.x = Math.PI / 2
  ring.position.x = LENGTH
  group.add(ring)
  group.traverse((o) => {
    o.layers.set(DECK)
    o.castShadow = o.receiveShadow = true
  })
  group.rotation.order = 'YZX'
  return group
}

// links.obstacles is read when it is needed. nose: {x, y} of the nose axle in the parked aircraft. y is also the bar height.
export function createTow({ model, nose, links, supported }) {
  const mesh = bar()
  mesh.visible = false
  model.add(mesh)
  const W = nose.x
  let load = null
  const front = (a) => [a.x + Math.cos(a.heading) * W, a.z - Math.sin(a.heading) * W]
  const hook = (t) => [t.x + Math.cos(t.heading) * t.hook, t.z - Math.sin(t.heading) * t.hook]

  // aircraft: {spot, kind, x, z, heading, dy}
  function attach(aircraft) {
    load = { ...aircraft, bar: aircraft.heading, lift: 0, roll: 0, nose: 0, speed: 0, tractor: null }
    mesh.visible = true
    draw()
  }
  // Where a tractor has to stand to take the bar.
  function berth(aircraft, t, ahead = 0) {
    const h = aircraft.heading,
      [x, z] = front(aircraft),
      d = LENGTH - t.hook + ahead
    return { x: x + Math.cos(h) * d, z: z - Math.sin(h) * d, heading: h }
  }
  function detach() {
    load = null
    mesh.visible = false
  }
  // lift 0: the free end lies near the deck. 1: it is on the tractor hook.
  function draw() {
    const [x, z] = front(load),
      end = load.tractor ? 0.35 : 0.14 + 0.21 * load.lift
    mesh.position.set(x, 20 + load.dy + nose.y, z)
    mesh.rotation.set(0, load.bar, Math.asin((end - nose.y) / LENGTH))
  }
  // The bar on its own, on the hook of a tractor. x and z: the end at the aircraft.
  function trail({ x, z, bar }, raise = 1) {
    mesh.visible = true
    mesh.position.set(x, 20 + nose.y, z)
    mesh.rotation.set(0, bar, Math.asin((0.14 + 0.21 * raise - nose.y) / LENGTH))
  }
  const steer = () => (load ? wrap(load.bar - load.heading) : 0)

  // Tractor steering angle for an arrow key. Forward, the arrow sets the angle
  // between tractor and bar. In reverse it says where the tail goes: it sets the
  // angle of the nose wheels, and the driver keeps the bar from folding.
  function turns(t, input, v, lock, axles, rear) {
    if (!load || !v) return input * lock
    const speed = Math.abs(v),
      d = -t.hook - rear, // rear axle to hook
      beta = wrap(t.heading - load.bar),
      delta = steer()
    let ideal, rate
    if (v > 0) {
      ideal = input * 38 * D
      rate = (v * Math.sin(beta)) / LENGTH
    } else {
      const yaw = (v * Math.cos(beta) * Math.sin(delta)) / W
      rate = yaw + speed * 0.4 * (input * 20 * D - delta)
      ideal = Math.asin(clamp((LENGTH * rate) / v, -0.85, 0.85))
      rate = (v * Math.sin(beta)) / LENGTH
    }
    // The hook sits behind the rear axle, so turning the tractor also swings it.
    const omega = (rate + speed * 1.1 * (ideal - beta)) / (1 + (d * Math.cos(beta)) / LENGTH)
    return clamp(Math.atan((omega * axles) / v), -lock, lock)
  }

  // Follow the tractor from its old to its new place. Returns the reason if that
  // is not possible, and then changes nothing.
  function follow(old, t, v) {
    const before = { ...load },
      [x0, z0] = hook(old),
      [x1, z1] = hook(t),
      n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.02))
    for (let i = 1; i <= n; i++) {
      const hx = x0 + ((x1 - x0) * i) / n,
        hz = z0 + ((z1 - z0) * i) / n,
        [fx, fz] = front(load),
        c = Math.cos(load.bar),
        s = -Math.sin(load.bar),
        pull = (hx - fx) * c + (hz - fz) * s - LENGTH,
        d = steer(),
        ahead = pull * Math.cos(d)
      load.x += Math.cos(load.heading) * ahead
      load.z -= Math.sin(load.heading) * ahead
      load.heading += (pull * Math.sin(d)) / W
      load.roll += ahead
      load.nose += pull
      const [gx, gz] = front(load)
      load.bar = Math.atan2(gz - hz, hx - gx)
      // Take up the rounding error of this small step.
      const e = Math.hypot(hx - gx, hz - gz) - LENGTH
      load.x += Math.cos(load.bar) * e
      load.z -= Math.sin(load.bar) * e
    }
    const hitch = (a, b) => Math.abs(wrap(a.heading - b.bar)),
      nosed = (a) => Math.abs(wrap(a.bar - a.heading))
    let note = ''
    if (nosed(load) > MAX_STEER && nosed(load) > nosed(before))
      note = 'nose wheels at their limit. Drive the other way'
    else if (hitch(t, load) > MAX_HITCH && hitch(t, load) > hitch(old, before))
      note = 'tow bar at its limit. Drive the other way'
    else {
      const parts = (a) => outline(a.kind, 'high', a.x, a.z, a.heading, 0.15),
        world = { part: 'high', dy: load.dy, spot: load.spot, tractor: load.tractor }
      note = links.obstacles.entered(links.obstacles.hits(parts(before), world), links.obstacles.hits(parts(load), world))
      const wheels = (a) => {
        const c = Math.cos(a.heading),
          s = Math.sin(a.heading)
        return [front(a), ...[-WHEEL_TRACK, WHEEL_TRACK].map((w) => [a.x - s * w, a.z - c * w])]
      }
      if (!note && wheels(load).some(([x, z]) => !supported(x, z))) note = 'deck edge or opening'
    }
    if (note) {
      load = before
      return note
    }
    load.speed = v
    draw()
    return ''
  }
  return {
    attach,
    berth,
    detach,
    draw,
    follow,
    steer,
    trail,
    turns,
    load: () => load,
    // The bar lying ahead of the aircraft, for the route of the tractor.
    footprint: (a) => box(a.x, a.z, a.heading, W, W + LENGTH - 0.6, 0.35),
  }
}
