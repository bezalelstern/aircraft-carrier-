// The rigged F/A-18F: pose tables, engines and exterior lights. One instance
// serves both the flight sequences and the manual controls.
import * as THREE from 'three'
import { glazing, hardware } from '../../Ocean/aircraft-finish.js'
import { parseModel, DECK } from '../../Ocean/carrier.js'
import { twin } from '../../Ocean/twin.js'
import { hollow, dim } from '../../Ocean/hollow.js'
import { castTogether, moves } from '../../Ocean/caster.js'
import { createBurner } from './burner.js'
import { lamps } from '../../Ocean/lamps.js'
import { pressed } from '../../Ocean/tires.js'
import { board } from '../../Ocean/seated.js'
import active from 'active-jet'
import rig from '../../Aircraft/F18F/Web/F18F-rig.json'

const { clamp, lerp: mix } = THREE.MathUtils,
  V = (...args) => new THREE.Vector3(...args)

// Parked pose of every version of the aircraft: wings folded, struts at 0.8.
export const PARKED = {
  wing_fold: 1,
  main_compress: 0.8,
  nose_compress: 0.8,
}

function halo() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  g.addColorStop(0, 'rgba(255,250,238,1)')
  g.addColorStop(0.08, 'rgba(255,240,214,.85)')
  g.addColorStop(0.25, 'rgba(255,226,180,.22)')
  g.addColorStop(1, 'rgba(255,214,160,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}

// blockers: ship parts that can stand in the jet blast.
// dress: lends the paint of the parked aircraft, see Ocean/jets.js.
export async function createJet(model, badge, blockers, dress = () => {}) {
  const jet = await parseModel(active),
    root = new THREE.Group(),
    node = {},
    own = node,
    { material: rubber, press } = pressed()
  const finished = new Set()
  let nozzle, paint
  dress(jet)
  jet.updateMatrixWorld(true)
  jet.traverse((o) => {
    if (o.isMesh && /Pylons/.test(o.name + o.parent.name)) twin(o.geometry, o.matrixWorld)
  })
  const holes = []
  jet.traverse((o) => {
    if (o.isMesh && !/Glass|Lamp|Tire|HUD/.test(o.material.name) && !/MLG|NLG|Door|Bay/.test(o.name) && hollow(o.geometry, o.matrixWorld)) holes.push(o)
  })
  root.add(jet)
  model.add(root)
  root.visible = false
  root.rotation.order = 'YZX'
  jet.traverse((o) => {
    if (rig.nodes[o.name]) node[o.name] = o
    if (!o.isMesh) return
    o.castShadow = o.receiveShadow = true
    if (o.morphTargetDictionary && rig.nozzle.open in o.morphTargetDictionary)
      (nozzle ??= []).push(o)
    if (o.material.name === 'Tire') o.material = rubber
    const m = o.material
    if (m.name === 'airframe') paint = m
    if (!finished.has(m)) {
      finished.add(m)
      if (m.name === 'Glass') glazing(m)
      if (m.name === 'F18_GearPaint') hardware(m, true)
    }
    if (m.name === 'Glass' || m.name === 'HUD') {
      m.transparent = true
      m.opacity = 0.26
      m.depthWrite = false
      o.castShadow = false
    }
  })

  castTogether(jet, moves(rig))

  const { view: seatView, signal } = board(root)

  // The number of the aircraft that this model stands in for.
  const number = badge(paint)
  for (const o of holes) dim(o.material)

  // Lamps on the nose gear strut, from the lenses of the model: the taxi light and the
  // approach light, which shows the landing officer green, amber or red for a slow,
  // correct or fast approach. A lens and its glare follow the strut.
  const strut = (group, color, size) => {
    const row = rig.lamps.find((l) => l.group === group),
      lens = node[row.node],
      lit = new THREE.MeshBasicMaterial({ color, toneMapped: false }),
      unlit = lens.material,
      glare = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: halo(),
          color,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          toneMapped: false,
        }),
      )
    glare.visible = false
    root.add(glare)
    return { row, lens, lit, unlit, glare, color, size, burning: 0 }
  }
  const taxiLamp = strut('taxi', '#fff3dc', 1),
    approach = {
      slow: strut('slow', '#2cff5a', 0.8),
      onspeed: strut('onspeed', '#ffab30', 0.8),
      fast: strut('fast', '#ff3020', 0.8),
    },
    white = strut('id', '#f4f8ff', 1.3)
  // The beam is always in the scene, at zero when off, so that switching it does not
  // rebuild every material.
  const beam = new THREE.SpotLight('#fff0d6', 0, 75, 17 * (Math.PI / 180), 0.75, 1.7)
  beam.layers.enable(DECK)
  model.add(beam, beam.target)

  // Exterior lights, shared with the parked aircraft
  const lights = lamps()
  root.add(lights.group)
  let lightPose

  root.traverse((o) => o.layers.set(DECK))

  // Pose tables: each control adds its own small rotation and shift to the nodes that it moves
  const qa = new THREE.Quaternion(),
    qb = new THREE.Quaternion(),
    spin = V(0, 0, 1)
  let values = {}
  function pose(p, approval = -Infinity, node = own) {
    // What the sound of its mechanisms follows. A double keeps its own.
    if (node === own) { values = p; signal(approval) }
    for (const n in node) {
      const o = node[n],
        r = rig.nodes[n]
      o.quaternion.fromArray(r.q)
      o.position.fromArray(r.t)
    }
    for (const k in rig.props) {
      const P = rig.props[k],
        x = clamp(((p[k] ?? 0) - P.min) / (P.max - P.min), 0, 1) * (P.n - 1),
        i = Math.min(P.n - 2, Math.floor(x)),
        f = x - i
      for (const n in P.nodes) {
        const o = node[n],
          d = P.nodes[n]
        if (!o) continue
        if (d.q) {
          qa.fromArray(d.q, i * 4)
          qb.fromArray(d.q, i * 4 + 4)
          qa.set(
            mix(qa.x, qb.x, f),
            mix(qa.y, qb.y, f),
            mix(qa.z, qb.z, f),
            mix(qa.w, qb.w, f),
          ).normalize()
          o.quaternion.multiply(qa)
        }
        if (d.t) {
          o.position.x += mix(d.t[i * 3], d.t[i * 3 + 3], f)
          o.position.y += mix(d.t[i * 3 + 1], d.t[i * 3 + 4], f)
          o.position.z += mix(d.t[i * 3 + 2], d.t[i * 3 + 5], f)
        }
      }
    }
    for (const n in node)
      if (/Wheel/.test(n))
        node[n].quaternion.multiply(
          qa.setFromAxisAngle(
            spin,
            /NLG/.test(n)
              ? -(p.roll_nose ?? p.roll_m ?? 0) / 0.27
              : -(p.roll_m || 0) / 0.385,
          ),
        )
  }

  const burner = createBurner({ model, root, body: jet, nozzle: rig.nozzle, blockers })
  // Port and starboard engine: ab 0..1, throttle idle 0 to military power 1, kick is
  // the flash of the light-off. Nozzle: closed at military power, open otherwise.
  function engines(list, time, night) {
    const open = (e) =>
        e.ab > 0.004 ? mix(-0.25, 1, Math.sqrt(e.ab)) : 1 - 2 * e.throttle,
      v = (open(list[0]) + open(list[1])) / 2
    for (const o of nozzle || []) {
      o.morphTargetInfluences[o.morphTargetDictionary[rig.nozzle.open]] =
        Math.max(0, v)
      o.morphTargetInfluences[o.morphTargetDictionary[rig.nozzle.close]] =
        Math.max(0, -v)
    }
    burner.set(
      list.map((e) => ({ ab: e.ab, dry: e.throttle, kick: e.kick || 0 })),
      v,
      time,
      night,
    )
  }
  // on: 0..1. env comes from the renderer: dusk, storm and drawn pixel height.
  function light(on, spread, env, fov, time, active = true, groups) {
    if (lightPose !== spread + '/' + active) {
      lightPose = spread + '/' + active
      lights.show([{ matrix: new THREE.Matrix4(), spread, active }])
      lights.group.traverse((o) => o.layers.set(DECK))
    }
    lights.update(
      on,
      Math.max(env.dusk, 0.75 * env.storm),
      time,
      env.pixels / (2 * Math.tan((fov * Math.PI) / 360)),
      env.storm,
      groups,
    )
  }

  // Call these after pose(), with the model in place.
  const source = V(),
    ahead = V(),
    eye = V(),
    local = new THREE.Matrix4()
  pose({})
  root.updateWorldMatrix(true, true)
  for (const l of [taxiLamp, white, ...Object.values(approach)]) {
    l.back = l.lens.matrixWorld.clone().invert().multiply(root.matrixWorld)
    l.p0 = V(...l.row.p)
    l.n0 = V(...l.row.n)
  }
  // Leaves the place and direction of the lamp in source and ahead.
  function burn(l, on, dt, dark, cam) {
    l.burning = clamp(l.burning + (on ? dt / 0.12 : -dt / 0.35), 0, 1)
    l.lens.material = l.burning > 0.02 ? l.lit : l.unlit
    l.lit.color.set(l.color).multiplyScalar(l.burning)
    l.glare.visible = l.burning > 0.02
    if (!l.glare.visible) return
    // From the aircraft's frame at rest to the strut where it is now.
    root.updateWorldMatrix(true, true)
    local.copy(root.matrixWorld).invert().multiply(l.lens.matrixWorld).multiply(l.back)
    source.copy(l.p0).applyMatrix4(local)
    ahead.copy(l.n0).transformDirection(local)
    l.glare.position.copy(source).addScaledVector(ahead, 0.06)
    eye.copy(cam.position)
    root.worldToLocal(eye).sub(source)
    // From far away a lamp is a point of constant size, not a shrinking patch.
    const far = eye.length()
    eye.normalize()
    const facing = Math.max(0, eye.dot(ahead))
    l.glare.scale.setScalar(
      l.size * (0.35 + 1.5 * facing ** 6 * (0.55 + 0.45 * dark)) * Math.max(1, far / 90),
    )
    l.glare.material.opacity =
      l.burning * (0.12 + 0.88 * facing ** 3) * (0.5 + 0.5 * dark)
  }
  function taxi(on, dt, env, cam) {
    const dark = Math.max(env.dusk, 0.75 * env.storm)
    burn(taxiLamp, on, dt, dark, cam)
    beam.intensity = taxiLamp.burning * (70 + 190 * dark)
    if (!taxiLamp.glare.visible) return
    root.updateMatrix()
    beam.position.copy(source).applyMatrix4(root.matrix)
    // The lamp points a little down, so that it lights the deck.
    ahead.y -= 0.085
    beam.target.position
      .copy(source)
      .addScaledVector(ahead, 20)
      .applyMatrix4(root.matrix)
  }
  // which: 'slow', 'onspeed', 'fast' or nothing
  function indexer(which, dt, env, cam) {
    const dark = Math.max(env.dusk, 0.75 * env.storm)
    for (const k in approach) burn(approach[k], k === which, dt, dark, cam)
  }
  // The white identification strobe, on: lit at this moment.
  const identify = (on, dt, env, cam) => burn(white, on, dt * 4, Math.max(env.dusk, 0.75 * env.storm), cam)
  // The nose axle in the aircraft's frame, in the parked pose.
  pose(PARKED)
  root.updateWorldMatrix(true, true)
  const axle = V()
  for (const n of ['F18_NLG_Wheel_L', 'F18_NLG_Wheel_R'])
    axle.add(root.worldToLocal(node[n].getWorldPosition(V())).multiplyScalar(0.5))

  // Another aircraft of the same model, for a deck where more than one unfolds its wings: the
  // same geometry with its own number and pose. It has no afterburner and no lamps.
  function double() {
    const body = jet.clone(),
      top = new THREE.Group(),
      nodes = {},
      skin = paint.clone(),
      set = badge(skin)
    skin.userData.dims = false
    dim(skin)
    top.rotation.order = 'YZX'
    body.traverse((o) => {
      if (rig.nodes[o.name]) nodes[o.name] = o
      if (o.isMesh && o.material === paint) o.material = skin
    })
    top.add(body)
    board(top, false)
    top.visible = false
    top.traverse((o) => o.layers.set(DECK))
    model.add(top)
    const other = { root: top, number: set, values: {}, pose: (p) => pose((other.values = p), -Infinity, nodes) }
    return other
  }

  const wheels = ['F18_MLG_L_Wheel', 'F18_MLG_R_Wheel', 'F18_NLG_Wheel_L', 'F18_NLG_Wheel_R'].map((n) => node[n])
  if (wheels.some((w) => !w)) throw Error('Missing wheel binding on the active jet')
  return { seatView, get values() { return values }, root, double, wheels, press, beam, glow: halo(), pose, engines, burner, light, taxi, indexer, identify, identified: () => white.burning > 0.5, lit: () => taxiLamp.burning, signal: () => Object.keys(approach).find((k) => approach[k].burning > 0.5) || null, number, axle, count: Object.keys(node).length }
}
