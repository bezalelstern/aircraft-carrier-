// The detailed afterburner of the F/A-18F light viewer, drawn inside the sea scene.
// The jet itself is Aircraft/F18F/Viewer/plume.js, unchanged. That viewer draws it in
// a render path of its own. Here it is part of the main picture, so it needs:
//   - the distance to the aircraft and the blast deflectors, from a small extra pass
//     that runs only while a burner is lit
//   - its light squeezed into display range, because sky and sea are already final
import * as THREE from 'three'
import { DECK } from '../../Ocean/carrier.js'
import { makePlume, noise3, cell } from '../../Aircraft/F18F/Viewer/plume.js'

const { clamp, lerp: mix } = THREE.MathUtils,
  V = (...a) => new THREE.Vector3(...a),
  SOLID = 5 // layer of what can hide part of the jet
const ENGINES = [
  { z: -0.49, seed: 0.13 },
  { z: 0.49, seed: 0.61 },
]
// plume.js reads a depth buffer and returns linear light.
const DEPTH = 'float d=texture2D(td,gl_FragCoord.xy/res).x,vz=cam.x*cam.y/((cam.y-cam.x)*d-cam.y),',
  OUT = 'gl_FragColor=a*h;'

export function createBurner({ model, root, body, nozzle, blockers }) {
  const noise = noise3(),
    steps = matchMedia('(pointer:coarse)').matches ? 18 : 30,
    plumes = ENGINES.map((e) => {
      const m = makePlume(noise, steps),
        s = m.material
      if (!s.fragmentShader.includes(DEPTH) || !s.fragmentShader.includes(OUT))
        throw Error('plume.js changed: update burner.js')
      s.fragmentShader = s.fragmentShader
        .replace(DEPTH, 'float vz=texture2D(td,gl_FragCoord.xy/res).x,')
        .replace(
          OUT,
          `vec3 c=1.-exp(-1.9*a.rgb*h);
 gl_FragColor=vec4(pow(c,vec3(1./1.75)),1.);`,
        )
      s.blendDst = THREE.OneMinusSrcColorFactor
      s.uniforms.seed.value = e.seed
      m.position.set(nozzle.x, nozzle.z, e.z)
      m.layers.set(DECK)
      m.renderOrder = 4
      m.visible = false
      m.isShade = true // left out of the mesh view and of shadows
      root.add(m)
      return m
    })

  // Hot metal inside the engine
  const metal = {}
  body.traverse((o) => {
    if (!o.isMesh) return
    const m = o.material
    if (/^F18_(Liner|Flameholder|Turbine)$/.test(m.name)) metal[m.name.slice(4)] = m
    if (!m.transparent) o.layers.enable(SOLID)
  })
  metal.Liner.emissive.set('#ff5a14')
  metal.Flameholder.emissive.set('#ff9440')
  metal.Turbine.emissive.set('#ff3c0c')
  // Little sky light reaches the inside of the pipe.
  for (const [k, v] of [['Liner', 0.3], ['Flameholder', 0.5], ['Turbine', 0.5]]) {
    metal[k].color.multiplyScalar(v)
    metal[k].envMapIntensity = 0.45
  }
  for (const b of blockers) b.traverse((o) => o.isMesh && o.layers.enable(SOLID))

  // Light on deck and airframe. Always in the scene, at zero when off, so that
  // lighting a burner does not rebuild every material.
  const lamp = new THREE.PointLight('#fff', 0, 34, 1.8)
  lamp.layers.enable(DECK)
  model.add(lamp)
  // Glow around the exits, in place of the bloom of the light viewer
  const halo = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: soft(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }),
  )
  halo.visible = false
  root.add(halo)

  const target = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, format: THREE.RedFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }),
    distance = new THREE.ShaderMaterial({
      side: THREE.DoubleSide,
      vertexShader: `#include <common>
#include <morphtarget_pars_vertex>
varying float z;
void main(){
#include <begin_vertex>
#include <morphinstance_vertex>
#include <morphtarget_vertex>
#include <project_vertex>
z=mvPosition.z;}`,
      fragmentShader: 'varying float z;void main(){gl_FragColor=vec4(z,0.,0.,1.);}',
    }),
    eye = new THREE.PerspectiveCamera(),
    size = new THREE.Vector2(),
    back = new THREE.Matrix4(),
    far = new THREE.Color(-60000, 0, 0),
    old = new THREE.Color(),
    warm = new THREE.Color(1, 0.62, 0.34),
    cold = new THREE.Color(0.6, 0.5, 1)
  let lit = 0,
    dry = 0,
    dark = 0

  // e: [{ab, dry, kick}, …] port and starboard. open: nozzle, -1 to 1.
  function set(e, open, time, night) {
    dark = night
    lit = (e[0].ab + e[1].ab) / 2
    dry = Math.max(e[0].dry, e[1].dry)
    const radius =
      open > 0
        ? mix(nozzle.radius_rest, nozzle.radius_open, open)
        : mix(nozzle.radius_rest, nozzle.radius_closed, -open)
    plumes.forEach((m, i) => {
      const u = m.material.uniforms
      m.visible = e[i].ab > 0.004
      u.time.value = time + i * 3.7
      u.ab.value = e[i].ab
      u.heat.value = 0
      u.rex.value = radius * 0.97
      u.cl.value = cell(radius * 0.94)
      u.kick.value = e[i].kick
      u.night.value = night
    })
    const f = lit * (0.93 + 0.07 * Math.sin(time * 61) + 0.05 * Math.sin(time * 97 + 1))
    metal.Liner.emissiveIntensity = f * mix(0.85, 0.55, night)
    metal.Flameholder.emissiveIntensity = f * mix(3.4, 2.4, night)
    metal.Turbine.emissiveIntensity = dry * mix(0.008, 0.04, night) + f * 1.2 * mix(1, 0.8, night)
    lamp.color.copy(warm).lerp(cold, night * 0.75)
    lamp.intensity = f * mix(16, 30, night)
    halo.visible = lit > 0.004
    halo.material.color.copy(warm).lerp(cold, night * 0.8)
    halo.material.opacity = f * mix(0.1, 0.34, night)
    halo.scale.setScalar(mix(3, 5.5, night) * (0.7 + 0.3 * lit))
    halo.position.set(nozzle.x - 0.7, nozzle.z, 0)
    root.updateMatrix()
    lamp.position.set(nozzle.x - 2.6, nozzle.z, 0).applyMatrix4(root.matrix)
  }
  // Just before the picture is drawn, with the final camera.
  function before(renderer, scene, cam) {
    if (!root.visible) lamp.intensity = 0
    if (!root.visible || !plumes.some((m) => m.visible)) return
    renderer.getDrawingBufferSize(size)
    const w = Math.ceil(size.x / 2),
      h = Math.ceil(size.y / 2)
    if (target.width !== w || target.height !== h) target.setSize(w, h)
    cam.updateMatrixWorld()
    eye.copy(cam, false)
    eye.layers.set(SOLID)
    const { background, fog, overrideMaterial } = scene,
      alpha = renderer.getClearAlpha(),
      auto = renderer.shadowMap.autoUpdate
    renderer.getClearColor(old)
    scene.background = scene.fog = null
    scene.overrideMaterial = distance
    renderer.shadowMap.autoUpdate = false
    renderer.setRenderTarget(target)
    renderer.setClearColor(far, 1)
    renderer.clear()
    renderer.render(scene, eye)
    renderer.setRenderTarget(null)
    renderer.setClearColor(old, alpha)
    renderer.shadowMap.autoUpdate = auto
    Object.assign(scene, { background, fog, overrideMaterial })
    for (const m of plumes) {
      m.updateWorldMatrix(true, false)
      const u = m.material.uniforms,
        p = u.ro.value.copy(cam.position)
      if (cam.parent) cam.getWorldPosition(p)
      p.applyMatrix4(back.copy(m.matrixWorld).invert())
      u.td.value = target.texture
      u.res.value.copy(size)
      // From outside, the near faces are tested against whatever stands in front.
      const inside = p.x > -13.4 && p.x < 1.9 && Math.abs(p.y) < 1.5 && Math.abs(p.z) < 1.5
      m.material.side = inside ? THREE.BackSide : THREE.FrontSide
      m.material.depthTest = !inside
    }
  }
  // The flame finds its distance by pixel, so it has to know a picture of another size than the window.
  const sized = (w, h) => plumes.forEach((m) => m.material.uniforms.res.value.set(w, h))
  // For the lens: where hot air bends the view. Null when nothing runs.
  const a = V(),
    b = V()
  function haze(cam) {
    if (!root.visible || dry < 0.02) return null
    root.updateWorldMatrix(true, false)
    a.set(nozzle.x - 0.3, nozzle.z, 0).applyMatrix4(root.matrixWorld)
    const d = a.distanceTo(cam.position)
    b.set(nozzle.x - 10, nozzle.z, 0).applyMatrix4(root.matrixWorld)
    a.applyMatrix4(cam.matrixWorldInverse)
    b.applyMatrix4(cam.matrixWorldInverse)
    if (a.z >= -cam.near || b.z >= -cam.near || d > 160) return null
    const depth = [-a.z, -b.z]
    a.applyMatrix4(cam.projectionMatrix)
    b.applyMatrix4(cam.projectionMatrix)
    return {
      depth,
      from: [a.x / 2 + 0.5, a.y / 2 + 0.5],
      to: [b.x / 2 + 0.5, b.y / 2 + 0.5],
      width: 1.15 / (d * 2 * Math.tan((cam.fov * Math.PI) / 360)),
      amount: clamp(0.3 + 0.45 * dry + 0.5 * lit, 0, 1.2) * (1 - 0.6 * dark),
    }
  }
  return { set, before, sized, haze, state: () => ({ lit, plumes: plumes.filter((m) => m.visible).length }) }
}

function soft() {
  const c = document.createElement('canvas')
  c.width = c.height = 128
  const x = c.getContext('2d'),
    g = x.createRadialGradient(64, 64, 0, 64, 64, 64)
  for (let i = 0; i <= 10; i++) g.addColorStop(i / 10, `rgba(255,255,255,${(Math.exp(-3.6 * (i / 10)) * (1 - i / 10)).toFixed(4)})`)
  x.fillStyle = g
  x.fillRect(0, 0, 128, 128)
  return new THREE.CanvasTexture(c)
}
