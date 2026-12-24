// Lights of the optical landing aid (IFLOLS) at the port deck edge: green datum lights,
// the amber ball and the red wave-off lights. The lenses are the ones of the ship model.
// The glare points make them readable from the approach, where a lens is under a pixel.
import * as THREE from 'three'
import { DECK } from '../../Ocean/carrier.js'

const { clamp } = THREE.MathUtils
const COLOR = { green: '#1dff7a', red: '#ff1408', amber: '#ffb02a', low: '#ff2a10' }

// One point for every lamp: vertices closer than half a metre belong together.
function lamps(mesh, model) {
  const a = mesh.geometry.attributes.position,
    p = new THREE.Vector3(),
    back = model.matrixWorld.clone().invert().multiply(mesh.matrixWorld),
    found = []
  for (let i = 0; i < a.count; i++) {
    p.fromBufferAttribute(a, i).applyMatrix4(back)
    const near = found.find((f) => f.center.distanceTo(p) < 0.24)
    if (near) near.box.expandByPoint(p).getCenter(near.center)
    else found.push({ box: new THREE.Box3(p.clone(), p.clone()), center: p.clone() })
  }
  return found.map((f) => f.center)
}

export function createAid({ model, ball, astern, map }) {
  const lens = {}
  model.updateWorldMatrix(true, true)
  model.traverse((o) => {
    const m = o.isMesh && /^Lens_(Green|Red|Amber)/.exec(o.material.name)
    if (m) lens[m[1].toLowerCase()] = o
  })
  for (const k of ['green', 'red', 'amber'])
    if (!lens[k]) throw Error('The landing aid has no ' + k + ' lens')
  const glare = {}
  for (const [k, o] of Object.entries(lens)) {
    o.material = o.material.clone()
    const at = k === 'amber' ? [ball.rest.clone()] : lamps(o, model),
      geometry = new THREE.BufferGeometry().setFromPoints(
        at.map((p) => p.addScaledVector(astern, 0.2)),
      ),
      points = new THREE.Points(
        geometry,
        new THREE.PointsMaterial({
          map,
          transparent: true,
          depthWrite: false,
          blending: THREE.AdditiveBlending,
          sizeAttenuation: false,
          toneMapped: false,
        }),
      )
    points.name = 'LandingAidGlare_' + k
    points.layers.set(DECK)
    points.frustumCulled = false
    model.add(points)
    glare[k] = points
  }
  const eye = new THREE.Vector3(),
    tint = new THREE.Color()
  let wave = false,
    red = false,
    byHand = false
  function paint(k, color, level, size, dark) {
    const m = lens[k].material,
      g = glare[k]
    m.emissive.set(color)
    m.emissiveIntensity = level * (0.9 + 1.7 * dark)
    g.visible = level > 0.05 && size > 0
    g.material.color.set(color)
    g.material.size = size
    g.material.opacity = level * (0.45 + 0.55 * dark)
  }
  return {
    // on: the wave-off is given. flash: the red lamps are lit at this moment.
    signal(on, flash) {
      wave = on
      red = flash
    },
    hand(on) {
      byHand = on
    },
    byHand: () => byHand,
    state: () => ({ wave: wave || byHand, red, amber: '#' + tint.set(lens.amber.material.emissive).getHexString() }),
    update(env, cam, time) {
      const dark = clamp(Math.max(env.dusk, 0.75 * env.storm), 0, 1)
      if (byHand) red = Math.floor(time * 3.4) % 2 === 0
      const off = wave || byHand
      // The lamps point astern: nothing is seen from ahead of them.
      eye.copy(cam.position)
      model.worldToLocal(eye).sub(ball.rest)
      const far = eye.length(),
        facing = clamp(eye.dot(astern) / Math.max(far, 0.01), 0, 1) ** 0.5,
        px = innerHeight / (2 * Math.tan((cam.fov * Math.PI) / 360)),
        size = facing * clamp((1.1 * px) / Math.max(far, 1), 0.011 * innerHeight, 0.16 * innerHeight),
        v = ball.value / ball.max
      paint('green', COLOR.green, off ? 0 : 1, size, dark)
      paint('red', COLOR.red, off && red ? 1 : 0, size * 1.9, dark)
      paint('amber', v < -0.66 ? COLOR.low : COLOR.amber, 1, size * 1.2, dark)
      glare.amber.position.y = ball.value
    },
  }
}
