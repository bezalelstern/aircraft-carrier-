// The rigged F/A-18F: pose tables, engines and exterior lights. One instance
// serves both the flight sequences and the manual controls.
import * as THREE from 'three'
import { parseModel, DECK } from '../../Ocean/carrier.js'
import { lamps } from '../../Ocean/lamps.js'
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

export async function createJet(model) {
  const jet = await parseModel(active),
    root = new THREE.Group(),
    node = {},
    flames = [],
    glow = []
  let nozzle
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
    const m = o.material
    if (m.name === 'Glass' || m.name === 'HUD') {
      m.transparent = true
      m.opacity = 0.26
      m.depthWrite = false
      o.castShadow = false
    }
  })

  // Afterburner: nested additive cones with standing shock diamonds
  const flameM = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    uniforms: { time: { value: 0 }, p: { value: 0 } },
    vertexShader:
      'varying vec2 u;varying vec3 n,e;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
    fragmentShader:
      'varying vec2 u;varying vec3 n,e;uniform float time,p;void main(){float x=1.-u.y;float f=pow(abs(dot(n,e)),2.2);float d=pow(.5+.5*cos(x*30.+.6),3.);float fl=.9+.1*sin(time*70.+x*20.);vec3 c=mix(vec3(1.,.62,.28),vec3(.45,.42,1.),smoothstep(0.,.55,x));c=mix(c,vec3(1.,.8,.55),d*.6*(1.-x));gl_FragColor=vec4(c*1.25+d*.5,clamp(f*fl*p*pow(1.-x,1.4)*(.10+d*.55),0.,.8));}',
  })
  for (const z of [0.445, -0.445]) {
    const g = new THREE.Group()
    for (const [r, l] of [
      [0.36, 4.6],
      [0.2, 3.2],
    ]) {
      const c = new THREE.CylinderGeometry(r, r * 0.25, l, 28, 24, true)
      c.rotateZ(-Math.PI / 2)
      c.translate(-l / 2, 0, 0)
      g.add(new THREE.Mesh(c, flameM))
    }
    const disc = new THREE.Mesh(
      new THREE.CircleGeometry(0.33, 28).rotateY(-Math.PI / 2),
      new THREE.MeshBasicMaterial({
        color: '#ffb066',
        transparent: true,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    disc.position.x = 0.75
    g.add(disc)
    glow.push(disc)
    g.position.set(-5.95, 2.12, z)
    jet.add(g)
    flames.push(g)
  }

  // Exterior lights, shared with the parked aircraft
  const lights = lamps()
  root.add(lights.group)
  let lightPose

  root.traverse((o) => o.layers.set(DECK))

  // Pose tables: each control adds its own small rotation and shift to the nodes that it moves
  const qa = new THREE.Quaternion(),
    qb = new THREE.Quaternion(),
    spin = V(0, 0, 1)
  function pose(p) {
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
            -(p.roll_m || 0) / (/NLG/.test(n) ? 0.28 : 0.396),
          ),
        )
  }

  // ab: afterburner 0..1. throttle: idle 0 to military power 1.
  function engines(ab, throttle, time) {
    flameM.uniforms.p.value = ab
    flameM.uniforms.time.value = time
    for (const f of flames)
      f.children.forEach((c, i) => {
        c.visible = i < 2 ? ab > 0.01 : true
        if (i < 2) c.scale.x = 0.55 + 0.45 * ab + 0.03 * Math.sin(time * 61 + i)
      })
    for (const d of glow)
      d.material.opacity = 0.05 + 0.25 * throttle + 0.7 * ab
  }
  // Nozzle petals: -1 closed (military power), 0 rest, 1 open (idle and burner).
  function petals(v) {
    for (const o of nozzle || []) {
      o.morphTargetInfluences[o.morphTargetDictionary[rig.nozzle.open]] =
        Math.max(0, v)
      o.morphTargetInfluences[o.morphTargetDictionary[rig.nozzle.close]] =
        Math.max(0, -v)
    }
  }
  // on: 0..1. env comes from the renderer: dusk, storm and drawn pixel height.
  function light(on, spread, env, fov, time) {
    if (lightPose !== spread) {
      lightPose = spread
      lights.show([{ matrix: new THREE.Matrix4(), spread, active: true }])
      lights.group.traverse((o) => o.layers.set(DECK))
    }
    lights.update(
      on,
      Math.max(env.dusk, 0.75 * env.storm),
      time,
      env.pixels / (2 * Math.tan((fov * Math.PI) / 360)),
      env.storm,
    )
  }

  return { root, pose, engines, petals, light, count: Object.keys(node).length }
}
