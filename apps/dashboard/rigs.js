// Moving parts of each kind of model. A rig has items (rows for the panel) and set(id, value).
// Ship: rows of Ford/Data/Motion.json, which every ship GLB since E01 carries.
// Aircraft: the pose tables beside the web models. The logic follows Web/index.html and
// Aircraft/F18F/Viewer/main.js.
import * as THREE from 'three'

const V = (a = [0, 0, 0]) => new THREE.Vector3(...a),
  Q = new THREE.Quaternion(), R = Math.PI / 180,
  clamp = THREE.MathUtils.clamp, mix = THREE.MathUtils.lerp
const words = (s) => { s = s.replace(/_/g, ' '); return s[0].toUpperCase() + s.slice(1) }
const GROUP = { lifts: 'Aircraft lifts', launch: 'Catapults', recovery: 'Recovery gear', defense: 'Weapons and sensors' }
const NAME = { ciws: 'Phalanx', ram: 'RAM', essm: 'ESSM', gun: 'Mk 38' }

export function shipRig(root) {
  const D = {}, get = (n) => root.getObjectByName(n),
    at = (n) => { const o = get(n); return o && { o, p: o.position.clone(), q: o.quaternion.clone() } }
  for (const m of get('CVN78_Ford')?.userData.motions || []) {
    const n = at(m.node)
    if (!n) continue
    D[m.id] = {
      ...m, node: n, dir: V(m.axis), value: 0, want: 0,
      links: (m.links || []).map((l) => ({ ...at(l.node), dir: V(l.axis), angles: l.angles })).filter((l) => l.o),
      wire: m.type === 'wire' && wire(m), net: m.reveal && get(m.reveal),
    }
  }
  // An arresting wire: two rope halves turn and stretch between the deck and the hook.
  function wire(m) {
    const X = V([1, 0, 0]), axis = V(m.axis), ends = m.ends.map(V), mid = ends[0].clone().add(ends[1]).multiplyScalar(0.5), hook = get(m.node), h = V(), d = V()
    const S = [m.port, m.starboard].map((n, i) => {
      const o = get(n), rope = get(n + '_Rope'), end = get(n + '_End'), q = new THREE.Quaternion().setFromUnitVectors(mid.clone().sub(ends[i]).normalize(), X)
      for (const k of [rope, end]) { const g = new THREE.Group(); g.quaternion.copy(q); g.add(...k.children); k.add(g) }
      return { o, rope, end, e: ends[i] }
    })
    return (run) => {
      hook.position.copy(h.copy(mid).addScaledVector(axis, run))
      for (const s of S) {
        d.copy(h).sub(s.e)
        const L = d.length()
        s.o.quaternion.setFromUnitVectors(X, d.divideScalar(L))
        s.rope.scale.set(L / m.half, 1.5, 1.5)
        s.end.position.set(L - m.pendant, 0, 0)
      }
    }
  }
  const turn = (n, dir, deg) => n.o.quaternion.copy(n.q).multiply(Q.setFromAxisAngle(dir, deg * R))
  // Lowest and highest elevation that clears the ship at this train angle.
  function limits(t, a) {
    let i = t.free.findIndex((f) => f[0] >= a - 1e-6)
    if (i < 0) i = t.free.length - 1
    const q = t.free[i], p = t.free[Math.max(0, i - (q[0] - a > 1e-6 ? 1 : 0))], lo = Math.max(p[1], q[1]), hi = Math.min(p[2], q[2])
    return lo <= hi ? [lo, hi] : [hi, hi]
  }
  function pose(d, v) {
    d.value = v = clamp(v, d.min, d.max)
    if (d.wire) d.wire(v)
    else if (d.type === 'slide') d.node.o.position.copy(d.node.p).addScaledVector(d.dir, v)
    else turn(d.node, d.dir, v)
    for (const l of d.links) {
      const f = ((v - d.min) / (d.max - d.min)) * (l.angles.length - 1), i = Math.min(l.angles.length - 2, Math.floor(f))
      turn(l, l.dir, mix(l.angles[i], l.angles[i + 1], f - i))
    }
    d.net?.scale.setScalar(v >= d.reveal_from ? 1 : 0.001)
  }
  function set(id, v) {
    const d = D[id]
    if (!d) return
    if (id.endsWith('_elev')) {
      d.want = v
      const t = D[id.replace('_elev', '_train')]
      pose(d, t?.free ? clamp(v, ...limits(t, t.value)) : v)
    } else {
      pose(d, v)
      if (d.free) { const e = D[id.replace('_train', '_elev')]; if (e) pose(e, clamp(e.want, ...limits(d, d.value))) }
    }
  }
  const label = (id) => {
    const [a, ...b] = id.split('_')
    if (NAME[a]) return `${NAME[a]} ${b.slice(0, -1).join(' ')}, ${b.at(-1) === 'train' ? 'turn' : 'elevate'}`
    return words(id)
  }
  for (const id in D) pose(D[id], clamp(0, D[id].min, D[id].max))
  return {
    set,
    items: Object.values(D).map((d) => ({
      id: d.id, group: GROUP[d.group] || words(d.group), label: label(d.id), min: d.min, max: d.max, value: clamp(0, d.min, d.max),
      unit: d.type === 'turn' ? '°' : ' m', seconds: d.duration, loop: !!d.loop,
    })),
  }
}

const PARTS = {
  gear: ['Landing gear', 'Fold gear', 6], main_compress: ['Landing gear', 'Main struts', 1.2], nose_compress: ['Landing gear', 'Nose strut', 1.2],
  launch_bar: ['Landing gear', 'Launch bar', 1.5], steer: ['Landing gear', 'Nose wheel steering', 2], hook: ['Landing gear', 'Arresting hook', 2],
  canopy: ['Airframe', 'Canopy', 5], wing_fold: ['Airframe', 'Fold wings', 8], rotor_fold: ['Airframe', 'Fold rotor and tail', 10], cone: ['Airframe', 'Blade coning', 2],
  flaps: ['Controls', 'Flaps', 3], pitch: ['Controls', 'Pitch', 2], roll: ['Controls', 'Roll', 2], rudder: ['Controls', 'Rudder', 2], speedbrake: ['Controls', 'Speed brake', 2],
}
export function aircraftRig(root, rig) {
  const node = {}, P = {}, spin = {}, nozzles = []
  root.traverse((o) => {
    if (rig.nodes[o.name]) node[o.name] = o
    if (rig.nozzle && o.morphTargetDictionary && rig.nozzle.open in o.morphTargetDictionary) nozzles.push(o)
  })
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), items = []
  const REST = { main_compress: 0.8, nose_compress: 0.8 }
  for (const k in rig.props) {
    const T = rig.props[k]
    // The nose gear link appears in every table, so look for a part that really is in this file.
    if (!Object.keys(T.nodes).some((n) => node[n])) continue
    const [group, label, seconds] = PARTS[k] || ['Other', words(k), 3]
    P[k] = clamp(REST[k] ?? 0, T.min, T.max)
    items.push({ id: k, group, label, min: T.min, max: T.max, value: P[k], unit: '%', seconds, loop: false })
  }
  for (const n in rig.spin || {}) {
    if (!node[n]) continue
    spin[n] = 0
    // Slowed down, so that the blades can be seen.
    items.push({ id: 'spin:' + n, group: 'Turning parts', label: /_Hub$/.test(n) ? 'Main rotor' : words(n.replace(/^[A-Z0-9]+_/, '').replace(/([a-z])([A-Z])/g, '$1 $2')), min: 0, max: 360, value: 0, unit: '°', seconds: /Dome/.test(n) ? 10 : 2.4, loop: true })
  }
  if (nozzles.length) { P.nozzle = 0; items.push({ id: 'nozzle', group: 'Engines', label: 'Nozzles', min: -1, max: 1, value: 0, unit: '%', seconds: 2, loop: false }) }
  function pose() {
    for (const n in node) { node[n].quaternion.fromArray(rig.nodes[n].q); node[n].position.fromArray(rig.nodes[n].t) }
    for (const k in rig.props) {
      if (!(k in P)) continue
      const T = rig.props[k], x = clamp((P[k] - T.min) / (T.max - T.min), 0, 1) * (T.n - 1), i = Math.min(T.n - 2, Math.floor(x)), f = x - i
      for (const n in T.nodes) {
        const o = node[n], d = T.nodes[n]
        if (!o) continue
        if (d.q) {
          qa.fromArray(d.q, i * 4); qb.fromArray(d.q, i * 4 + 4)
          qa.set(mix(qa.x, qb.x, f), mix(qa.y, qb.y, f), mix(qa.z, qb.z, f), mix(qa.w, qb.w, f)).normalize()
          o.quaternion.multiply(qa)
        }
        if (d.t) { o.position.x += mix(d.t[i * 3], d.t[i * 3 + 3], f); o.position.y += mix(d.t[i * 3 + 1], d.t[i * 3 + 4], f); o.position.z += mix(d.t[i * 3 + 2], d.t[i * 3 + 5], f) }
      }
    }
    for (const n in spin) node[n].quaternion.multiply(Q.setFromAxisAngle(V(rig.spin[n].axis).normalize(), spin[n] * R))
    for (const o of nozzles) {
      o.morphTargetInfluences[o.morphTargetDictionary[rig.nozzle.open]] = Math.max(0, P.nozzle)
      if (rig.nozzle.close in o.morphTargetDictionary) o.morphTargetInfluences[o.morphTargetDictionary[rig.nozzle.close]] = Math.max(0, -P.nozzle)
    }
  }
  pose()
  return {
    items,
    set(id, v) {
      if (id.startsWith('spin:')) { if (!(id.slice(5) in spin)) return; spin[id.slice(5)] = v } else if (id in P) P[id] = v
      else return
      pose()
    },
  }
}

// Nine tractors stand on the deck. The library shows the first one, with its wheels.
export function tractorRig(root) {
  const wheels = []
  root.traverse((o) => {
    const m = /^T(\d+)_(.*)$/.exec(o.name)
    if (!m) return
    if (m[1] !== '1' || m[2] === 'Light') return void (o.visible = false)
    if (/^Wheel_/.test(m[2])) wheels.push({ o, q: o.quaternion.clone(), front: /_F[LR]$/.test(m[2]) })
  })
  const S = { roll: 0, steer: 0 }
  return {
    items: [
      { id: 'roll', group: 'Wheels', label: 'Roll', min: 0, max: 360, value: 0, unit: '°', seconds: 2.5, loop: true },
      { id: 'steer', group: 'Wheels', label: 'Steer', min: -30, max: 30, value: 0, unit: '°', seconds: 2, loop: false },
    ],
    set(id, v) {
      if (!(id in S)) return
      S[id] = v
      for (const w of wheels) {
        w.o.quaternion.copy(w.q)
        if (w.front) w.o.quaternion.multiply(Q.setFromAxisAngle(V([0, 1, 0]), -S.steer * R))
        w.o.quaternion.multiply(Q.setFromAxisAngle(V([0, 0, 1]), -S.roll * R))
      }
    },
  }
}
