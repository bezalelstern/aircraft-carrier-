import * as T from 'three'
import { deckY } from './contact.js'

function softBall() {
  const c = document.createElement('canvas')
  c.width = c.height = 64
  const x = c.getContext('2d'),
    g = x.createRadialGradient(32, 32, 2, 32, 32, 31)
  g.addColorStop(0, 'rgba(255,255,255,.8)')
  g.addColorStop(1, 'rgba(255,255,255,0)')
  x.fillStyle = g
  x.fillRect(0, 0, 64, 64)
  return new T.CanvasTexture(c)
}

// One pooled draw for the four wheel fans. Derive phase and drift from flight
// time so a seek does not leave old particles in front of the aircraft.
export function runwaySpray(effects) {
  const texture = softBall()
  const count = 144,
    positions = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
  const shape = new T.InstancedBufferAttribute(new Float32Array(count * 2), 2)
  const geometry = new T.InstancedBufferGeometry().copy(
    new T.PlaneGeometry(1, 1),
  )
  geometry.setAttribute('center', positions)
  geometry.setAttribute('shape', shape)
  geometry.instanceCount = count
  const fan = new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      uniforms: { lightLevel: { value: 1 }, soft: { value: texture } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec3 center;
      attribute vec2 shape;
      varying vec2 tex;
      varying float fade;
      void main(){
        tex=uv;fade=shape.y;
        vec4 p=modelViewMatrix*vec4(center,1.);
        p.xy+=position.xy*shape.x;
        gl_Position=projectionMatrix*p;
      }`,
      fragmentShader: `
      uniform sampler2D soft; uniform float lightLevel;
      varying vec2 tex;
      varying float fade;
      void main(){
        gl_FragColor=vec4(lightLevel*vec3(.73,.81,.86),fade*texture2D(soft,tex).a);
        #include <colorspace_fragment>
      }`,
    }),
  )
  fan.visible = false
  fan.frustumCulled = false
  effects.add(fan)
  const rand = (i) => (Math.imul(i + 19, 1103515245) >>> 0) / 4294967296
  // wheels: two main wheels, then the nose wheels, from contact.js.
  const update = (wheels, t, angle, speed, { wet, night, flash }, wind, elapsed) => {
    fan.material.uniforms.lightLevel.value = 1 - 0.88 * night + 0.32 * flash
    const power = T.MathUtils.smoothstep(speed, 5, 55) * wet
    fan.visible = power > 0.01 && elapsed > 0 && wheels.some((w) => w.loaded)
    if (!fan.visible) return
    const sin = Math.sin(angle),
      cos = Math.cos(angle)
    for (let i = 0; i < count; i++) {
      const wheel = wheels[i % 4],
        side = i % 2 ? 1 : -1
      const seed = rand(i * 79),
        phase = (t * (2 + seed) + rand(i * 17)) % 1
      const age = phase * 0.36,
        travel = age * (0.14 * speed + wind * 0.22 + seed * 8)
      const out = side * age * (1.8 + 6 * rand(i * 53))
      const y = age * (1.6 + 2.5 * seed - 4.9 * age)
      const p = wheel.center
      positions.setXYZ(
        i,
        p.x - travel * cos + out * sin,
        deckY + 0.04 + y,
        p.z + travel * sin + out * cos,
      )
      const alpha =
        wheel.loaded && age <= elapsed
          ? power * (1 - phase) * (0.34 + 0.33 * seed)
          : 0
      shape.setXY(
        i,
        0.09 + phase * (0.75 + seed),
        alpha * (wheel.nose ? 0.56 : 1),
      )
    }
    positions.needsUpdate = shape.needsUpdate = true
  }
  update.hide = () => (fan.visible = false)
  return Object.defineProperty(update, 'visible', { get: () => fan.visible })
}

// Two short rubber streaks grow along the landing heading while the main
// wheels spin up. Recompute length on seek, never paint into the deck texture.
export function rubber(effects) {
  const canvas = document.createElement('canvas')
  canvas.width = 256
  canvas.height = 32
  const ctx = canvas.getContext('2d')
  const fade = ctx.createLinearGradient(0, 0, 256, 0)
  fade.addColorStop(0, '#0000')
  fade.addColorStop(0.07, '#060604ef')
  fade.addColorStop(0.48, '#080806ab')
  fade.addColorStop(1, '#0000')
  ctx.fillStyle = fade
  for (let y = 0; y < 32; y++) {
    ctx.globalAlpha =
      Math.sin((Math.PI * y) / 32) * (0.6 + 0.4 * Math.cos(y * 1.7) ** 2)
    ctx.fillRect(0, y, 256, 1)
  }
  const material = new T.MeshBasicMaterial({
    map: new T.CanvasTexture(canvas),
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
  })
  const marks = [-1, 1].map(() => {
    const mesh = new T.Mesh(new T.PlaneGeometry(1, 0.34), material)
    mesh.isShade = true // Exclude the decal from mesh inspection.
    mesh.rotation.order = 'YXZ'
    mesh.rotation.x = -Math.PI / 2
    effects.add(mesh)
    return mesh
  })
  // start: where the wheels touched, or null before that. side: distance of the main
  // wheels from the center line.
  return (start, heading, distance, wet, side) => {
    const length = start ? Math.min(12, Math.max(0, distance)) : 0
    material.opacity = 0.88 - 0.34 * (wet || 0)
    marks.forEach((mark, i) => {
      mark.visible = length > 0.03
      if (!mark.visible) return
      mark.rotation.y = heading
      mark.scale.x = length
      mark.position
        .set(length / 2, 0, i === 0 ? -side : side)
        .applyAxisAngle(T.Object3D.DEFAULT_UP, heading)
        .add(start)
      mark.position.y = deckY + 0.005
    })
  }
}
