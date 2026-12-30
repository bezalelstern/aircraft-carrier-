// The rigged E-2D and MH-60: pose tables, turning propellers and rotors, lights. They use
// the materials of the parked models, so each type adds geometry only.
import * as THREE from 'three'
import { parseModel, DECK } from '../../Ocean/carrier.js'
import { lamps } from '../../Ocean/lamps.js'
import { castTogether, moves } from '../../Ocean/caster.js'
import { pressed, SINK } from '../../Ocean/tires.js'
import { wheelShades } from './contact.js'
import e2dFile from 'moving-hawkeye'
import romeoFile from 'moving-mh60r'
import sierraFile from 'moving-mh60s'
import e2dRig from 'rig-hawkeye'
import romeoRig from 'rig-mh60r'
import sierraRig from 'rig-mh60s'
import parkedLamps from '../../Aircraft/AirWing/Web/AirWing-Lamps.json'

const { clamp, lerp: mix } = THREE.MathUtils,
  V = (...a) => new THREE.Vector3(...a),
  TAU = 2 * Math.PI
// fold: the property that folds this type. sight: where cameras stand, in aircraft axes.
export const TYPES = {
  E2D: {
    name: 'E-2D Hawkeye', file: e2dFile, rig: e2dRig, fold: 'wing_fold', seconds: 14, spool: 9,
    // Lamps of the approach light: metres to starboard, color.
    approach: { slow: [-0.08, '#2cff5a'], onspeed: [0, '#ffab30'], fast: [0.08, '#ff3020'] },
    sight: { pilot: [6.36, 2.71, -0.42], nose: [9.2, 1.7, 0], gear: [4.6, 0.75, 1.5], gearAt: [-0.6, 1.2, 2.6], belly: [-4.5, 0.62, 1.2], tail: [-10.5, 6.6, 2.2], wing: [-3.2, 4.4, 10.4], hook: [-12.6, 1.05, 4.2], chase: 1.35, look: 2.6, prop: [6.9, 3.3, 5.6], propAt: [3.4, 2.7, 2.4] },
  },
  MH60R: {
    name: 'MH-60R Seahawk', file: romeoFile, rig: romeoRig, fold: 'rotor_fold', seconds: 14, spool: 12,
    sight: { pilot: [1.66, 1.98, 0.5], nose: [4.6, 1.2, 0], gear: [3.2, 0.7, 2.6], gearAt: [0, 0.4, 1.2], belly: [-7.5, 0.55, 1.4], tail: [-13.6, 4.6, 1.6], wing: [-4.6, 2.6, 3.4], chase: 1, look: 2.2, prop: [3.6, 5.3, 3.4], propAt: [-1.1, 3.3, 0] },
  },
}
TYPES.MH60S = { ...TYPES.MH60R, name: 'MH-60S Seahawk', file: sierraFile, rig: sierraRig }

// ---------------------------------------------------------------- turning blades
// While the picture is taken a blade sweeps an angle. The disc shows how long it covers
// each point meanwhile, from the outline and paint of the real blades.
const BINS = 48
const pixels = new Map()
// Colour of a texture at uv, linear. Read once per image, at a low size.
function paintAt(map, u, v) {
  let p = pixels.get(map)
  if (!p) {
    const c = document.createElement('canvas'),
      w = (c.width = 1024),
      h = (c.height = 512),
      x = c.getContext('2d', { willReadFrequently: true })
    x.drawImage(map.image, 0, 0, w, h)
    p = { w, h, d: x.getImageData(0, 0, w, h).data }
    pixels.set(map, p)
  }
  const wrap = (a) => a - Math.floor(a),
    i = 4 * (Math.min(p.h - 1, Math.floor(wrap(v) * p.h)) * p.w + Math.min(p.w - 1, Math.floor(wrap(u) * p.w)))
  return [0, 1, 2].map((k) => (p.d[i + k] / 255) ** 2.2)
}
// Half width, height and colour of the blades by radius, and the angle of the first blade.
function measure(meshes, hub, axis, count, radius) {
  const Y = axis.clone().normalize(),
    X = V().crossVectors(Y, Math.abs(Y.y) < 0.9 ? V(0, 1, 0) : V(0, 0, 1)).normalize(),
    Z = V().crossVectors(X, Y),
    bins = Array.from({ length: BINS }, () => ({ n: 0, c: [0, 0, 0], y: 0, w: 0 })),
    inverse = hub.matrixWorld.clone().invert(),
    pts = []
  let sx = 0,
    sy = 0
  for (const m of meshes) {
    const T = inverse.clone().multiply(m.matrixWorld),
      { position: P, uv: U } = m.geometry.attributes,
      I = m.geometry.index
    for (let f = 0; f < I.count; f += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => I.getX(f + k)),
        [A, B, C] = [a, b, c].map((i) => V().fromBufferAttribute(P, i).applyMatrix4(T)),
        area = V().crossVectors(B.clone().sub(A), C.clone().sub(A)).length(),
        n = Math.min(260, 6 + Math.ceil(area * 420))
      for (let k = 0; k < n; k++) {
        let s = ((k + 0.5) / n) ** 0.5,
          t = (k * 0.618034) % 1
        const w = [1 - s, s * (1 - t), s * t],
          p = V().addScaledVector(A, w[0]).addScaledVector(B, w[1]).addScaledVector(C, w[2]),
          x = p.dot(X),
          z = p.dot(Z),
          r = Math.hypot(x, z),
          i = Math.min(BINS - 1, Math.floor((r / radius) * BINS)),
          q = bins[i],
          th = Math.atan2(x, z)
        pts.push([i, th, r])
        sx += Math.cos(count * th) * r
        sy += Math.sin(count * th) * r
        q.n++
        q.y += p.dot(Y)
        paintAt(m.material.map, w[0] * U.getX(a) + w[1] * U.getX(b) + w[2] * U.getX(c), w[0] * U.getY(a) + w[1] * U.getY(b) + w[2] * U.getY(c)).forEach((v, j) => (q.c[j] += v))
      }
    }
  }
  const zero = Math.atan2(sy, sx) / count,
    P = TAU / count
  for (const [i, th, r] of pts) {
    const d = Math.abs(((((th - zero) % P) + 1.5 * P) % P) - 0.5 * P) * r
    bins[i].w = Math.max(bins[i].w, d)
  }
  const data = new Float32Array(BINS * 4)
  let last = null
  bins.forEach((q, i) => {
    if (q.n > 2) last = { c: q.c.map((v) => v / q.n), y: q.y / q.n, w: q.w }
    q.out = last
    data.set(last ? [...last.c, q.n > 2 ? last.w : 0] : [0, 0, 0, 0], i * 4)
  })
  const first = bins.findIndex((q) => q.out)
  return { X, Y, Z, zero, data, first, height: bins.map((q) => (q.out || bins[first].out).y) }
}
function disc(meshes, hub, d) {
  const m = measure(meshes, hub, V(...d.axis), d.count, d.r),
    tex = new THREE.DataTexture(m.data, BINS, 1, THREE.RGBAFormat, THREE.FloatType),
    g = new THREE.BufferGeometry(),
    P = [], N = [], I = [],
    R = 24, A = 72
  tex.magFilter = tex.minFilter = THREE.NearestFilter
  tex.needsUpdate = true
  for (let i = 0; i <= R; i++) {
    const r = d.r * mix(m.first / BINS, 1, i / R),
      y = m.height[Math.min(BINS - 1, Math.floor((r / d.r) * BINS))]
    for (let j = 0; j <= A; j++) {
      const a = (j / A) * TAU
      P.push(Math.sin(a) * r, y, Math.cos(a) * r)
      N.push(0, 1, 0)
      if (i < R && j < A) {
        const k = i * (A + 1) + j
        I.push(k, k + A + 1, k + 1, k + 1, k + A + 1, k + A + 2)
      }
    }
  }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3))
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3))
  g.setIndex(I)
  const uniforms = { blades: { value: tex }, turnedBy: { value: 0 }, sweep: { value: 1 }, lean: { value: V() } },
    material = new THREE.MeshStandardMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, roughness: 0.6 })
  material.userData.dry = true
  material.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, uniforms)
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec2 plane;uniform vec3 lean;')
      // lean.x: coning, y and z: tilt of the disc to the front and to the side
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nplane=position.xz;transformed.y+=lean.x*length(plane)+dot(lean.yz,plane);')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
       varying vec2 plane;uniform sampler2D blades;uniform float turnedBy,sweep;
       const float P=${(TAU / d.count).toFixed(6)};
       // Integral of "covered by a blade" from 0 to x, for blades at 0, P, 2P...
       float sum(float x,float h){float n=floor(x/P),f=x-n*P;return n*2.*h+min(f,h)+max(0.,f-(P-h));}`)
      .replace('#include <map_fragment>', `
       float far=length(plane)/${d.r.toFixed(4)};
       vec4 blade=texture2D(blades,vec2(clamp(far,0.,.999),.5));
       float h=min(blade.a/max(length(plane),.05),P*.5),x=atan(plane.x,plane.y)-turnedBy+40.*P;
       diffuseColor=vec4(blade.rgb,far>1.?0.:clamp(${(d.gain || 1).toFixed(2)}*(sum(x+sweep,h)-sum(x,h))/sweep,0.,1.));`)
  }
  material.customProgramCacheKey = () => 'blades' + d.count + d.r
  const mesh = new THREE.Mesh(g, material),
    B = new THREE.Matrix4().makeBasis(m.X, m.Y, m.Z)
  mesh.quaternion.setFromRotationMatrix(B)
  mesh.renderOrder = 4
  mesh.frustumCulled = false
  mesh.isShade = true
  mesh.visible = false
  mesh.name = 'Blades in motion'
  return {
    mesh,
    set(turns, sweep, lean) {
      uniforms.turnedBy.value = (m.zero + turns * TAU) % TAU
      uniforms.sweep.value = sweep
      if (lean) uniforms.lean.value.copy(lean)
    },
    // A direction in the axes of the parent, as the two tilt values.
    tilt: (x, z) => V(0, x * m.X.x + z * m.X.z, x * m.Z.x + z * m.Z.z),
  }
}

// ---------------------------------------------------------------- one aircraft
export async function createAirwing({ model, squad, glow, beam }) {
  const paint = new Map(),
    sources = {}
  squad.group.traverse((o) => {
    if (o.isMesh && o.material.name) paint.set(o.material.name, o.material)
  })
  async function source(type) {
    if (sources[type]) return sources[type]
    const s = await parseModel(TYPES[type].file)
    s.traverse((o) => {
      o.layers.set(DECK)
      if (!o.isMesh) return
      if (o.material.name !== 'Tire') o.material = paint.get(o.material.name) || o.material
      o.castShadow = !o.material.transparent
      o.receiveShadow = true
      o.renderOrder = o.material.transparent ? 2 : 0
    })
    return (sources[type] = castTogether(s, moves(TYPES[type].rig)))
  }
  for (const type in TYPES) await source(type)

  const qa = new THREE.Quaternion(),
    qb = new THREE.Quaternion(),
    ax = V()
  function craft(type, number) {
    const T = TYPES[type],
      rig = T.rig,
      root = new THREE.Group(),
      body = sources[type].clone(),
      node = {}
    root.name = type + ' ' + number
    root.rotation.order = 'YZX'
    root.add(body)
    const { material: rubber, press } = pressed()
    body.traverse((o) => {
      if (rig.nodes[o.name]) node[o.name] = o
      if (o.isMesh && o.material.name === 'Tire') o.material = rubber
    })
    for (const n in node) {
      const plate = /_Number_(\d+)/.exec(n)
      if (plate) node[n].visible = plate[1] === number
    }
    model.add(root)
    root.updateWorldMatrix(true, true)
    const inner = (n) => {
      const list = []
      node[n].traverse((o) => o.isMesh && list.push(o))
      return list
    }
    // Discs hang beside the part that turns, so that they stand still.
    const discs = rig.discs.map((d) => {
      const hub = node[d.node],
        names = [d.blades].flat(),
        // The eye follows long blades better than a camera does, so they stay a little
        // stronger than their share of the time.
        k = disc(names.flatMap(inner), hub, d.r > 5 ? { ...d, gain: 2.4 } : d),
        holder = new THREE.Group()
      hub.updateMatrix()
      holder.position.copy(hub.position)
      holder.quaternion.copy(hub.quaternion)
      holder.add(k.mesh)
      hub.parent.add(holder)
      holder.traverse((o) => o.layers.set(DECK))
      return { ...k, blades: names.map((n) => node[n]), node: d.node, real: true }
    })
    // Main rotor blades: where each one stands around the mast.
    const cone = rig.props.cone,
      rotor = cone && Object.keys(cone.nodes).map((n) => {
        const p = rig.nodes[n + '_Fold'].t
        return { n, at: Math.atan2(-p[2], p[0]) }
      }),
      poles = Object.entries(node).find(([n]) => /_Poles$/.test(n))?.[1]

    // Windows, tinted for the view from outside. From the seat they would be too dark.
    const panes = []
    body.traverse((o) => o.isMesh && o.material.transparent && panes.push(o))
    const v = {}
    function delta(o, d, P, x) {
      const k = clamp((x - P.min) / (P.max - P.min), 0, 1) * (P.n - 1),
        i = Math.min(P.n - 2, Math.floor(k)),
        f = k - i
      if (d.q) o.quaternion.multiply(qa.fromArray(d.q, i * 4).slerp(qb.fromArray(d.q, i * 4 + 4), f))
      if (d.t) {
        o.position.x += mix(d.t[i * 3], d.t[i * 3 + 3], f)
        o.position.y += mix(d.t[i * 3 + 1], d.t[i * 3 + 4], f)
        o.position.z += mix(d.t[i * 3 + 2], d.t[i * 3 + 5], f)
      }
    }
    // turns: revolutions of the propellers or the main rotor. sweep: revolutions while one
    // picture is taken. lean: tilt of the rotor disc, front and side.
    function pose(p, { turns = 0, tail = turns * (1190 / 258), dome = 0, sweep = 0, lean = [0, 0] } = {}) {
      Object.assign(v, p)
      for (const n in node) {
        node[n].quaternion.fromArray(rig.nodes[n].q)
        node[n].position.fromArray(rig.nodes[n].t)
      }
      for (const k in rig.props) {
        const P = rig.props[k]
        if (k === 'cone') continue
        for (const n in P.nodes) if (node[n]) delta(node[n], P.nodes[n], P, v[k] ?? 0)
      }
      for (const n in rig.spin) {
        const by = /Dome/.test(n) ? dome : /Tail/.test(n) ? tail : turns
        node[n].quaternion.multiply(qa.setFromAxisAngle(ax.fromArray(rig.spin[n].axis), by * TAU))
      }
      for (const n in node)
        if (/Wheel/.test(n)) node[n].quaternion.multiply(qa.setFromAxisAngle(ax.set(0, 0, 1), -(p.roll_m || 0) / (/Nose/.test(n) ? 0.295 : /Wheel_[34]/.test(n) ? (type === 'MH60S' ? 0.21 : 0.185) : /MH60/.test(n) ? 0.32 : 0.44)))
      if (rotor) {
        const c = v.cone || 0
        for (const b of rotor) {
          const at = b.at + turns * TAU
          delta(node[b.n], cone.nodes[b.n], cone, c + (lean[0] * Math.cos(at) - lean[1] * Math.sin(at)) * 11.5)
        }
      }
      if (poles) poles.visible = (v[T.fold] ?? 0) > 0.995
      for (const d of discs) {
        const s = (/Tail/.test(d.node) ? sweep * (1190 / 258) : sweep) * TAU,
          real = s < 0.03
        if (real !== d.real) {
          d.real = real
          d.mesh.visible = !real
          for (const b of d.blades) b.visible = real
        }
        if (!real) {
          let tip = null
          if (rotor && /Hub/.test(d.node)) {
            tip = d.tilt(lean[0], lean[1])
            tip.x = Math.tan((v.cone || 0) * 5 * (Math.PI / 180))
          }
          d.set(/Tail/.test(d.node) ? tail : turns, s, tip)
        }
      }
    }
    // ------------------------------------------------------------ lights
    const lights = lamps()
    root.add(lights.group)
    let shown = ''
    function light(on, env, fov, time, running, groups) {
      const key = (v[T.fold] > 0.5 ? 'folded' : 'spread') + '/' + running
      if (shown !== key) {
        shown = key
        lights.show([{ matrix: new THREE.Matrix4(), patches: parkedLamps[type + '_' + key.split('/')[0]], active: running }])
        lights.group.traverse((o) => o.layers.set(DECK))
      }
      lights.update(on, Math.max(env.dusk, 0.75 * env.storm), time, env.pixels / (2 * Math.tan((fov * Math.PI) / 360)), env.storm, groups)
    }
    // Landing and taxi light: a lens glare here, and the one beam of the scene.
    const lamp = rig.lamps.find((l) => l.group === 'taxi'),
      flare = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color: '#fff3dc', transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }))
    flare.visible = false
    flare.layers.set(DECK)
    root.add(flare)
    let burning = 0
    const at = V(), ahead = V(), eye = V(), local = new THREE.Matrix4()
    function taxi(on, dt, env, cam) {
      const dark = Math.max(env.dusk, 0.75 * env.storm)
      burning = clamp(burning + (on ? dt / 0.12 : -dt / 0.35), 0, 1)
      flare.visible = burning > 0.02
      beam.intensity = burning * (80 + 260 * dark)
      if (!flare.visible) return
      root.updateWorldMatrix(true, true)
      local.copy(root.matrixWorld).invert().multiply(node[lamp.node].matrixWorld)
      at.fromArray(lamp.p).applyMatrix4(local)
      ahead.fromArray(lamp.n).transformDirection(local)
      flare.position.copy(at).addScaledVector(ahead, 0.05)
      eye.copy(cam.position)
      root.worldToLocal(eye).sub(at)
      const far = eye.length(),
        facing = Math.max(0, eye.normalize().dot(ahead))
      flare.scale.setScalar(1.2 * (0.35 + 1.5 * facing ** 6 * (0.55 + 0.45 * dark)) * Math.max(1, far / 90))
      flare.material.opacity = burning * (0.12 + 0.88 * facing ** 3) * (0.5 + 0.5 * dark)
      root.updateMatrix()
      beam.position.copy(at).applyMatrix4(root.matrix)
      ahead.y -= 0.1
      beam.target.position.copy(at).addScaledVector(ahead, 20).applyMatrix4(root.matrix)
    }
    // The approach light of the E-2D: three small lamps under the nose. That they are there is
    // known, their exact place on the model is an estimate.
    const signs = T.approach && Object.fromEntries(Object.entries(T.approach).map(([k, [z, color]]) => {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glow, color, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })),
        lens = new THREE.Mesh(new THREE.SphereGeometry(0.03, 12, 8), new THREE.MeshBasicMaterial({ toneMapped: false }))
      s.position.set(8.17, 1.38, z)
      lens.position.set(8.13, 1.395, z)
      s.visible = false
      root.add(s, lens)
      return [k, { s, lens, color: new THREE.Color(color), burning: 0 }]
    }))
    // which: 'slow', 'onspeed', 'fast' or nothing. Seen from ahead.
    function indexer(which, dt, env, cam) {
      const dark = Math.max(env.dusk, 0.75 * env.storm)
      for (const k in signs || {}) {
        const l = signs[k]
        l.burning = clamp(l.burning + (k === which ? dt / 0.12 : -dt / 0.2), 0, 1)
        l.lens.material.color.copy(l.color).multiplyScalar(0.07 + 0.93 * l.burning)
        l.s.visible = l.burning > 0.02
        if (!l.s.visible) continue
        eye.copy(cam.position)
        root.worldToLocal(eye).sub(l.s.position)
        const far = eye.length(),
          facing = Math.max(0, eye.normalize().x)
        l.s.scale.setScalar(0.8 * (0.35 + 1.5 * facing ** 6 * (0.55 + 0.45 * dark)) * Math.max(1, far / 90))
        l.s.material.opacity = l.burning * (0.12 + 0.88 * facing ** 3) * (0.5 + 0.5 * dark)
      }
    }
    root.traverse((o) => o.layers.set(DECK))
    pose({ [T.fold]: 1 })
    const wheel = (n) => node[type + '_' + n],
      shades = wheelShades(model, type, type === 'E2D' ? [wheel('MainWheel_L'), wheel('MainWheel_R'), wheel('NoseWheel'), null] : [1, 2, 3, 4].map((i) => wheel('Wheel_' + i)).filter(Boolean))
    return {
      type, number, root, node, spec: T, pose, light, taxi, indexer, shades, press,
      signal: () => Object.keys(signs || {}).find((k) => signs[k].burning > 0.5) || null,
      // The weight on the tires lowers it by this much.
      sink: SINK[type],
      values: v,
      seated(on) {
        for (const o of panes) o.visible = !on
      },
      lit: () => burning,
      blurred: () => discs.some((d) => !d.real),
      remove() {
        model.remove(root)
        shades.remove()
        rubber.dispose()
        for (const d of discs) d.mesh.geometry.dispose()
        beam.intensity = burning ? 0 : beam.intensity
      },
    }
  }
  return { craft }
}
