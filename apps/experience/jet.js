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

export async function createJet(model, badge) {
  const jet = await parseModel(active),
    root = new THREE.Group(),
    node = {},
    flames = [],
    glow = []
  let nozzle, paint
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
    if (m.name === 'airframe') paint = m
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

  // The number of the aircraft that this model stands in for.
  const number = badge(paint)

  // Taxi light: the lens of the model on the nose gear strut. Its glare and beam
  // follow the strut. The beam is always in the scene, at zero when off, so that
  // switching it does not rebuild every material.
  const lamp = rig.lamps.find((l) => l.group === 'taxi'),
    lens = node[lamp.node],
    lit = new THREE.MeshBasicMaterial({ color: '#fff3dc', toneMapped: false }),
    unlit = lens.material,
    beam = new THREE.SpotLight(
      '#fff0d6',
      0,
      75,
      17 * (Math.PI / 180),
      0.75,
      1.7,
    ),
    glare = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: halo(),
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        toneMapped: false,
      }),
    )
  beam.layers.enable(DECK)
  model.add(beam, beam.target)
  glare.visible = false
  root.add(glare)
  let burning = 0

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
            /NLG/.test(n)
              ? -(p.roll_nose ?? p.roll_m ?? 0) / 0.28
              : -(p.roll_m || 0) / 0.396,
          ),
        )
  }

  // ab: afterburner 0..1. throttle: idle 0 to military power 1.
  function engines(ab, throttle, time) {
    root.userData.heat = clamp(0.55 * throttle + 0.65 * ab, 0, 1)
    flameM.uniforms.p.value = ab
    flameM.uniforms.time.value = time
    for (const f of flames)
      f.children.forEach((c, i) => {
        c.visible = i < 2 ? ab > 0.01 : true
        if (i < 2) c.scale.x = 0.55 + 0.45 * ab + 0.03 * Math.sin(time * 61 + i)
      })
    for (const d of glow) d.material.opacity = 0.05 + 0.25 * throttle + 0.7 * ab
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
  function light(on, spread, env, fov, time, active = true) {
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
    )
  }

  // on: is the lamp switched on? Call it after pose() with the model in place.
  const source = V(),
    ahead = V(),
    eye = V(),
    local = new THREE.Matrix4(),
    back = new THREE.Matrix4(),
    p0 = V(...lamp.p),
    n0 = V(...lamp.n)
  pose({})
  root.updateWorldMatrix(true, true)
  back.copy(lens.matrixWorld).invert().multiply(root.matrixWorld)
  function taxi(on, dt, env, cam) {
    burning = clamp(burning + (on ? dt / 0.12 : -dt / 0.35), 0, 1)
    lens.material = burning > 0.02 ? lit : unlit
    lit.color.set('#fff3dc').multiplyScalar(burning)
    const dark = Math.max(env.dusk, 0.75 * env.storm)
    beam.intensity = burning * (70 + 190 * dark)
    glare.visible = burning > 0.02
    if (!glare.visible) return
    // From the aircraft's frame at rest to the strut where it is now.
    root.updateWorldMatrix(true, true)
    local
      .copy(root.matrixWorld)
      .invert()
      .multiply(lens.matrixWorld)
      .multiply(back)
    source.copy(p0).applyMatrix4(local)
    ahead.copy(n0).transformDirection(local)
    glare.position.copy(source).addScaledVector(ahead, 0.06)
    eye.copy(cam.position)
    root.worldToLocal(eye).sub(source).normalize()
    const facing = Math.max(0, eye.dot(ahead))
    glare.scale.setScalar(0.35 + 1.5 * facing ** 6 * (0.55 + 0.45 * dark))
    glare.material.opacity =
      burning * (0.12 + 0.88 * facing ** 3) * (0.5 + 0.5 * dark)
    root.updateMatrix()
    beam.position.copy(source).applyMatrix4(root.matrix)
    // The lamp points a little down, so that it lights the deck.
    ahead.y -= 0.085
    beam.target.position
      .copy(source)
      .addScaledVector(ahead, 20)
      .applyMatrix4(root.matrix)
  }
  // The nose axle in the aircraft's frame, in the parked pose.
  pose(PARKED)
  root.updateWorldMatrix(true, true)
  const axle = V()
  for (const n of ['F18_NLG_Wheel_L', 'F18_NLG_Wheel_R'])
    axle.add(
      root.worldToLocal(node[n].getWorldPosition(V())).multiplyScalar(0.5),
    )

  const wheels = [
    'F18_MLG_L_Wheel',
    'F18_MLG_R_Wheel',
    'F18_NLG_Wheel_L',
    'F18_NLG_Wheel_R',
  ].map((n) => node[n])
  if (wheels.some((w) => !w))
    throw Error('Missing wheel binding on the active jet')
  return {
    root,
    wheels,
    pose,
    engines,
    petals,
    light,
    taxi,
    lit: () => burning,
    number,
    axle,
    count: Object.keys(node).length,
  }
}
