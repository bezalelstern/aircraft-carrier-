// What stands on the flight deck, as rectangles in ship coordinates. Tractors and
// towed aircraft test their own rectangles against it. measure() reads the fixed parts
// from the model. createObstacles() needs numbers only, so the deck map of apps/deck
// uses it without a model.
import * as THREE from 'three'
import { box, outline, overlap, TUG } from './shapes.js'

export { box, outline, overlap }

export function measure({ model, machinery, tracks }) {
  // The island and the blast deflectors, from their own geometry at rest.
  model.updateMatrixWorld(true)
  const inverse = model.matrixWorld.clone().invert(),
    local = new THREE.Matrix4(),
    p = new THREE.Vector3()
  function footprint(node, heading, grow) {
    const c = Math.cos(heading),
      s = -Math.sin(heading),
      lo = [Infinity, Infinity],
      hi = [-Infinity, -Infinity]
    node.traverse((o) => {
      if (!o.isMesh) return
      local.multiplyMatrices(inverse, o.matrixWorld)
      const a = o.geometry.attributes.position
      for (let i = 0; i < a.count; i++) {
        p.fromBufferAttribute(a, i).applyMatrix4(local)
        // Only what an aircraft could touch. A part of the island sits below deck.
        if (p.y < 19.5 || p.y > 26) continue
        for (const [k, v] of [p.x * c + p.z * s, p.z * c - p.x * s].entries()) {
          lo[k] = Math.min(lo[k], v)
          hi[k] = Math.max(hi[k], v)
        }
      }
    })
    const u = (lo[0] + hi[0]) / 2,
      v = (lo[1] + hi[1]) / 2
    return {
      x: u * c - v * s,
      z: u * s + v * c,
      c,
      s,
      a: (hi[0] - lo[0]) / 2 + grow,
      b: (hi[1] - lo[1]) / 2 + grow,
    }
  }
  const island = footprint(model.getObjectByName('Island'), 0, 0.3),
    // Measured lying flat. A raised deflector covers less of the deck.
    deflectors = [1, 2, 3, 4].map((n) => {
      const part = machinery.parts['deflector_' + n],
        value = part.value
      machinery.set(part.id, 0)
      model.updateMatrixWorld(true)
      const flat = footprint(part.node, tracks[n].a, 0.3)
      machinery.set(part.id, value)
      return flat
    })

  // The raised barricade: a wall between its two stanchions.
  const net = machinery.parts.barricade,
    wall = (() => {
      if (!net) return null
      const [a, b] = [net.node, model.getObjectByName(net.links[0].node)].map((o) =>
          o.getWorldPosition(new THREE.Vector3()).applyMatrix4(inverse),
        ),
        w = Math.hypot(b.x - a.x, b.z - a.z)
      return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, c: (b.x - a.x) / w, s: (b.z - a.z) / w, a: w / 2 + 0.6, b: 0.8 }
    })()
  return { island, deflectors, wall }
}

export function createObstacles({ fixed, machinery, rows, tractors, carts = [], tanks = [] }) {
  const { island, wall } = fixed,
    net = machinery.parts.barricade,
    deflectors = fixed.deflectors.map((flat, i) => ({ part: machinery.parts['deflector_' + (i + 1)], box: flat, label: 'blast deflector ' + (i + 1) }))
  // part: 'low' for a tractor, 'high' for an aircraft. dy: height above the deck.
  function around({ part, dy = 0, spot, tractor }) {
    const list = []
    const add = (label, boxes, spot) => list.push({ label, boxes, spot })
    if (!dy) {
      add('the island', [island])
      for (const d of deflectors)
        if (d.part.value > 2) add('raised ' + d.label, [d.box])
    }
    if (!dy && wall && net.value > 2) add('the raised barricade', [wall])
    for (const r of rows())
      if (r.spot !== spot && Math.abs(r.dy - dy) < 1)
        add(r.label, outline(r.kind, part, r.x, r.z, r.heading), r.spot)
    // The weapons carts stand still, low enough for a wing to pass over them.
    if (!dy && part === 'low') for (const c of carts) add('weapons cart ' + c.name, [box(c.x, c.z, c.heading, -1.35, 2.6, 0.62)])
    if (!dy && part === 'low') for (const c of tanks) add('fuel tank ' + c.name, [box(c.x, c.z, c.heading, -2.35, 2.35, 0.42)])
    for (const t of tractors())
      if (t !== tractor && Math.abs(t.dy - dy) < 1)
        add('tractor ' + t.name, [box(t.x, t.z, t.heading, t.back, TUG.front, TUG.half)])
    return list
  }
  // Labels of everything that these rectangles touch.
  function hits(boxes, options) {
    const found = new Set()
    for (const o of around(options))
      if (o.boxes.some((a) => boxes.some((b) => overlap(a, b)))) found.add(o.label)
    return found
  }
  // The first thing in after that was not already touched before.
  const entered = (before, after) => [...after].find((k) => !before.has(k)) || ''
  // A lowered deflector is part of the deck.
  const plate = (x, z) =>
    deflectors.some(({ part, box: b }) => {
      const dx = x - b.x,
        dz = z - b.z
      return (
        part.value <= 2 && Math.abs(dx * b.c + dz * b.s) < b.a && Math.abs(dz * b.c - dx * b.s) < b.b
      )
    })
  return { around, hits, entered, plate, wall, parked: rows, plates: deflectors.map((d) => d.box) }
}
