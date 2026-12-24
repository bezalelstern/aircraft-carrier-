import * as T from 'three'
import { deckY } from './contact.js'

// One pooled draw for the four wheel fans. Derive phase and drift from flight
// time so a seek does not leave old particles in front of the aircraft.
export function runwaySpray(effects, wheels, texture) {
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
  const update = (t, angle, speed, { wet, night, flash }, wind, elapsed) => {
    fan.material.uniforms.lightLevel.value = 1 - .88 * night + .32 * flash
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
  return Object.defineProperty(update, 'visible', { get: () => fan.visible })
}
