// The two flight sequences: catapult launch from any of the four catapults and an
// arrested landing. Simulation/Web/sim.js computes the launch. Landing/Web/recovery.js
// computes the landing: a pilot in gusts, the hook, the wire and the landing officer.
import { wire } from '../../Landing/Web/wire.js'
import * as THREE from 'three'
import { DECK as deckLayer } from '../../Ocean/carrier.js'
import { createAid } from './aid.js'
import { halo } from './jet.js'
import { launch } from '../../Simulation/Web/sim.js'
import { recover } from '../../Landing/Web/recovery.js'
import placement from '../../Aircraft/Layout/Placement.json'

const V = (...args) => new THREE.Vector3(...args)
const { clamp, lerp: mix, smoothstep } = THREE.MathUtils,
  D = Math.PI / 180,
  KT = 0.514444,
  DECK = 20.02

export function createFlight({ model, jet, machinery, audio, supported, night }) {
  const L1 = placement.active_in_B.L1,
    shuttle2 = machinery.parts.shuttle_2
  // Distance from the aircraft origin to the shuttle at rest, as parked on catapult 2.
  const lead = shuttle2.rest
    .clone()
    .sub(V(L1.x, shuttle2.rest.y, -L1.y))
    .dot(shuttle2.dir)
  const catapults = {}
  for (const n of [1, 2, 3, 4]) {
    const s = machinery.parts['shuttle_' + n]
    const p = s.rest.clone().addScaledVector(s.dir, -lead).setY(0)
    catapults[n] = { p, a: Math.atan2(-s.dir.z, s.dir.x) }
  }
  // How far the deck continues ahead of each start, measured on the model.
  for (const c of Object.values(catapults)) {
    let s = 60
    const q = V()
    while (
      s < 200 &&
      (q
        .set(s, 0, 0)
        .applyAxisAngle(V(0, 1, 0), c.a)
        .add(c.p),
      supported(q.x, q.z))
    )
      s += 0.5
    c.end = s
  }
  // Share the E04 renderer and deck coordinates with the Landing viewer.
  const wires = Object.values(machinery.parts)
    .filter((row) => row.type === 'wire')
    .map((row) => wire(THREE, model, { ...row, node: row.node.name }))
  if (wires.length !== 3)
    throw Error('Flight Deck I03 requires three E04 recovery wires')
  const first = wires[0]
  const WIRE = wires.map((w) => w.mid.clone().sub(first.mid).dot(first.U))
  // The wires' middle lies this far to port of the painted center line.
  const YC = -0.58
  const center = first.mid.clone().setY(0).addScaledVector(first.port, -YC)
  const TRACK = {
    launch: catapults[2],
    landing: { p: center, a: Math.atan2(-first.U.z, first.U.x) },
  }
  const at = (m, s, off, h) =>
    V(s, h + DECK, -off)
      .applyAxisAngle(V(0, 1, 0), TRACK[m].a)
      .add(TRACK[m].p)

  const effects = new THREE.Group(),
    puffs = []
  model.add(effects)
  // Evaluate from absolute playback time so rewind never carries a previous pull.
  function updateWires(S) {
    for (const [i, w] of wires.entries()) {
      if (!S || S.hit == null || i !== S.wire || t < S.hit) w.set()
      else {
        const k = t - S.hit
        if (t < S.let)
          w.set({
            run: val('run'),
            side: val('hy') - YC,
            up: val('hz'),
            kink: val('kink'),
            phase: val('since'),
            k,
            tension: val('tension'),
          })
        else {
          // The hook has let go: the engine winds the slack wire back.
          const q = t - S.let,
            left = 1 - smoothstep(q, 0, w.m.back)
          w.set({
            run: S.left * left,
            side: S.leftY * left,
            up: mix(S.up, 0.05, smoothstep(q, 0, 0.35)) + 0.08 * smoothstep(q, w.m.back - 1, w.m.back),
            tension: 1.2e4,
            loose: Math.exp(-q / 2.2) * (1 - smoothstep(q, 14, 19)),
            t: q,
          })
        }
      }
      machinery.parts[w.m.id].value = w.run
    }
  }
  updateWires(null)
  // By hand, from the deck panel: a pull straight along the landing line.
  for (const w of wires)
    machinery.parts[w.m.id].pull = (run) => w.set({ run, up: 0.13 })
  // The ball of the landing aid shows how far the jet is off its glide path.
  const ball = machinery.parts.landing_ball
  const aid = createAid({ model, ball, astern: first.U.clone().negate(), map: halo() })
  function updateBall(S) {
    const deg = S ? onBall() : null,
      v = deg == null ? 0 : clamp(deg / (ball.degrees / 2), -1, 1)
    if (Math.abs(ball.value - v * ball.max) > 1e-4) machinery.set('landing_ball', v * ball.max)
    const on = !!S && S.wave != null && t > S.wave && t < S.wave + 5
    aid.signal(on, on && Math.floor((t - S.wave) * 3.4) % 2 === 0)
  }
  // Where the lens stands: metres forward along the landing line and to port of it.
  const LENS = (() => {
    const p = ball.rest.clone().sub(at('landing', 0, 0, 0))
    return [p.dot(first.U), p.dot(first.port)]
  })()
  // What the pilot sees, in degrees above the 3.5 degree path. Null once past the lens.
  const onBall = () => {
    const S = run.sum
    return mode !== 'landing' || t > Math.min(S.td, S.off ?? S.td) || val('x') > LENS[0] - 14
      ? null
      : val('ball')
  }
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
    effects.add(s)
    puffs.push(s)
  }
  effects.visible = false
  effects.traverse((o) => o.layers.set(deckLayer))

  // Conditions the panel can change. Wind is over the deck, in knots.
  const settings = {
    catapult: 2,
    launch: { mass: 26000, wind: 25 },
    // rough: gusts and swell, 0..1. pass: another number is another set of gusts.
    landing: { mass: 19500, wind: 25, aim: 0, off: 0, rough: 0.3, pass: 1, waveAt: null },
  }
  const cache = new Map()
  function solve(mode, s = settings[mode]) {
    const key = [mode, settings.catapult, ...Object.values(s)].join()
    if (cache.size > 40) cache.clear()
    if (!cache.has(key))
      cache.set(
        key,
        mode === 'launch'
          ? launch({
              mass: s.mass,
              wind: s.wind * KT,
              deckEnd: catapults[settings.catapult].end,
            })
          : pass(s),
      )
    return cache.get(key)
  }
  function pass(s) {
    const r = recover({
        mass: s.mass,
        wind: s.wind * KT,
        aim: s.aim,
        off: s.off,
        rough: s.rough,
        seed: s.pass,
        waveAt: s.waveAt,
        wires: WIRE,
        half: first.m.half,
        yc: YC,
        xs: center.x,
        lens: LENS,
      }),
      S = r.sum
    // Without a touchdown every later event stays in the future.
    S.td ??= Infinity
    // When the wheels would have touched, so that a wave-off changes nothing before it.
    S.due = Number.isFinite(S.td) ? S.td : s.waveAt == null ? 13.1 : solve('landing', { ...s, waveAt: null }).sum.due
    if (S.hit != null) {
      let i = r.hz.length - 1
      while (i > 0 && !(r.hz[i] > 0)) i--
      S.let = i / 60
      S.left = r.run[i]
      S.leftY = r.hy[i] - YC
      S.up = r.hz[i]
    }
    return r
  }

  let mode = null,
    run = null,
    t = 0,
    duration = 0,
    cat = 2,
    prevT = 0,
    prevRun = null
  const val = (k, s = t) => {
    const a = run[k]
    if (!a) return 0 // the landing has no gear or launch bar travel
    const x = clamp(s * 60, 0, a.length - 1.001),
      i = Math.floor(x)
    return mix(a[i], a[i + 1], x - i)
  }

  function start(key, again) {
    if (mode === 'launch') release()
    mode = key
    if (!again) settings.landing.waveAt = null
    TRACK.launch = catapults[(cat = settings.catapult)]
    run = solve(key)
    t = 0
    prevRun = null
    duration = run.x.length / 60
    if (mode === 'launch') machinery.halt(cat)
    // The deck is made ready: wires in place, barricade down.
    for (const id of ['wire_1', 'wire_2', 'wire_3', 'barricade'])
      if (machinery.parts[id]) {
        machinery.cancel(id)
        machinery.set(id, 0)
      }
    jet.number(L1.modex)
    effects.visible = jet.root.visible = true
    apply()
  }
  // Return the catapult to rest.
  function release() {
    machinery.set('shuttle_' + cat, 0)
    machinery.set('deflector_' + cat, 0)
  }
  function stop() {
    if (!mode) return
    if (mode === 'launch') release()
    updateWires(null)
    updateBall(null)
    mode = null
    effects.visible = jet.root.visible = false
    audio.engine?.setVolume(0)
  }

  function apply() {
    const x = val('x'),
      S = run.sum,
      L = mode === 'launch'
    const root = jet.root
    root.position.copy(at(mode, x, val('y'), val('z')))
    root.rotation.set(L ? 0 : val('roll'), TRACK[mode].a + val('yaw'), val('th'))
    const roll_m = L
      ? Math.min(x, S.offX ?? x)
      : Math.max(0, x - val('x', S.td))
    jet.pose({
      gear: val('gear'),
      main_compress: val('mc'),
      nose_compress: val('nc'),
      launch_bar: val('bar'),
      hook: val('hook'),
      flaps: val('flaps'),
      pitch: val('pitch'),
      roll: val(L ? 'roll' : 'ail'),
      rudder: val('rudder'),
      wing_fold: val('fold'),
      roll_m,
    })
    // The starboard burner lights 0.16 s after the port one. The flash comes from how
    // fast it grows, so that seeking back and forth shows the same picture.
    jet.engines(
      [0, 0.16].map((lag) => {
        const at = Math.max(0, t - lag),
          ab = val('ab', at),
          rise = (ab - val('ab', Math.max(0, at - 0.12))) / 0.12
        return { ab, throttle: val('thr'), kick: clamp(rise * 0.35 * (1 - ab), 0, 1) }
      }),
      t,
      night(),
    )
    updateWires(L ? null : S)
    updateBall(L ? null : S)
    puffs.forEach((p, i) => {
      const k = L || S.td == null ? -1 : t - S.td - Math.floor(i / 2) * 0.035,
        sd = i % 2 ? 1 : -1
      p.visible = k > 0 && k < 1.3
      if (p.visible) {
        p.position.copy(
          at(
            mode,
            val('x', S.td) + Math.floor(i / 2) * 1.7 - k * 9,
            val('y', S.td) + sd * 1.6 + Math.sin(i * 7) * k * 0.5,
            0.25 + k * 1.1,
          ),
        )
        p.scale.setScalar(0.7 + k * 3.4)
        p.material.opacity = 0.42 * (1 - k / 1.3)
      }
    })
    // The ship is offset from the ocean origin and moves with the waves.
    // Fade out deck motion as the aircraft leaves the immediate vicinity.
    const free = L
      ? smoothstep(t, S.off, S.off + 3)
      : Math.max(
          1 - smoothstep(t, S.due - 4, S.due - 0.1),
          S.off ? smoothstep(t, S.off, S.off + 3) : 0,
          S.wave != null ? smoothstep(t, S.wave + 0.5, S.wave + 5) : 0,
        )
    if (free > 0) {
      const world = root.position.clone().add(model.position)
      root.position.lerp(model.worldToLocal(world), free)
      const inv = model.getWorldQuaternion(new THREE.Quaternion()).invert()
      root.quaternion.premultiply(new THREE.Quaternion().slerp(inv, free))
    }
    if (L) {
      machinery.set('deflector_' + cat, 50 * val('jbd'))
      machinery.set('shuttle_' + cat, val('shut'))
    }
    root.updateWorldMatrix(true, true)
  }

  // ---------------------------------------------------------------- sound
  const camOld = V(),
    jetOld = V(),
    nz = V(),
    off_ = V(),
    rt = V(),
    fw = V()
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
      [S.td, 'chirp', 'jet', 0.16, 0.86],
      ...g(n, 'thump', 'jet', 0.25, 1.25),
      ...g(S.stop && S.stop + 4.0, 'latch', 'jet', 0.4, 0.8),
      ...g(S.stop && S.stop + 11.0, 'clank', 'jet', 0.3, 1.5),
    ]
  }
  const place = (m, s) => model.localToWorld(at(m, s, 0, 0.3))
  function hear(cam, view, rate) {
    const slow = rate < 1
    const { engine, deck, ctx } = audio,
      when = ctx.currentTime,
      root = jet.root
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
    const S = run.sum,
      L = mode === 'launch',
      j = nz.set(-6, 2.1, 0).applyMatrix4(root.matrixWorld),
      e = spot(j)
    off_.multiplyScalar(-1)
    const angle =
      Math.acos(
        clamp(
          off_.dot(fw.set(-1, 0, 0).transformDirection(root.matrixWorld)) /
            Math.max(e.dist, 0.01),
          -1,
          1,
        ),
      ) / D
    const gap = t - prevT,
      jump = prevRun !== run || gap < -0.001 || gap > 0.4,
      cut = jump || cam.position.distanceTo(camOld) - j.distanceTo(jetOld) > 5
    if (!L) audio.sync(S, t, prevT, jump, rate)
    camOld.copy(cam.position)
    jetOld.copy(j)
    const inside = view === 'pilot',
      dv = (k) =>
        (val(k, t + 0.02) - val(k, Math.max(0, t - 0.02))) /
        (t < 0.02 ? t + 0.02 : 0.04)
    const E = {
      dry: Math.max(clamp(val('thr'), 0, 1) ** 0.55, L || t > S.td ? 0 : 0.64),
      ab: val('ab'),
    }
    engine.update(
      {
        engines: [E, E],
        dist: e.dist,
        angle,
        pan: e.pan,
        air: false,
        slow,
        inside,
        cut,
        quiet: jump,
        front: 0.42,
      },
      when,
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
          cat: spot(place('launch', lead + (L ? val('shut') : 0))),
          jbd: spot(
            machinery.parts['deflector_' + cat].node.getWorldPosition(V()),
          ),
          jet: spot(root.getWorldPosition(V())),
          wire: spot(place('landing', w)),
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
        slow,
        cut,
      },
      when,
    )
    if (!jump)
      for (const [a, n, p, g, r] of events())
        if (a > prevT && a <= t)
          n === 'slam'
            ? deck.slam(g, when + 0.004, r, inside)
            : deck.hit(n, p, g * (inside ? 0.6 : 1), when + 0.004, r)
    prevT = t
    prevRun = run
  }

  const ended = () => t >= duration
  return {
    settings,
    catapults,
    recovery: TRACK.landing,
    solve,
    start,
    stop,
    apply,
    hear,
    ended,
    mode: () => mode,
    catapult: () => cat,
    time: () => t,
    duration: () => duration,
    heading: () => TRACK[mode].a,
    seek(x) {
      t = clamp(x, 0, duration)
      apply()
    },
    advance(dt) {
      t = Math.min(duration, t + dt)
    },
    // Are the wheels rolling on the deck? The taxi light follows this.
    rolling() {
      const S = run.sum,
        aboard = mode === 'launch' ? !(t >= S.off) : t >= S.td && !(S.off && t >= S.off)
      return aboard && !ended() && Math.abs(val('vdeck')) > 0.3
    },
    spread: () => val('fold') < 0.5,
    aid,
    ball: () => (mode === 'landing' ? onBall() : null),
    // The landing officer can send the jet around until it is over the stern.
    canWave: () =>
      mode === 'landing' && t < Math.min(run.sum.td, run.sum.wave ?? Infinity) && val('x') < -60,
    waveOff() {
      settings.landing.waveAt = t
      run = solve('landing')
      duration = run.x.length / 60
      apply()
    },
    // The approach light works in the air with the gear down. It follows the angle of
    // attack over the last half second: 8.1 degrees is on speed.
    indexer() {
      const S = run.sum,
        air = mode === 'landing' && (t < S.td || (S.off && t >= S.off))
      if (!air) return null
      let a = 0
      for (let i = 0; i < 6; i++) {
        const s = Math.max(0, t - i * 0.1)
        a += (val('th', s) + val('dpitch', s) + Math.atan2(val('sink', s), val('vair', s))) / D / 6
      }
      return a > 8.8 ? 'slow' : a < 7.4 ? 'fast' : 'onspeed'
    },
    phase() {
      const S = run.sum
      if (ended()) return 'Complete'
      if (mode === 'launch')
        return t < S.t0 ? 'On deck' : t < S.off ? 'Launching' : 'Climb'
      if (S.wave != null && t >= S.wave) return t < S.wave + 6 ? 'Wave-off' : 'Climb'
      if (S.bolter && t > S.td) return 'Bolter'
      return t < S.td ? 'Approach' : t < S.stop ? 'Touchdown' : 'On deck'
    },
    // Instrument readings at the current time.
    readings() {
      return {
        speed: val('vair') / KT,
        height: val('z'),
        g: val('g'),
        pitch: val('th') / D,
      }
    },
  }
}
