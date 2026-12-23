import * as THREE from 'three'
import { registerExperience } from '../../Ocean/main.js'
import { parseModel, DECK as deckLayer } from '../../Ocean/carrier.js'
import { launch, landing } from '../../Simulation/Web/sim.js'
import { jetSound, wake } from '../../Aircraft/F18F/Viewer/sound.js'
import { deckSound } from '../../Simulation/Web/deck.js'
import idle from '../../Aircraft/F18F/Viewer/sound/idle.mp3'
import turbine from '../../Aircraft/F18F/Viewer/sound/turbine.mp3'
import active from 'active-jet'
import rig from '../../Aircraft/F18F/Web/F18F-rig.json'
import placement from '../../Aircraft/Layout/Placement.json'

const $ = (id) => document.getElementById(id),
  V = (...args) => new THREE.Vector3(...args)
const { clamp, lerp: mix, smoothstep } = THREE.MathUtils,
  D = Math.PI / 180,
  KT = 0.514444
const L1 = placement.active_in_B.L1,
  DECK = 20.02
const TRACK = {
  launch: { p: V(L1.x, 0, -L1.y), a: L1.heading * D },
  landing: { p: V(60.83, 0, -1.83), a: 9.09 * D },
}
const WIRE = [0, 12.39, 25.3]
const at = (m, s, off, h) =>
  V(s, h + DECK, -off)
    .applyAxisAngle(V(0, 1, 0), TRACK[m].a)
    .add(TRACK[m].p)
const mark = (ids, id) =>
  ids.forEach((x) => $(x).setAttribute('aria-pressed', x === id))
registerExperience(
  async ({
    model,
    cam,
    c,
    move,
    arrange,
    view: cameraView,
    shadows,
    deck: getDeck,
    play,
  }) => {
    const weather = $('weather'),
      sceneButton = document.createElement('button')
    sceneButton.id = 'sceneButton'
    weather.prepend(sceneButton)
    function compact(flag) {
      weather.classList.toggle('compact', flag)
      sceneButton.setAttribute('aria-expanded', !flag)
      sceneButton.textContent = flag ? 'Sea & lighting  +' : 'Sea & lighting  −'
    }
    sceneButton.onclick = () => compact(!weather.classList.contains('compact'))
    compact(innerWidth < 1000 || innerHeight < 690)
    const jet = await parseModel(active),
      jetRoot = new THREE.Group(),
      node = {},
      flames = [],
      glow = []
    jetRoot.add(jet)
    model.add(jetRoot)
    jetRoot.visible = false
    jetRoot.rotation.order = 'YZX'
    jet.traverse((o) => {
      if (rig.nodes[o.name]) node[o.name] = o
      if (!o.isMesh) return
      o.castShadow = o.receiveShadow = true
      const m = o.material
      if (m.name === 'Glass' || m.name === 'HUD') {
        m.transparent = true
        m.opacity = 0.26
        m.depthWrite = false
        o.castShadow = false
      }
    })
    const motion = model
      .getObjectByName('CVN78_Ford')
      .userData.motions.find((x) => x.id === 'shuttle_2')
    const shuttle = model.getObjectByName(motion.node),
      rest = shuttle.position.clone(),
      axis = V().fromArray(motion.axis)
    const effects = new THREE.Group()
    model.add(effects)
    const HALF = 16.67,
      cables = [],
      puffs = []
    const scene = effects
    const puffT = (() => {
      const c = document.createElement('canvas')
      c.width = c.height = 64
      const x = c.getContext('2d'),
        g = x.createRadialGradient(32, 32, 2, 32, 32, 31)
      g.addColorStop(0, 'rgba(255,255,255,.8)')
      g.addColorStop(1, 'rgba(255,255,255,0)')
      x.fillStyle = g
      x.fillRect(0, 0, 64, 64)
      return new THREE.CanvasTexture(c)
    })()
    for (let i = 0; i < 14; i++) {
      const s = new THREE.Sprite(
        new THREE.SpriteMaterial({
          map: puffT,
          color: '#cfd4d6',
          transparent: true,
          depthWrite: false,
        }),
      )
      s.visible = false
      scene.add(s)
      puffs.push(s)
    }
    for (let i = 0; i < 2; i++) {
      const cable = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.045, 1, 10),
        new THREE.MeshStandardMaterial({ color: 0xc4c8c6 }),
      )
      effects.add(cable)
      cables.push(cable)
    }
    effects.visible = false
    effects.traverse((o) => o.layers.set(deckLayer))
    function span(m, a, b) {
      m.position.copy(a).add(b).multiplyScalar(0.5)
      m.scale.set(1, a.distanceTo(b), 1)
      m.quaternion.setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize())
    }
    const runs = { launch: launch(), landing: landing() }
    let mode,
      run,
      t = 0,
      duration = 0,
      view = 'follow',
      original = getDeck(),
      ended = false
    const MP3 = [idle.buffer, turbine.buffer]
    // Adapted from the standalone viewer. Use the same pose tables and 60 Hz samples.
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
    function flame(y, z) {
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
      g.position.set(-5.95, y, z)
      jet.add(g)
      flames.push(g)
    }
    flame(2.12, 0.445)
    flame(2.12, -0.445)
    jetRoot.traverse((o) => o.layers.set(deckLayer))
    // Pose tables: each control adds its own small rotation and shift to the nodes that it moves
    const qa = new THREE.Quaternion(),
      qb = new THREE.Quaternion()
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
              V(0, 0, 1),
              -(p.roll_m || 0) / (/NLG/.test(n) ? 0.28 : 0.396),
            ),
          )
    }
    const val = (k, s = t) => {
      const a = run[k],
        x = clamp(s * 60, 0, a.length - 1.001),
        i = Math.floor(x)
      return mix(a[i], a[i + 1], x - i)
    }
    const jetAt = (s) => at(mode, val('x', s), 0, val('z', s))
    // ---------------------------------------------------------------- sound: starts after a tap, silent while paused
    let ctx,
      eng,
      deck,
      heard = false,
      prevT = 0,
      prevRun,
      nextS = 0
    const camOld = V(),
      jetOld = V(),
      nz = V(),
      off_ = V(),
      rt = V(),
      fw = V()
    const spot = (p) => {
      off_.copy(p).sub(cam.position)
      const dist = off_.length()
      return {
        dist,
        pan:
          off_.dot(rt.set(1, 0, 0).applyQuaternion(cam.quaternion)) /
          Math.max(dist, 4),
      }
    }
    function events() {
      // [time, sound, place, level, pitch]
      const S = run.sum,
        g = (a, ...b) => (a == null ? [] : [[a, ...b]])
      if (mode === 'launch')
        return [
          [2.78, 'clank', 'jbd', 0.35, 0.8],
          [3.0, 'latch', 'jet', 0.35, 1],
          [S.t0, 'clank', 'jet', 0.65, 1.1],
          [S.t0 + 0.01, 'thump', 'cat', 0.7, 1.2],
          [S.rel, 'brake', 'cat', 1.5, 1],
          ...g(S.off && S.off + 1.6, 'latch', 'jet', 0.3, 0.9),
          ...g(S.off && S.off + 7.1, 'thump', 'jet', 0.35, 1.5),
          [S.t0 + 5.7, 'clank', 'jbd', 0.4, 0.75],
        ]
      let n = null
      for (let i = Math.ceil(S.td * 60); i < run.nc.length; i++)
        if (run.nc[i] > 0.08) {
          n = i / 60
          break
        }
      return [
        [S.td, 'chirp', 'jet', 1.0, 1],
        [S.td + 0.035, 'chirp', 'jet', 0.8, 1.12],
        [S.td, 'slam', 'jet', 1, 1],
        [S.td + 0.032, 'slam', 'jet', 0.55, 1.12],
        ...g(n, 'slam', 'jet', 0.5, 1.3),
        ...g(n && n + 0.01, 'chirp', 'jet', 0.4, 1.3),
        ...g(S.hit, 'wire', 'wire', 1.7, 1),
        ...g(S.hit && S.hit + 0.02, 'clank', 'jet', 0.6, 0.8),
        ...g(S.stop && S.stop + 0.25, 'clank', 'wire', 0.45, 0.7),
        ...g(S.stop && S.stop + 4.0, 'latch', 'jet', 0.4, 0.8),
        ...g(S.stop && S.stop + 11.0, 'clank', 'jet', 0.3, 1.5),
      ]
    }
    function hear(at, playNow = true) {
      const S = run.sum,
        L = mode === 'launch',
        j = nz.set(-6, 2.1, 0).applyMatrix4(jetRoot.matrixWorld),
        e = spot(j)
      off_.multiplyScalar(-1)
      const angle =
        Math.acos(
          clamp(
            off_.dot(fw.set(-1, 0, 0).transformDirection(jetRoot.matrixWorld)) /
              Math.max(e.dist, 0.01),
            -1,
            1,
          ),
        ) / D
      const gap = t - prevT,
        jump = prevRun !== run || gap < -0.001 || gap > 0.4,
        cut = jump || cam.position.distanceTo(camOld) - j.distanceTo(jetOld) > 5
      camOld.copy(cam.position)
      jetOld.copy(j)
      const inside = view === 'pilot',
        slo = false,
        dv = (k) =>
          (val(k, t + 0.02) - val(k, Math.max(0, t - 0.02))) /
          (t < 0.02 ? t + 0.02 : 0.04),
        x = val('x')
      const E = {
        dry: Math.max(
          clamp(val('thr'), 0, 1) ** 0.55,
          L || t > S.td ? 0 : 0.64,
        ),
        ab: val('ab'),
      }
      eng.update(
        {
          engines: [E, E],
          dist: e.dist,
          angle,
          pan: e.pan,
          air: false,
          slow: slo,
          inside,
          cut,
          quiet: jump,
          front: 0.42,
        },
        at,
      )
      const w = S.wire >= 0 ? WIRE[S.wire] : 0,
        on = t >= S.hit && !(t >= S.stop),
        deckRoll = L
          ? S.off && t > S.off
            ? 0
            : val('vdeck')
          : t > S.td && !(S.off && t > S.off)
            ? val('vdeck')
            : 0
      deck.update(
        {
          places: {
            cat: spot(at_('launch', 6.62 + (L ? val('shut') : 0))),
            jbd: spot(model.localToWorld(V(204, 21, -3.3))),
            jet: spot(jetRoot.getWorldPosition(V())),
            wire: spot(at_('landing', w)),
          },
          speeds: {
            shuttle: L && t >= S.t0 ? Math.max(0, dv('shut')) : 0,
            jbd: L ? dv('jbd') : 0,
            gear: dv('gear'),
            flaps: dv('flaps'),
            fold: dv('fold'),
            hook: L || t < S.stop ? 0 : dv('hook'),
            pay: !L && on ? val('vdeck') : 0,
          },
          roll: deckRoll,
          scrape:
            !L &&
            t > S.td &&
            val('hook') > 0.3 &&
            (S.hit == null || t < S.hit + 0.05)
              ? 1
              : 0,
          wind: S.wind,
          inside,
          slow: slo,
          cut,
        },
        at,
      )
      if (playNow && !jump)
        for (const [a, n, p, g, r] of events())
          if (a > prevT && a <= t)
            n === 'slam'
              ? deck.slam(g, at + 0.004, r, inside)
              : deck.hit(n, p, g * (inside ? 0.6 : 1), at + 0.004, r)
      prevT = t
      prevRun = run
    }
    const at_ = (m, s) => model.localToWorld(at(m, s, 0, 0.3))
    async function build(c) {
      const [i, j] = await Promise.all(
        MP3.map((b) => c.decodeAudioData(b.slice(0))),
      ) // last stage: linear up to 0.7, then a soft knee that never passes 0.95
      const pre = c.createGain(),
        end = c.createWaveShaper(),
        k = new Float32Array(4097)
      for (let n = 0; n < 4097; n++) {
        const x = (n / 2048 - 1) * 2.5,
          a = Math.abs(x)
        k[n] =
          Math.sign(x) *
          (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25))
      }
      pre.gain.value = 0.4
      end.curve = k
      pre.connect(end).connect(c.destination)
      eng = jetSound(c, pre, { idle: i, turbine: j })
      deck = deckSound(c, eng.bus, eng.noise, eng)
    }
    $('audio').onclick = async () => {
      const btn = $('audio')
      btn.disabled = true
      try {
        if (!ctx) {
          wake()
          ctx = new AudioContext()
          await ctx.resume()
          await build(ctx)
        }
        heard = !heard
        if (heard) await ctx.resume()
        else await ctx.suspend()
        btn.setAttribute('aria-pressed', heard)
        btn.textContent = heard ? 'Sound on' : 'Sound off'
      } catch (e) {
        btn.textContent = 'Audio unavailable'
        console.warn(e)
        heard = false
      } finally {
        btn.disabled = false
      }
    }
    document.addEventListener('visibilitychange', () => {
      if (heard) document.hidden ? ctx.suspend() : ctx.resume()
    })
    function apply() {
      const x = val('x'),
        S = run.sum,
        L = mode === 'launch'
      jetRoot.position.copy(jetAt(t))
      jetRoot.rotation.set(0, TRACK[mode].a, val('th'))
      const roll_m = L
        ? Math.min(x, S.offX ?? x)
        : Math.max(0, x - val('x', S.td))
      pose({
        gear: val('gear'),
        main_compress: val('mc'),
        nose_compress: val('nc'),
        launch_bar: val('bar'),
        hook: val('hook'),
        flaps: val('flaps'),
        pitch: val('pitch'),
        roll: val('roll'),
        rudder: val('rudder'),
        wing_fold: val('fold'),
        roll_m,
      })
      const ab = val('ab')
      flameM.uniforms.p.value = ab
      flameM.uniforms.time.value = t
      for (const f of flames)
        f.children.forEach((c, i) => {
          c.visible = i < 2 ? ab > 0.01 : true
          if (i < 2) c.scale.x = 0.55 + 0.45 * ab + 0.03 * Math.sin(t * 61 + i)
        })
      for (const d of glow)
        d.material.opacity = 0.05 + 0.25 * val('thr') + 0.7 * ab
      const hz = L ? 0 : val('hz'),
        w = S.wire
      for (const cable of cables) cable.visible = hz > 0
      if (hz > 0) {
        const hook = at(mode, val('hx'), 0, hz)
        span(cables[0], at(mode, WIRE[w], HALF, 0.06), hook)
        span(cables[1], at(mode, WIRE[w], -HALF, 0.06), hook)
      }
      puffs.forEach((p, i) => {
        const k = L || S.td == null ? -1 : t - S.td - Math.floor(i / 2) * 0.035,
          sd = i % 2 ? 1 : -1
        p.visible = k > 0 && k < 1.3
        if (p.visible) {
          const q = at(
            mode,
            val('x', S.td) + Math.floor(i / 2) * 1.7 - k * 9,
            sd * 1.6 + Math.sin(i * 7) * k * 0.5,
            0.25 + k * 1.1,
          )
          p.position.copy(q)
          p.scale.setScalar(0.7 + k * 3.4)
          p.material.opacity = 0.42 * (1 - k / 1.3)
        }
      })
      // The ship is offset from the ocean origin and moves with the waves.
      // Fade out deck motion as the aircraft leaves the immediate vicinity.
      const free = L
        ? smoothstep(t, S.off, S.off + 3)
        : 1 - smoothstep(t, S.td - 4, S.td - 0.1)
      if (free > 0) {
        const world = jetRoot.position.clone().add(model.position)
        jetRoot.position.lerp(model.worldToLocal(world), free)
        const inv = model.getWorldQuaternion(new THREE.Quaternion()).invert()
        jetRoot.quaternion.premultiply(new THREE.Quaternion().slerp(inv, free))
      }
      move('deflector_2', L ? 50 * val('jbd') : 50)
      shuttle.position
        .copy(rest)
        .addScaledVector(axis, L ? clamp(val('shut'), 0, motion.max) : 0)
      jetRoot.updateWorldMatrix(true, true)
      if (view !== 'orbit') {
        const w = jetRoot.getWorldPosition(V()),
          wide = clamp(1.2 / cam.aspect, 1, 1.65)
        const offset = view === 'side' ? V(6, 6, 31) : V(-29, 8, L ? 12 : 4)
        offset.multiplyScalar(wide).applyAxisAngle(V(0, 1, 0), TRACK[mode].a)
        cam.position.copy(w).add(offset)
        c.target.copy(w).y += 3.4
        cam.fov = cam.aspect < 1 ? 58 : 40
        cam.updateProjectionMatrix()
        cam.lookAt(c.target)
      }
      $('phase').textContent = ended
        ? 'Complete'
        : L
          ? t < S.t0
            ? 'On deck'
            : t < S.off
              ? 'Launching'
              : 'Climb'
          : t < S.td
            ? 'Approach'
            : t < S.stop
              ? 'Touchdown'
              : 'On deck'
      $('stamp').textContent = t.toFixed(1) + ' / ' + duration.toFixed(1) + ' s'
      $('seek').value = t
    }
    function choose(key) {
      view = key
      c.enabled = !mode || view === 'orbit'
      mark(['follow', 'side', 'orbit'], key)
    }
    function stop() {
      if (!mode) return
      mode = null
      effects.visible = jetRoot.visible = false
      shuttle.position.copy(rest)
      eng?.setVolume(0)
      arrange(original)
      c.enabled = true
      $('ops').querySelector('footer').hidden = true
      mark(['explore', 'launch', 'landing'], 'explore')
      cameraView(document.querySelector('nav select').value)
    }
    function start(key) {
      if (!mode) original = getDeck()
      compact(true)
      mode = key
      run = runs[key]
      t = 0
      ended = false
      prevRun = null
      duration = run.x.length / 60
      $('seek').max = duration
      effects.visible = jetRoot.visible = true
      arrange('flight', true)
      choose('follow')
      mark(['explore', 'launch', 'landing'], key)
      $('ops').querySelector('footer').hidden = false
      play()
      apply()
      shadows.redraw()
    }
    function seek(x) {
      if (mode) {
        t = clamp(x, 0, duration)
        ended = t >= duration
        apply()
        shadows.redraw()
      }
    }
    for (const key of Object.keys(runs)) $(key).onclick = () => start(key)
    for (const key of ['orbit', 'side', 'follow'])
      $(key).onclick = () => choose(key)
    $('explore').onclick = stop
    $('again').onclick = () => start(mode)
    $('seek').oninput = (e) => seek(+e.target.value)
    const nav = document.querySelector('nav')
    new MutationObserver(() => ($('ops').hidden = nav.hidden)).observe(nav, {
      attributes: true,
      attributeFilter: ['hidden'],
    })
    $('ops').hidden = nav.hidden
    if (location.search.includes('qa'))
      window.flightQA = {
        start,
        stop,
        seek,
        state: () => ({
          mode,
          t,
          view,
          nodes: Object.keys(node).length,
          jet: jetRoot.position.toArray(),
          slide: shuttle.position.distanceTo(rest),
          audio: ctx?.state,
        }),
      }
    return {
      stop,
      free: () => choose('orbit'),
      tracking: () => mode && view !== 'orbit',
      tick(dt, paused) {
        if (!mode) return
        if (!ended && dt) {
          t = Math.min(duration, t + dt)
          ended = t >= duration
          shadows.redraw()
        }
        apply()
        if (heard && eng && deck) {
          eng.setVolume(paused || ended ? 0 : 0.52)
          if (!paused && !ended) hear(ctx.currentTime, true)
        }
      },
    }
  },
)
