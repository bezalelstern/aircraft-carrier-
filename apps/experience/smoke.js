import * as T from 'three'
import { deckY } from './contact.js'

// Smoke that the tires give off when they touch down and spin up. The F/A-18F and the
// E-2D share it. Everything follows from the time since touchdown, so that seeking back
// and forth shows the same picture.
const COUNT = 300,
  BURN = 0.38, // maximum emission window after contact
  LIFE = 2.15
const rand = (i) => {
  const x = Math.sin(i * 127.1 + 11.7) * 43758.5453
  return x - Math.floor(x)
}
// Four different puffs in one picture: many soft balls, dense in the middle.
function puffs() {
  const c = document.createElement('canvas')
  c.width = c.height = 256
  const x = c.getContext('2d')
  let n = 0
  for (let q = 0; q < 4; q++) {
    const cx = 64 + 128 * (q % 2),
      cy = 64 + 128 * (q >> 1)
    for (let i = 0; i < 46; i++) {
      const a = rand(++n) * 7,
        d = rand(++n) ** 0.7 * 36,
        r = 8 + rand(++n) * 17 * (1 - d / 60),
        px = cx + Math.cos(a) * d,
        py = cy + Math.sin(a) * d,
        light = 200 + Math.round(55 * rand(++n)) - Math.round((py - cy) * 0.7),
        g = x.createRadialGradient(px, py, 0, px, py, r)
      g.addColorStop(0, `rgba(${light},${light},${light},.34)`)
      g.addColorStop(1, `rgba(${light},${light},${light},0)`)
      x.fillStyle = g
      x.fillRect(px - r, py - r, 2 * r, 2 * r)
    }
  }
  return new T.CanvasTexture(c)
}
export function tireSmoke(effects) {
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1)),
    center = new T.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3),
    // size, opacity, turn, picture
    shape = new T.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4)
  geometry.instanceCount = COUNT
  geometry.setAttribute('center', center)
  geometry.setAttribute('shape', shape)
  const material = new T.ShaderMaterial({
    uniforms: { soft: { value: puffs() }, tint: { value: new T.Color() } },
    transparent: true,
    depthWrite: false,
    vertexShader: `
      attribute vec3 center;attribute vec4 shape;
      varying vec2 tex;varying float fade;
      void main(){
        float c=cos(shape.z),s=sin(shape.z);
        tex=(uv+vec2(mod(shape.w,2.),floor(shape.w*.5)))*.5;fade=shape.y;
        vec4 p=modelViewMatrix*vec4(center,1.);
        p.xy+=mat2(c,s,-s,c)*position.xy*shape.x;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader: `
      uniform sampler2D soft;uniform vec3 tint;
      varying vec2 tex;varying float fade;
      void main(){
        vec4 puff=texture2D(soft,tex);
        gl_FragColor=vec4(tint*mix(.72,1.,puff.r),puff.a*fade);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const cloud = new T.Mesh(geometry, material)
  cloud.visible = false
  cloud.frustumCulled = false
  cloud.renderOrder = 3
  effects.add(cloud)
  // since: seconds after touchdown. wheels: {x ahead, y to port, at: seconds after the first
  // touch, size}. track(s): how far the aircraft has rolled s seconds after touchdown.
  // place(ahead, port): a point of the landing line in ship axes. wind: m/s over the deck.
  function update(since, { wheels, track, speed, place, wind, weather }) {
    cloud.visible = since > 0 && since < LIFE + BURN + 1.5
    if (!cloud.visible) return
    const { wet, night, dusk = 0, flash = 0 } = weather
    const impact = T.MathUtils.smoothstep(speed, 5, 52)
    if (!impact || wet >= 1) { cloud.visible = false; return }
    material.uniforms.tint.value.setRGB(0.80, 0.83, 0.86).multiplyScalar((1 - 0.9 * night) * (1 - 0.35 * dusk) + 0.25 * flash)
    let any = false
    for (let i = 0; i < COUNT; i++) {
      const w = wheels[i % wheels.length],
        n = Math.floor(i / wheels.length) / Math.floor(COUNT / wheels.length),
        r = (k) => rand(i * 9 + k),
        // Most of it comes in the first moments, while the rubber still slides.
        born = w.at + BURN * w.size * n ** 1.54,
        age = since - born,
        life = LIFE * (0.45 + 0.55 * r(1))
      if (age <= 0 || age >= life) {
        shape.setXYZW(i, 0, 0, 0, 0)
        continue
      }
      any = true
      const k = age / life,
        // A short dense contact patch, then two banks of smoke rolled
        // outwards by the wake. Integrate the wind from rest, per puff.
        slip = Math.exp(-3.1 * n ** 1.54),
        wake = 1 - Math.exp(-age / .18),
        phase = 8 * age + 9 * n + (w.y < 0 ? 1.7 : 0),
        drift = wind * (age - .14 * (1 - Math.exp(-age / .14))),
        x = track(born) + w.x - drift * (.84 + .28*r(2)) - wake*(.3 + .012*speed*r(3)),
        side = (r(4)-.5) * (.16 + 1.16*Math.sqrt(age)) * w.size +
          Math.sign(w.y)*wake*(.35*age + .22*Math.sin(phase)),
        size = w.size * (.32 + .29*r(5) + 1.9*Math.sqrt(age)*(.68 + .6*r(6))),
        up = .045 + .21*size + age*(.29 + .62*r(7)) + wake*.11*Math.cos(phase),
        p = place(x, w.y + side)
      center.setXYZ(i, p.x, deckY + up, p.z)
      const alpha = .49 * impact * slip * Math.min(1, age/.034) *
        (1-k)**1.8 * (1-wet)**1.4 * w.size / (.86 + .36*size*size)
      shape.setXYZW(i, size, alpha, 6.28 * r(8) + (r(4) - 0.5) * age, i % 4)
    }
    cloud.visible = any
    center.needsUpdate = shape.needsUpdate = true
  }
  update.hide = () => (cloud.visible = false)
  return Object.defineProperty(update, 'visible', { get: () => cloud.visible })
}
