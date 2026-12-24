// What stands on the flight deck, as rectangles in ship coordinates. Tractors and
// towed aircraft test their own rectangles against it. The aircraft outlines were
// measured on the parked models in one metre slices.
import * as THREE from 'three'

// [from, to, half width], metres along the aircraft from its origin.
const FUSELAGE = [
  [-7, -5, 3.7],
  [-5, -3, 2],
  [2, 3, 3.9],
  [3, 6, 1.8],
]
const MH60 = {
  spread: {
    low: [
      [-13, -9, 2.3],
      [-9, -6, 0.6],
      [-6, 4, 2.1],
    ],
    high: [
      [-13, -9, 2.3],
      [-9, 6, 6.8],
    ],
  },
  folded: {
    low: [
      [-10, -6, 3.3],
      [-6, 4, 2.1],
    ],
  },
}
const SHAPES = {
  // low is what a tractor can hit. The nose of an F/A-18F is above it.
  F18F_folded: {
    low: [...FUSELAGE, [-3, 2, 4.8]],
    high: [...FUSELAGE, [-3, 2, 4.8], [6, 11.4, 0.8]],
  },
  F18F_spread: {
    low: [...FUSELAGE, [-3, 2, 6.6]],
    high: [...FUSELAGE, [-3, 2, 6.6], [6, 11.4, 0.8]],
  },
  E2D_folded: {
    low: [
      [-10, 3, 4.6],
      [3, 4, 5.2],
      [4, 5, 3.7],
      [5, 9, 1.1],
    ],
  },
  E2D_spread: {
    low: [
      [-10, 3, 4.6],
      [-2.5, 1.6, 12.4],
      [3, 4, 5.2],
      [4, 5, 3.7],
      [5, 9, 1.1],
    ],
  },
  MH60R_spread: MH60.spread,
  MH60R_folded: MH60.folded,
  MH60S_spread: MH60.spread,
  MH60S_folded: MH60.folded,
}
for (const s of Object.values(SHAPES)) s.high ??= s.low

// A rectangle: centre, unit vector along it, half length, half width.
export function box(x, z, heading, from, to, half, grow = 0) {
  const c = Math.cos(heading),
    s = -Math.sin(heading),
    m = (from + to) / 2
  return {
    x: x + c * m,
    z: z + s * m,
    c,
    s,
    a: (to - from) / 2 + grow,
    b: half + grow,
  }
}
export const outline = (kind, part, x, z, heading, grow) =>
  SHAPES[kind][part].map(([a, b, h]) => box(x, z, heading, a, b, h, grow))
// Separating axis test for two rectangles.
export function overlap(p, q) {
  const dx = q.x - p.x,
    dz = q.z - p.z,
    c = Math.abs(p.c * q.c + p.s * q.s),
    s = Math.abs(p.c * q.s - p.s * q.c)
  return (
    Math.abs(dx * p.c + dz * p.s) < p.a + q.a * c + q.b * s &&
    Math.abs(dz * p.c - dx * p.s) < p.b + q.a * s + q.b * c &&
    Math.abs(dx * q.c + dz * q.s) < q.a + p.a * c + p.b * s &&
    Math.abs(dz * q.c - dx * q.s) < q.b + p.a * s + p.b * c
  )
}

export function createObstacles({ model, machinery, tracks, rows, tractors }) {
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
      return { part, box: flat, label: 'blast deflector ' + n }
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
    for (const t of tractors())
      if (t !== tractor && Math.abs(t.dy - dy) < 1)
        add('tractor ' + t.name, [box(t.x, t.z, t.heading, t.back, 1.85, 0.95)])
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
