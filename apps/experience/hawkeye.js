// E-2D Hawkeyes with working wings. One stands in for a parked E-2D as soon as its
// wings are to move, and gives the place back when they are folded again. It uses
// the materials of the parked models, so it adds geometry only.
import * as THREE from 'three'
import { parseModel, DECK } from '../../Ocean/carrier.js'
import file from 'moving-hawkeye'
import rig from '../../Aircraft/AirWing/Web/E2D-rig.json'
import { outline, overlap } from './obstacles.js'

const SECONDS = 14,
  D = Math.PI / 180,
  fold = rig.props.wing_fold

export async function createHawkeyes({ model, squad, free }) {
  const source = await parseModel(file),
    paint = new Map(),
    out = new Map(), // spot -> aircraft
    a = new THREE.Quaternion(),
    b = new THREE.Quaternion(),
    p = new THREE.Vector3(),
    q = new THREE.Vector3()
  squad.group.traverse((o) => {
    if (o.isMesh && o.material.name) paint.set(o.material.name, o.material)
  })
  source.traverse((o) => {
    if (!o.isMesh) return
    o.material = paint.get(o.material.name) || o.material
    o.castShadow = !o.material.transparent
    o.receiveShadow = true
    o.renderOrder = o.material.transparent ? 2 : 0
  })
  source.traverse((o) => o.layers.set(DECK))

  function pose(h) {
    const k = h.value * (fold.n - 1),
      i = Math.min(fold.n - 2, Math.floor(k)),
      f = k - i
    for (const n in fold.nodes) {
      const o = h.node[n],
        d = fold.nodes[n]
      if (d.q)
        o.quaternion.copy(a.fromArray(d.q, i * 4)).slerp(b.fromArray(d.q, i * 4 + 4), f)
      if (d.t)
        o.position.copy(p.fromArray(d.t, i * 3)).lerp(q.fromArray(d.t, i * 3 + 3), f)
    }
  }
  // Is there room for the spread wings at this place?
  const room = (at, spot) => {
    const mine = outline('E2D_spread', 'high', at.x, at.z, at.heading, 0.3)
    return !free(spot).some((o) => o.boxes.some((x) => mine.some((y) => overlap(x, y))))
  }
  // Between parked aircraft there usually is none. Then it uses open deck.
  function place(row, open) {
    const home = { x: row.at.x, z: row.at.z, heading: row.heading * D }
    return [home, ...open].find((s) => room(s, row.spot)) || null
  }
  function toggle(row, open) {
    let h = out.get(row.spot)
    if (h) {
      h.target = h.target ? 0 : 1
      return h
    }
    const at = place(row, open)
    if (!at) return null
    const root = new THREE.Group(),
      body = source.clone(),
      node = {}
    body.traverse((o) => {
      if (rig.nodes[o.name]) node[o.name] = o
      const number = /E2D_Number_(\d+)/.exec(o.name)
      if (number) o.visible = number[1] === row.number
    })
    root.add(body)
    root.position.set(at.x, 20, at.z)
    root.rotation.y = at.heading
    model.add(root)
    h = { root, node, at, value: 1, target: 0, moved: at !== undefined && Math.hypot(at.x - row.at.x, at.z - row.at.z) > 0.01 }
    out.set(row.spot, h)
    pose(h)
    return h
  }
  function home(spot) {
    model.remove(out.get(spot).root)
    out.delete(spot)
  }
  return {
    toggle,
    get: (spot) => out.get(spot),
    clear() {
      const any = out.size > 0
      for (const spot of [...out.keys()]) home(spot)
      return any
    },
    // Returns what changed: '' nothing, 'move' wings moving, 'home' one is parked again.
    step(dt) {
      let what = ''
      for (const [spot, h] of out) {
        if (h.value !== h.target) {
          const s = dt / SECONDS
          h.value = Math.abs(h.target - h.value) <= s ? h.target : h.value + Math.sign(h.target - h.value) * s
          pose(h)
          what ||= 'move'
        }
        if (h.value === 1 && h.target === 1) {
          home(spot)
          what = 'home'
        }
      }
      return what
    },
  }
}
