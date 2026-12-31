// I44. Steam on the four catapults. The Ford launches with electric motors and makes none.
// This is how a Nimitz-class deck looks, wanted by Bezalel because it looks better.
// Full mode below. Light uses its own timeline in lightsteam.js (sources in STEAM.md).
//   - the whole track, a little, all the time: the crew keeps it hot with steam
//   - around the shuttle, more, while an aircraft is hooked up behind a raised deflector
//   - behind the shuttle, a lot, during the stroke: the sealing strip opens where it passes
//   - the end of the track, one burst: the pistons run into the water brake
//   - the track after the shot, for about half a minute, less and less
// Every puff is moved here on the processor and drawn as one instance of one mesh.
import * as T from 'three'
import { lightSteam } from './lightsteam.js'
import { deckY } from './contact.js'

const COUNT = matchMedia('(pointer:coarse)').matches ? 900 : 2400,
  BINS = 27, // parts of a track, each with its own heat
  BEHIND = 3, // metres of steaming track aft of the shuttle's place
  COOL = 12, // seconds until a part of the track that was just shot gives a third
  { sin, cos, min, max, exp, hypot, random } = Math,
  clamp = T.MathUtils.clamp,
  smooth = T.MathUtils.smoothstep

// One picture of torn, cloudy noise that repeats at its edges. r and g: two layers.
function wisps(n = 256) {
  const data = new Uint8Array(n * n * 4)
  let seed = 90210
  const rnd = () => ((seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296)
  const layer = (at) => {
    const sum = new Float32Array(n * n)
    let total = 0
    for (let cells = 4, weight = 1; cells <= 64; cells *= 2, weight *= 0.56) {
      const grid = Float32Array.from({ length: cells * cells }, rnd)
      total += weight
      for (let y = 0; y < n; y++)
        for (let x = 0; x < n; x++) {
          const u = (x / n) * cells, v = (y / n) * cells,
            i = Math.floor(u), j = Math.floor(v),
            a = (u - i) ** 2 * (3 - 2 * (u - i)), b = (v - j) ** 2 * (3 - 2 * (v - j)),
            g = (p, q) => grid[(q % cells) * cells + (p % cells)]
          sum[y * n + x] += weight * ((g(i, j) * (1 - a) + g(i + 1, j) * a) * (1 - b) + (g(i, j + 1) * (1 - a) + g(i + 1, j + 1) * a) * b)
        }
    }
    sum.forEach((v, i) => (data[4 * i + at] = 255 * clamp((v / total - 0.5) * 1.9 + 0.5, 0, 1)))
  }
  layer(0)
  layer(1)
  for (let i = 3; i < data.length; i += 4) data[i] = 255
  const t = new T.DataTexture(data, n, n)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.minFilter = T.LinearMipmapLinearFilter
  t.magFilter = T.LinearFilter
  t.generateMipmaps = true
  t.needsUpdate = true
  return t
}

export function createSteam({ model, machinery, layer }) {
  const tracks = [1, 2, 3, 4].map((n) => {
    const s = machinery.parts['shuttle_' + n],
      jbd = machinery.parts['deflector_' + n]
    return { n, s, jbd, ready: 0, x: s.rest.x, z: s.rest.z, dx: s.dir.x, dz: s.dir.z, long: s.max, last: s.value, heat: new Float32Array(BINS), burst: 0, debt: 0 }
  })
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1)),
    center = new T.InstancedBufferAttribute(new Float32Array(COUNT * 3), 3).setUsage(T.DynamicDrawUsage),
    // size, opacity, turn, age from 0 to 1
    shape = new T.InstancedBufferAttribute(new Float32Array(COUNT * 4), 4).setUsage(T.DynamicDrawUsage),
    seeds = new T.InstancedBufferAttribute(Float32Array.from({ length: COUNT }, random), 1)
  geometry.instanceCount = COUNT
  geometry.setAttribute('center', center)
  geometry.setAttribute('shape', shape)
  geometry.setAttribute('seed', seeds)
  const uniforms = { lightMode: { value: false }, soft: { value: wisps() }, tint: { value: new T.Color() }, shade: { value: new T.Color() }, deck: { value: deckY } },
    material = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      vertexShader: `
        attribute vec3 center;attribute vec4 shape;attribute float seed;
        uniform float deck;
        varying vec2 at;varying vec3 look;varying float above,up;
        void main(){
          float c=cos(shape.z),s=sin(shape.z);
          vec4 p=modelViewMatrix*vec4(center,1.);
          at=mat2(c,s,-s,c)*position.xy*2.;
          vec2 q=position.xy*shape.x;p.xy+=q;
          // Height over the deck of this corner: steam ends softly where it meets the plate.
          vec3 rise=normalize((modelViewMatrix*vec4(0.,1.,0.,0.)).xyz);
          above=center.y-deck+dot(rise.xy,q);up=position.y*2.;
          // A puff in the face of the viewer must not fill the picture.
          look=vec3(shape.y*smoothstep(.5,.5+shape.x*.8,-p.z),shape.w,seed);
          gl_Position=projectionMatrix*p;
        }`,
      fragmentShader: `
        uniform sampler2D soft;uniform vec3 tint,shade;uniform bool lightMode;
        varying vec2 at;varying vec3 look;varying float above,up;
        void main(){
          float r=length(at);if(r>1.)discard;
          vec2 q=at*vec2(.13,.21)+vec2(look.z*7.13,look.z*3.71);
          // Two layers slide over each other: the puff churns while it lives.
          float a=texture2D(soft,q+vec2(look.y*.10,-look.y*.07)).r,b=texture2D(soft,q*2.1-vec2(look.y*.13,look.y*.09)).g;
          float cloud=a*.62+b*.38,body=1.-smoothstep(.15,1.,r);
          // It tears into rags as it gets older.
          float torn=smoothstep(.36+.16*look.y,.86+.08*look.y,cloud*(.40+.80*body)+.20*body);
          if(lightMode){
            // Break the circular outline into filaments, strongest near the lip.
            vec2 curl=texture2D(soft,q*1.5+vec2(.08,-.14)*look.y).rg-.5;
            float edge=texture2D(soft,q*3.6+curl*.22+look.y*.09).r;
            float wispy=cloud*.65+edge*.35;
            body=1.-smoothstep(.13,1.,r+.32*(.5-wispy));
            torn=smoothstep(.30+.12*look.y,.81,body*.32+wispy*.83);
          }
          float alpha=look.x*torn*body*smoothstep(-.02,.22,above);
          if(alpha<.003)discard;
          vec3 c=mix(shade,tint,clamp(.46+.30*up+(cloud-.5)*2.1+(look.z-.5)*.35,0.,1.));
          gl_FragColor=vec4(c,alpha);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
    cloud = new T.Mesh(geometry, material)
  cloud.name = 'Catapult_Steam'
  cloud.frustumCulled = false
  cloud.renderOrder = 4
  cloud.layers.set(layer)
  model.add(cloud)

  // x y z, speed along each, age, life, size at birth, growth, opacity, turn, spin
  const N = 13, P = new Float32Array(COUNT * N), free = Array.from({ length: COUNT }, (_, i) => i), alive = []
  let clock = 0, amount = 0, busy = 0
  // Light and Full share one draw call and texture. Keep stable noise keys
  // as the visible Light instances are packed into the front of the buffers.
  let visible = 0
  const keys = new T.InstancedBufferAttribute(new Float32Array(COUNT), 1).setUsage(T.DynamicDrawUsage)
  const light = lightSteam(tracks, COUNT === 900, (x, h, z, size, alpha, turn, age, seed) => {
    center.setXYZ(visible, x, deckY + h, z)
    shape.setXYZW(visible, size, alpha, turn, age)
    keys.setX(visible++, seed)
  })
  function puff(k, u, o) {
    if (!free.length) return
    const i = free.pop(), p = i * N, side = (random() - 0.5) * 0.25
    alive.push(i)
    P[p] = k.x + k.dx * u - k.dz * side
    P[p + 1] = deckY + 0.05
    P[p + 2] = k.z + k.dz * u + k.dx * side
    P[p + 3] = k.dx * (o.along || 0) + (random() - 0.5) * o.push
    P[p + 4] = o.rise * (0.5 + 0.8 * random())
    P[p + 5] = k.dz * (o.along || 0) + (random() - 0.5) * o.push
    P[p + 6] = 0
    P[p + 7] = o.life * (0.6 + 0.8 * random())
    P[p + 8] = o.size * (0.7 + 0.6 * random())
    P[p + 9] = o.grow * (0.7 + 0.6 * random())
    P[p + 10] = o.thick * (0.7 + 0.5 * random())
    P[p + 11] = 6.28 * random()
    P[p + 12] = (random() - 0.5) * 0.5
  }
  const chance = (rate, dt) => Math.floor(rate * dt + random())
  function emit(k, dt) {
    const v = k.s.value, moved = v - k.last, speed = moved / dt
    // The stroke. Slower moves are the shuttle coming back, or a jump to another moment.
    if (moved > 0 && speed > 4 && moved < 25) {
      const count = min(70, Math.ceil(moved * 2.6 * amount))
      for (let i = 0; i < count; i++)
        puff(k, k.last + moved * random() - 1.5, { rise: 2.6, push: 2.2, along: min(9, speed * 0.14), life: 19, size: 0.8, grow: 1.25, thick: 0.6 })
      for (let b = 0; b < BINS; b++) {
        const u = (b / (BINS - 1)) * k.long
        if (u <= v + 2 && u >= k.last - 4) k.heat[b] = 1
      }
      if (k.last < k.s.power && v >= k.s.power) k.burst = 1
    } else if (moved < -0.01 && moved > -5 && random() < dt * 9 * amount)
      puff(k, v, { rise: 0.9, push: 0.8, life: 8, size: 0.5, grow: 0.9, thick: 0.4 })
    k.last = v
    if (k.burst > 0.03) {
      for (let i = chance(75 * k.burst * amount, dt); i--; )
        puff(k, k.long - 7 * random(), { rise: 4.2, push: 3.4, life: 11, size: 1, grow: 1.7, thick: 0.6 })
      k.burst *= exp(-dt / 0.7)
    }
    // The hot track after a shot.
    const cool = exp(-dt / COOL)
    for (let b = 0; b < BINS; b++) {
      if (k.heat[b] > 0.02)
        for (let i = chance(3 * k.heat[b] * amount, dt); i--; )
          puff(k, ((b + random() - 0.5) / (BINS - 1)) * k.long, { rise: 1.1, push: 0.9, life: 13, size: 0.7, grow: 1.2, thick: 0.55 })
      k.heat[b] *= cool
    }
    // Always: thin threads from places that leak more than others, coming and going.
    for (let i = chance(24 * amount, dt); i--; ) {
      const u = random() * (k.long + BEHIND) - BEHIND,
        leak = 0.5 + 0.5 * sin(u * 0.83 + k.x) * sin(u * 0.31 + clock * 0.21)
      if (random() < 0.25 + leak) puff(k, u, { rise: 0.9, push: 0.5, life: 9, size: 0.6, grow: 0.8, thick: 0.72 })
    }
    // An aircraft is being hooked up.
    const goal = v < 0.5 ? max(k.jbd.value / k.jbd.max, busy === k.n ? 1 : 0) : 0,
      ready = (k.ready += (goal - k.ready) * (1 - exp(-dt / 1.2)))
    if (ready > 0.1)
      for (let i = chance(60 * ready * amount * (0.75 + 0.45 * sin(clock * 0.9 + k.x)), dt); i--; )
        puff(k, random() < 0.7 ? (random() + random() - 0.8) * 5 : random() * 22, { rise: 1.5, push: 1.6, life: 9, size: 0.75, grow: 1.05, thick: 0.85 })
  }
  function move(dt, wind, storm) {
    const t = clock
    for (let n = alive.length; n--; ) {
      const i = alive[n], p = i * N, age = (P[p + 6] += dt)
      if (age >= P[p + 7]) {
        shape.setXYZW(i, 0, 0, 0, 0)
        center.setXYZ(i, 0, -999, 0)
        alive[n] = alive[alive.length - 1]
        alive.pop()
        free.push(i)
        continue
      }
      const x = P[p], y = P[p + 1], z = P[p + 2], h = y - deckY,
        // Close to the plate the wind over the deck is slow. That is where steam stays.
        flow = wind * (0.13 + 0.55 * smooth(h, 0.3, 7)),
        gust = 0.4 + 0.6 * smooth(h, 0, 2.5),
        // Eddies of three sizes that wander aft with the wind. The sideways motion is the
        // curl of a flow function, so that it stirs the steam and never gathers it in balls.
        a = (x + 1.4 * t) * 0.55, b = z * 0.6 + 0.35 * t, c = (x + 2.2 * t) * 0.2, d = z * 0.23 - 0.13 * t,
        e = (x + z * 0.6 + 1.9 * t) * 1.15, f = (z - x * 0.6) * 1.15 + 0.8 * t
      let gx = -flow + gust * (1.15 * sin(a) * cos(b) + 1.5 * sin(c + 1.3) * cos(d) + 0.45 * sin(e) * cos(f)),
        gy = 0.5 * exp(-age / 4) + gust * 0.55 * sin(a * 0.9 - b * 0.7 + 0.8 * h) - 0.3 * smooth(h, 2.5, 7),
        gz = -gust * (1.05 * cos(a) * sin(b) + 1.3 * cos(c + 1.3) * sin(d) + 0.45 * cos(e) * sin(f))
      // A raised deflector stands in the way: steam piles up before it, rolls over the top
      // and round the ends.
      for (const k of tracks) {
        const up = k.jbd.value / k.jbd.max
        if (up < 0.15) continue
        const q = k.jbd.rest || k.jbd.node.position, tall = 3.5 * up, ahead = x - (q.x - h * 0.84), off = z - q.z
        if (ahead < -0.4 || ahead > 5 || Math.abs(off) > 6 || h > tall + 1) continue
        const near = 1 - ahead / 5
        gx += flow * near * 1.05
        gy += 1.5 * near * near * smooth(h, 0.2, tall)
        gz += Math.sign(off || 1) * 1.3 * near * smooth(Math.abs(off), 0, 5)
      }
      const pull = 1 - exp(-dt * 1.5)
      P[p + 3] += (gx - P[p + 3]) * pull
      P[p + 4] += (gy - P[p + 4]) * pull
      P[p + 5] += (gz - P[p + 5]) * pull
      P[p] += P[p + 3] * dt
      P[p + 1] = max(deckY + 0.05, y + P[p + 4] * dt)
      P[p + 2] += P[p + 5] * dt
      P[p + 11] += P[p + 12] * dt
      const k = age / P[p + 7], size = P[p + 8] + P[p + 9] * age ** 0.72,
        thin = min(1, age / 0.35) * (1 - k) ** 1.25 * P[p + 10] * (1 - 0.45 * storm)
      center.setXYZ(i, P[p], P[p + 1] + size * 0.22, P[p + 2])
      shape.setXYZW(i, size * 1.55, thin, P[p + 11], k + age * 0.06)
    }
  }
  function clear() {
    light.clear()
    visible = 0
    if (amount === 0.45) {
      geometry.instanceCount = 0
      shape.array.fill(0)
    }
    for (const i of alive.splice(0)) {
      shape.setXYZW(i, 0, 0, 0, 0)
      free.push(i)
    }
    for (const k of tracks) k.heat.fill(0), (k.burst = 0), (k.ready = 0), (k.last = k.s.value)
    center.needsUpdate = shape.needsUpdate = true
  }
  const day = new T.Color(0.80, 0.82, 0.84), dusk = new T.Color(0.80, 0.58, 0.44), night = new T.Color(0.105, 0.112, 0.128),
    low = new T.Color(0.40, 0.44, 0.50), lowDusk = new T.Color(0.27, 0.24, 0.31), lowNight = new T.Color(0.022, 0.026, 0.038)
  // dt: seconds of the scene. wind: m/s over the deck. weather: env() of the viewer.
  // taken: the catapult with an aircraft on it, if no raised deflector tells so yet.
  function step(dt, wind, weather, taken = 0, shot = null) {
    busy = taken
    cloud.visible = amount > 0
    if (!amount) return
    const { night: n = 0, dusk: d = 0, storm = 0, flash = 0 } = weather
    uniforms.tint.value.copy(day).lerp(dusk, d).lerp(night, n).multiplyScalar(1 - 0.3 * storm * (1 - n)).addScalar(0.4 * flash)
    uniforms.shade.value.copy(low).lerp(lowDusk, d).lerp(lowNight, n).multiplyScalar(1 - 0.3 * storm * (1 - n)).addScalar(0.25 * flash)
    if (amount === 0.45) {
      visible = 0
      light.draw(dt, wind, storm, shot)
      geometry.instanceCount = visible
      center.needsUpdate = shape.needsUpdate = keys.needsUpdate = true
      return
    }
    if (!(dt > 0)) return
    // Long steps are cut up, so that a fast deck does not tear the clouds apart.
    const parts = min(8, Math.ceil(dt / 0.05)), h = min(dt, 0.8) / parts
    for (let i = 0; i < parts; i++) {
      clock += h
      for (const k of tracks) {
        const to = k.s.value
        if (parts > 1) {
          // Follow the shuttle through the long step too.
          k.s = { ...k.s, value: k.last + (to - k.last) / (parts - i) }
          emit(k, h)
          k.s = k.part
        } else emit(k, h)
      }
      move(h, wind, storm)
    }
    center.needsUpdate = shape.needsUpdate = true
  }
  for (const k of tracks) k.part = k.s
  return {
    step,
    clear,
    get amount() {
      return amount
    },
    // The panel keeps its original Off / Light / Full values.
    set amount(v) {
      // The shuttles may have moved while it was off: switching on must not count that as a shot.
      if (!amount || !v || (v === 0.45) !== (amount === 0.45)) clear()
      uniforms.lightMode.value = v === 0.45
      geometry.setAttribute('seed', v === 0.45 ? keys : seeds)
      geometry.instanceCount = v === 0.45 ? visible : COUNT
      amount = v
      cloud.visible = v > 0
    },
    state: () => ({ alive: amount === 0.45 ? visible : alive.length, amount }),
  }
}
