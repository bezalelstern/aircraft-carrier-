// Things that the directed crew of the film holds: a fuel hose with its coupling and socket, an
// inspection light and a small wrench. Ship coordinates in metres: x forward, y up, z starboard.
// Every prop is a function of what it is told, so a seek shows the same picture.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = (...a) => new T.Vector3(...a), Y = V(0, 1, 0)
const paint = (color, roughness, metalness = 0) => new T.MeshStandardMaterial({ color, roughness, metalness })
const steel = paint('#8d9296', .38, .75), dark = paint('#1b1c1e', .82), rubber = paint('#6a645e', .7), signal = paint('#b98a1c', .55, .1), grey = paint('#5d6468', .5, .4), glass = paint('#2b2118', .06, .6)

// Rows of [geometry, material] in one group, one draw call for each material.
function build(name, rows) {
  const group = new T.Group(), by = new Map()
  for (const [g, m] of rows) by.set(m, [...(by.get(m) ?? []), g.index ? g.toNonIndexed() : g])
  for (const [m, list] of by) {
    const mesh = new T.Mesh(mergeGeometries(list), m)
    mesh.castShadow = mesh.receiveShadow = true
    group.add(mesh)
  }
  group.name = name
  return group
}
// A round bar from a to b.
function bar(a, b, r, r2 = r, sides = 16) {
  const p = V(...a), q = V(...b)
  return new T.CylinderGeometry(r2, r, p.distanceTo(q), sides).applyQuaternion(new T.Quaternion().setFromUnitVectors(Y, q.clone().sub(p).normalize())).translate((p.x + q.x) / 2, (p.y + q.y) / 2, (p.z + q.z) / 2)
}
const disc = (r, tube, z) => new T.TorusGeometry(r, tube, 8, 28).translate(0, 0, z)

export const HOSE = .031 // radius of the hose
// The coupling points along its own +Z into the aircraft. Its face is at z 0. A hand holds the
// bar on each side: across, up and back from the face, and the radius of the bar.
export const HANDLE = { across: .125, back: .125, r: .0155 }
const ELBOW = [0, -.085, -.215] // where the hose begins, and the direction in which it leaves
export const TAIL = V(0, -.86, -.51).normalize()

/** The receptacle in the skin: a dark recess with a ring and three lugs, and its open door. */
export function socket() {
  return build('Fuel_Socket', [
    [new T.CylinderGeometry(.088, .088, .006, 32).rotateX(Math.PI / 2), grey],
    [new T.CylinderGeometry(.056, .056, .008, 28).rotateX(Math.PI / 2).translate(0, 0, -.001), dark],
    [disc(.06, .009, -.006), steel],
    ...[0, 1, 2].map((k) => [new T.BoxGeometry(.022, .014, .014).translate(0, .069, -.008).rotateZ((k * 2 * Math.PI) / 3), steel]),
    // The door hangs open above it on two hinges.
    [new T.BoxGeometry(.2, .15, .006).translate(0, .075, 0).rotateX(.95).translate(0, .11, -.004), grey],
    [bar([-.07, .11, -.006], [.07, .11, -.006], .006), steel],
  ])
}
export function coupling() {
  const { across: a, back: b, r } = HANDLE, rows = [
    [bar([0, 0, 0], [0, 0, -.052], .061), steel],
    [disc(.061, .008, -.012), signal],
    [bar([0, 0, -.05], [0, 0, -.13], .047, .043), grey],
    [disc(.047, .006, -.1), steel],
    // An elbow turns the hose down and out of the way of the chest.
    [bar([0, 0, -.125], [0, -.03, -.175], .042, .04), grey],
    [bar([0, -.026, -.17], ELBOW, .04, .038), grey],
    [bar(ELBOW, V(...ELBOW).addScaledVector(TAIL, .06).toArray(), HOSE + .008), steel],
  ]
  for (const s of [-1, 1]) {
    rows.push([bar([s * a, -.062, -b], [s * a, .062, -b], r), dark])
    for (const y of [-.056, .056]) rows.push([bar([s * a, y, -b], [s * .036, y * .5, -.085], .008), steel])
    for (const y of [-.062, .062]) rows.push([new T.SphereGeometry(r + .002, 12, 8).translate(s * a, y, -b), steel])
  }
  const group = build('Fuel_Coupling', rows)
  group.userData.tail = V(...ELBOW).addScaledVector(TAIL, .05)
  return group
}

// Field glasses. Along +Z away from the eyes, the middle of the body at 0. eyes, chest: that middle
// in the rest pose of a person, dip: how far they point down at the chest. A palm lies on each side:
// half across, low, and along from the middle.
export const GLASSES = { eyes: [0, 1.598, .266], chest: [0, 1.17, .305], dip: .60, half: .070, low: -.004, along: .012 }
export function binoculars() {
  const rows = [[bar([-.034, 0, 0], [.034, 0, 0], .013), dark], [bar([0, 0, -.03], [0, 0, .035], .010), dark], [bar([0, 0, -.045], [0, 0, -.028], .013), grey]]
  for (const s of [-1, 1]) rows.push(
    [bar([s * .034, 0, -.082], [s * .034, 0, -.066], .021, .021, 20), dark], // cup at the eye
    [bar([s * .034, 0, -.068], [s * .034, 0, -.03], .015), grey],
    [new T.BoxGeometry(.050, .046, .062).translate(s * .046, 0, -.004), dark], // the prisms
    [bar([s * .052, 0, .022], [s * .054, 0, .085], .023, .031, 20), dark],
    [disc(.0305, .0035, .086).translate(s * .054, 0, 0), grey],
    [new T.CylinderGeometry(.027, .027, .003, 20).rotateX(Math.PI / 2).translate(s * .054, 0, .082), glass],
  )
  return build('Field_Glasses', rows)
}

/**
 * A hose through points. set(points, length, slack, floor) keeps its length: slack(points, k) pushes
 * the part that lies on the deck aside by k metres until the hose is as long as it should be.
 */
export function hose(rings = 96, sides = 10) {
  const n = rings + 1, m = sides + 1, position = new Float32Array(n * m * 3), normal = new Float32Array(n * m * 3), index = []
  for (let i = 0; i < rings; i++) for (let j = 0; j < sides; j++) { const a = i * m + j; index.push(a, a + m, a + 1, a + 1, a + m, a + m + 1) }
  const g = new T.BufferGeometry()
  g.setIndex(index)
  g.setAttribute('position', new T.BufferAttribute(position, 3).setUsage(T.DynamicDrawUsage))
  g.setAttribute('normal', new T.BufferAttribute(normal, 3).setUsage(T.DynamicDrawUsage))
  const mesh = new T.Mesh(g, rubber)
  mesh.name = 'Fuel_Hose'
  mesh.frustumCulled = false
  mesh.castShadow = mesh.receiveShadow = true
  // The curve as a chain of short pieces that never goes below the floor.
  const M = 200
  function chain(points, floor) {
    const c = new T.CatmullRomCurve3(points, false, 'centripetal'), list = c.getPoints(M), way = [0]
    list.forEach((p, i) => { p.y = Math.max(p.y, floor); if (i) way.push(way[i - 1] + p.distanceTo(list[i - 1])) })
    return { list, way }
  }
  mesh.userData.set = (points, length, slack, floor) => {
    let lo = -.4, hi = 1.6
    for (let i = 0; i < 20; i++) { const k = (lo + hi) / 2; if (chain(slack(points, k), floor).way[M] < length) lo = k; else hi = k }
    const { list, way } = chain(slack(points, (lo + hi) / 2), floor), p = V(), t = V(), u = V(0, 0, 1), v = V()
    const place = (d, o) => { let i = 1; while (i < M && way[i] < d) i++; return o.lerpVectors(list[i - 1], list[i], T.MathUtils.clamp((d - way[i - 1]) / Math.max(1e-6, way[i] - way[i - 1]), 0, 1)) }
    const e = way[M] / rings, a = V(), z = V()
    for (let i = 0; i < n; i++) {
      place(i * e, p)
      t.subVectors(place(Math.min(way[M], (i + .6) * e), z), place(Math.max(0, (i - .6) * e), a)).normalize()
      // Carry the frame along, so the surface never twists.
      u.addScaledVector(t, -u.dot(t)).normalize()
      v.crossVectors(t, u)
      for (let j = 0; j < m; j++) {
        const w = (j / sides) * 2 * Math.PI, x = Math.cos(w), y = Math.sin(w), o = (i * m + j) * 3
        for (const [k, q] of ['x', 'y', 'z'].entries()) { normal[o + k] = u[q] * x + v[q] * y; position[o + k] = p[q] + normal[o + k] * HOSE }
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true
  }
  return mesh
}

/** A right-angle light, held like a stick. The beam leaves along +Z, the hand is at the origin. */
export const TORCH = .017
export function torch() {
  const lens = new T.MeshBasicMaterial({ color: new T.Color(5.5, 5, 4) })
  lens.toneMapped = false
  return build('Inspection_Light', [
    [bar([0, -.075, 0], [0, .062, 0], TORCH), dark],
    [bar([0, .06, -.012], [0, .06, .04], .024, .027), signal],
    [bar([0, .06, .038], [0, .06, .043], .022), lens],
  ])
}
/** A short ratchet: the head turns on +Z at the origin, the handle goes along -Y. */
export const WRENCH = { grip: .155, r: .013 }
export function wrench() {
  return build('Wrench', [
    [bar([0, 0, -.02], [0, 0, .018], .022, .022), steel],
    [bar([0, 0, .016], [0, 0, .05], .016, .015), steel],
    [bar([0, -.015, 0], [0, -.1, 0], .008), steel],
    [bar([0, -.095, 0], [0, -.215, 0], WRENCH.r), dark],
  ])
}
