// The two flight sequences: catapult launch from any of the four catapults and an
// arrested landing. Simulation/Web/sim.js computes both from the chosen weight,
// wind and touchdown point.
import { wire } from '../../Landing/Web/wire.js'
import * as THREE from 'three'
import { DECK as deckLayer } from '../../Ocean/carrier.js'
import { launch, landing } from '../../Simulation/Web/sim.js'
import { circuit } from './circuit.js'
import placement from '../../Aircraft/Layout/Placement.json'

const V = (...args) => new THREE.Vector3(...args)
const { clamp, lerp: mix, smoothstep } = THREE.MathUtils,
  D = Math.PI / 180,
  KT = 0.514444,
  DECK = 20.02

export function createFlight({ model, jet, machinery, audio, supported }) {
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
  const center = first.mid.clone().setY(0).addScaledVector(first.port, 0.58)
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
        const release = S.stop + 2.3
        const rewind = smoothstep(t, release, release + w.m.back)
        const hook = at(
          'landing',
          val('hx', Math.min(t, release - 0.02)),
          0,
          0,
        ).sub(w.mid)
        w.set({
          run: Math.max(0, hook.dot(w.U)) * (1 - rewind),
          side: hook.dot(w.port) * (1 - rewind),
          up: t < release ? Math.max(0.06, val('hz')) : 0.13,
          k,
          t,
          phase: k * 12,
          tension: S.tension,
        })
      }
      machinery.parts[w.m.id].value = w.run
    }
  }
  updateWires(null)
  // By hand, from the deck panel: a pull straight along the landing line.
  for (const w of wires)
    machinery.parts[w.m.id].pull = (run) => w.set({ run, up: 0.13 })
  // The ball of the landing aid shows how far the jet is off its glide path. The
  // path of these landings is straight, so the error comes from the touchdown point.
  const ball = machinery.parts.landing_ball
  function updateBall(S) {
    if (!ball) return
    let v = 0
    if (S && t < S.td) {
      const range = ball.rest.clone().sub(TRACK.landing.p).setY(0).dot(first.U) - val('x')
      if (range > 14)
        v = clamp(Math.atan((settings.landing.aim * Math.tan(3.5 * D)) / range) / D / (ball.degrees / 2), -1, 1)
    }
    if (Math.abs(ball.value - v * ball.max) > 1e-4) machinery.set('landing_ball', v * ball.max)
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
    landing: { mass: 19500, wind: 25, aim: 0 },
  }
  const cache = new Map()
  function solve(mode) {
    const s = settings[mode],
      key = [mode, settings.catapult, ...Object.values(s)].join()
    if (!cache.has(key))
      cache.set(
        key,
        mode === 'launch'
          ? launch({
              mass: s.mass,
              wind: s.wind * KT,
              deckEnd: catapults[settings.catapult].end,
            })
          : landing({
              mass: s.mass,
              wind: s.wind * KT,
              aim: s.aim,
              wires: WIRE,
              half: first.m.half,
            }),
      )
    return cache.get(key)
  }

  let mode = null,
    run = null,
    t = 0,
    duration = 0,
    cat = 2,
    prevT = 0,
    prevRun = null
  const val = (k, s = t) => {
    const a = run[k],
      x = clamp(s * 60, 0, a.length - 1.001),
      i = Math.floor(x)
    return mix(a[i], a[i + 1], x - i)
  }

  // The state of a solved flight at one moment, in ship coordinates, for the circuit.
  function snapshot(key, s) {
    const r = solve(key),
      T = key === 'launch' ? catapults[settings.catapult] : TRACK.landing,
      i = Math.round(s * 60),
      a = Math.max(0, i - 3),
      b = Math.min(r.x.length - 1, i + 3),
      rate = (k) => ((r[k][b] - r[k][a]) * 60) / (b - a),
      state = {
        x: T.p.x + Math.cos(T.a) * r.x[i],
        z: T.p.z - Math.sin(T.a) * r.x[i],
        heading: T.a,
        height: r.z[i],
        climb: rate('z'),
        speed: rate('x'),
        air: r.vair[i],
        accel: key === 'launch' ? rate('vair') : 0,
      }
    for (const k of ['th', 'al', 'thr', 'ab', 'gear', 'flaps', 'hook', 'pitch', 'roll', 'rudder']) state[k] = r[k][i]
    return state
  }
  // From this moment of the launch, or from the start of a broken off approach, to
  // the start of the approach.
  const pattern = (from, again) =>
    circuit(again ? snapshot('landing', 0) : snapshot('launch', from), snapshot('landing', 0), {
      wind: settings.landing.wind * KT,
      mass: settings.landing.mass,
      again,
    })
  // Play a flight as a part of the deck story: nothing on deck is reset.
  function cue(key, own) {
    mode = key
    if (key === 'launch') TRACK.launch = catapults[(cat = settings.catapult)]
    run = own ? { ...own, sum: {} } : solve(key)
    t = 0
    prevRun = null
    duration = own ? own.seconds : run.x.length / 60
    effects.visible = jet.root.visible = true
    apply()
  }
  // Hand the aircraft over to the next part of the story, where it is now.
  function leave() {
    const v = {}
    if (mode !== 'circuit') for (const k of ['mc', 'nc', 'flaps', 'hook', 'fold', 'thr', 'th']) v[k] = val(k)
    mode = null
    effects.visible = false
    updateBall(null)
    return v
  }

  function start(key) {
    if (mode === 'launch') release()
    mode = key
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

  function fly() {
    const at_ = (k) => {
      const a = run[k],
        x = clamp(t * run.fps, 0, a.length - 1.001),
        i = Math.floor(x)
      return mix(a[i], a[i + 1], x - i)
    }
    const root = jet.root,
      p = V(at_('x'), DECK + at_('y'), at_('z')),
      world = p.clone().add(model.position)
    root.rotation.set(-at_('bank'), at_('heading'), at_('th'))
    // Away from the ship: undo her motion in the waves.
    root.position.copy(model.worldToLocal(world))
    root.quaternion.premultiply(model.getWorldQuaternion(new THREE.Quaternion()).invert())
    jet.pose({
      gear: at_('gear'),
      hook: at_('hook'),
      flaps: at_('flaps'),
      pitch: at_('pitch'),
      roll: at_('roll'),
      rudder: at_('rudder'),
    })
    jet.engines(at_('ab'), at_('thr'), t)
    jet.petals(at_('ab') > 0.01 ? 1 : 1 - 2 * at_('thr'))
    root.updateWorldMatrix(true, true)
    shown = { vair: at_('vair'), z: at_('y'), g: at_('g'), th: at_('th'), thr: at_('thr'), ab: at_('ab'), hook: at_('hook'), gear: at_('gear') }
  }
  let shown = null

  function apply() {
    if (mode === 'circuit') return fly()
    const x = val('x'),
      S = run.sum,
      L = mode === 'launch'
    const root = jet.root
    root.position.copy(at(mode, x, 0, val('z')))
    root.rotation.set(0, TRACK[mode].a, val('th'))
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
      roll: val('roll'),
      rudder: val('rudder'),
      wing_fold: val('fold'),
      roll_m,
    })
    jet.engines(val('ab'), val('thr'), t)
    jet.petals(val('ab') > 0.01 ? 1 : 1 - 2 * val('thr'))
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
            sd * 1.6 + Math.sin(i * 7) * k * 0.5,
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
      : S.td == null
        ? 1
        : 1 - smoothstep(t, S.td - 4, S.td - 0.1)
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

  // Between the flights of a story only wind and sea are heard from the deck.
  function hush(cam) {
    const where = { dist: Math.max(5, cam.position.distanceTo(jet.root.getWorldPosition(V()))), pan: 0 }
    audio.deck.update(
      {
        places: { cat: where, jbd: where, jet: where, wire: where },
        speeds: { shuttle: 0, jbd: 0, gear: 0, flaps: 0, fold: 0, hook: 0, pay: 0 },
        roll: 0,
        scrape: 0,
        wind: settings.landing.wind * KT,
        inside: false,
        slow: false,
        cut: false,
      },
      audio.ctx.currentTime,
    )
  }

  const ended = () => t >= duration
  return {
    settings,
    catapults,
    recovery: TRACK.landing,
    solve,
    snapshot,
    pattern,
    cue,
    leave,
    hush,
    shown: () => shown,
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
    value: (k) => val(k),
    seek(x) {
      t = clamp(x, 0, duration)
      apply()
    },
    advance(dt) {
      t = Math.min(duration, t + dt)
    },
    // Are the wheels rolling on the deck? The taxi light follows this.
    rolling() {
      if (mode === 'circuit') return false
      const S = run.sum,
        aboard = mode === 'launch' ? !(t >= S.off) : t >= S.td && !(S.off && t >= S.off)
      return aboard && !ended() && Math.abs(val('vdeck')) > 0.3
    },
    phase() {
      const S = run.sum
      if (mode === 'circuit') return 'Landing pattern'
      if (ended()) return 'Complete'
      if (mode === 'launch')
        return t < S.t0 ? 'On deck' : t < S.off ? 'Launching' : 'Climb'
      if (S.bolter && t > S.td) return 'Bolter'
      return t < S.td ? 'Approach' : t < S.stop ? 'Touchdown' : 'On deck'
    },
    // Instrument readings at the current time.
    readings() {
      if (mode === 'circuit') return { speed: shown.vair / KT, height: shown.z, g: shown.g, pitch: shown.th / D }
      return {
        speed: val('vair') / KT,
        height: val('z'),
        g: val('g'),
        pitch: val('th') / D,
      }
    },
  }
}
