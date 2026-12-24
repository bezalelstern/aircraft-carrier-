// The two flight sequences: catapult launch from any of the four catapults and an
// arrested landing. Simulation/Web/sim.js computes the launch. Landing/Web/recovery.js
// computes the landing: a pilot in gusts, the hook, the wire and the landing officer.
// The air wing has its own modes: hawk and helo take off (takeoff.js), trap and touch land
// (touchdown.js).
import { wire } from '../../Landing/Web/wire.js'
import * as THREE from 'three'
import { DECK as deckLayer } from '../../Ocean/carrier.js'
import { createAid } from './aid.js'
import { runwaySpray, rubber } from './runway.js'
import { wheelContact } from './contact.js'
import { launch } from '../../Simulation/Web/sim.js'
import { recover } from '../../Landing/Web/recovery.js'
import { circuit } from './circuit.js'
import { E2D, MH60, hawkeye, seahawk } from './takeoff.js'
import { hawkeyeLanding, seahawkLanding, strutAt } from './touchdown.js'
import placement from '../../Aircraft/Layout/Placement.json'

const V = (...args) => new THREE.Vector3(...args)
const { clamp, lerp: mix, smoothstep } = THREE.MathUtils,
  D = Math.PI / 180,
  KT = 0.514444,
  DECK = 20.02

export function createFlight({ model, jet, machinery, audio, supported, night, lights, crafts, env }) {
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
  // Deck spots of the spread MH-60 in the overhead photograph of March 2023.
  const PADS = { MH60R: placement.air_wing.A.W5, MH60S: placement.air_wing.A.W6 }
  const pad = (type = settings.helo.type) => ({ p: V(PADS[type].x, 20, -PADS[type].y), a: PADS[type].heading * D })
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
  const aid = createAid({ lights, ball })
  function updateBall(S) {
    const deg = S ? onBall() : null,
      v = deg == null ? 0 : clamp(deg / (ball.degrees / 2), -1, 1)
    if (Math.abs(ball.value - v * ball.max) > 1e-4) machinery.set('landing_ball', v * ball.max)
    const on = !!S && S.wave != null && t > S.wave && t < S.wave + 5
    aid.signal(!!S, on, on && Math.floor((t - S.wave) * 3.4) % 2 === 0)
  }
  // Where the lens stands: metres forward along the landing line and to port of it.
  const LENS = (() => {
    const p = ball.rest.clone().sub(at('landing', 0, 0, 0))
    return [p.dot(first.U), p.dot(first.port)]
  })()
  // What the pilot sees, in degrees above the 3.5 degree path. Null once past the lens.
  const onBall = () => {
    const S = run.sum
    return !trapping() || t > Math.min(S.td, S.off ?? S.td) || val('x') > LENS[0] - 14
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
  const contact = wheelContact(model, jet, supported, puffT),
    streaks = rubber(effects),
    spray = runwaySpray(effects, contact.wheels, puffT)
  effects.visible = false
  effects.traverse((o) => o.layers.set(deckLayer))

  // Conditions the panel can change. Wind is over the deck, in knots.
  const settings = {
    catapult: 2,
    launch: { mass: 26000, wind: 25 },
    // rough: gusts and swell, 0..1. pass: another number is another set of gusts.
    hawk: { mass: 23500, wind: 25 },
    helo: { mass: 9500, wind: 25, type: 'MH60R' },
    landing: { mass: 19500, wind: 25, aim: 0, off: 0, rough: 0.3, pass: 1, waveAt: null },
    trap: { mass: 20000, wind: 25, aim: 0, off: 0, rough: 0.3, pass: 1, waveAt: null },
    touch: { mass: 9000, wind: 25, rough: 0.3, pass: 1 },
  }
  const cache = new Map()
  // The launch bar of the E-2D reaches this much farther ahead of its origin than the
  // one of the F/A-18F, so it stands that much farther back on the same shuttle.
  const REACH = E2D.bar - 6.62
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
          : mode === 'hawk'
            ? hawkeye({ mass: s.mass, wind: s.wind * KT, deckEnd: catapults[settings.catapult].end + REACH })
            : mode === 'helo'
              ? seahawk({ mass: s.mass, wind: s.wind * KT })
              : mode === 'touch'
                ? seahawkLanding({ mass: s.mass, wind: s.wind * KT, rough: s.rough, seed: s.pass })
                : pass(s, mode),
      )
    return cache.get(key)
  }
  function pass(s, mode) {
    const r = (mode === 'trap' ? hawkeyeLanding : recover)({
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
    S.due = Number.isFinite(S.td) ? S.td : s.waveAt == null ? 13.1 : solve(mode, { ...s, waveAt: null }).sum.due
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

  // A launch on its own begins with the last metres of taxiing: the director beckons the
  // aircraft over the lowered deflector onto the shuttle. t is 0 when it stops there.
  const TAXI = { speed: 1.7, brake: 2.4, seconds: 6.5 }
  const short = (s) => {
    const k = Math.max(0, -s),
      { speed: v, brake: b } = TAXI
    return k < b ? (v * k * k) / (2 * b) : (v * b) / 2 + v * (k - b)
  }
  const rolls = (s) => (s < 0 ? TAXI.speed * Math.min(1, -s / TAXI.brake) : 0)
  let begin = 0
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
    const x = clamp((s - (run.sum.begin || 0)) * 60, 0, a.length - 1.001),
      i = Math.floor(x)
    return mix(a[i], a[i + 1], x - i)
  }

  // Where a solved flight is at one moment, in ship coordinates.
  function spot(key, s) {
    const r = solve(key),
      T = key === 'launch' ? catapults[settings.catapult] : TRACK.landing,
      i = Math.round(s * 60),
      x = r.x[i],
      y = r.y?.[i] || 0 // to port
    return {
      x: T.p.x + Math.cos(T.a) * x - Math.sin(T.a) * y,
      z: T.p.z - Math.sin(T.a) * x - Math.cos(T.a) * y,
      heading: T.a + (r.yaw?.[i] || 0),
    }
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
        ...spot(key, i / 60),
        heading: T.a,
        yaw: r.yaw?.[i] || 0,
        bank: r.ail ? -r.roll[i] : 0,
        height: r.z[i],
        climb: rate('z'),
        speed: rate('x'),
        air: r.vair[i],
        accel: key === 'launch' ? rate('vair') : 0,
      }
    for (const k of ['th', 'al', 'thr', 'ab', 'gear', 'flaps', 'hook', 'pitch', 'rudder']) state[k] = r[k]?.[i] || 0
    state.roll = (r.ail || r.roll)[i] // the ailerons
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
    t = begin = 0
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
    contact.hide()
    updateBall(null)
    return v
  }

  function start(key, again) {
    if (cats()) release()
    guest?.away()
    guest = null
    mode = key
    if (!again) settings.landing.waveAt = settings.trap.waveAt = null
    TRACK.launch = catapults[(cat = settings.catapult)]
    TRACK.hawk = { a: TRACK.launch.a, p: at('launch', -REACH, 0, -DECK) }
    run = solve(key)
    TRACK.trap = TRACK.landing
    if (key === 'hawk' || key === 'trap') guest = crafts('E2D')
    if (key === 'helo' || key === 'touch') {
      guest = crafts(settings.helo.type)
      const { p, a } = pad()
      TRACK.helo = TRACK.touch = { p: p.setY(0), a }
    }
    whips(vertical())
    t = begin = key === 'launch' || key === 'hawk' ? -TAXI.seconds : run.sum.begin || 0
    prevRun = null
    duration = run.x.length / 60 + (run.sum.begin || 0)
    if (cats()) machinery.halt(cat)
    // The deck is made ready: wires in place, barricade down.
    for (const id of ['wire_1', 'wire_2', 'wire_3', 'barricade'])
      if (machinery.parts[id]) {
        machinery.cancel(id)
        machinery.set(id, 0)
      }
    jet.number(L1.modex)
    effects.visible = true
    jet.root.visible = !guest
    guest?.here()
    apply()
  }
  // Aircraft of the air wing that fly instead of the F/A-18F: the E-2D and the MH-60.
  let guest = null
  const cats = () => mode === 'launch' || mode === 'hawk'
  const trapping = () => mode === 'landing' || mode === 'trap'
  const vertical = () => mode === 'helo' || mode === 'touch'
  // The two tall antennas on the port edge stand in the way of a rotor, so they lie folded
  // outward while an MH-60 flies, and go back to where they were.
  const WHIPS = ['whip_aft', 'whip_forward'].filter((id) => machinery.parts[id])
  let stood = null
  function whips(down) {
    if (down === !!stood) return
    const now = stood
    stood = down ? WHIPS.map((id) => machinery.parts[id].value) : null
    WHIPS.forEach((id, i) => {
      machinery.cancel(id)
      machinery.set(id, down ? machinery.parts[id].max : now[i])
    })
  }
  // Return the catapult to rest.
  function release() {
    machinery.set('shuttle_' + cat, 0)
    machinery.set('deflector_' + cat, 0)
  }
  function stop() {
    if (!mode) return
    if (cats()) release()
    guest?.away()
    guest = null
    whips(false)
    updateWires(null)
    updateBall(null)
    contact.hide()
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
    const engine = { ab: at_('ab'), throttle: at_('thr') }
    jet.engines([engine, engine], t, night())
    // The landing aid is lit from the final turn on. After a refusal its red lamps flash.
    const refused = run.again && t < 5
    aid.signal(run.again || t > run.marks.base, refused, refused && Math.floor(t * 3.4) % 2 === 0)
    root.updateWorldMatrix(true, true)
    shown = { vair: at_('vair'), z: at_('y'), g: at_('g'), th: at_('th'), thr: at_('thr'), ab: at_('ab'), hook: at_('hook'), gear: at_('gear') }
  }
  let shown = null

  // Away from the ship an aircraft no longer follows her motion. free: 0 aboard, 1 clear.
  function loosen(root, free) {
    if (free <= 0) return
    const world = root.position.clone().add(model.position)
    root.position.lerp(model.worldToLocal(world), free)
    const inv = model.getWorldQuaternion(new THREE.Quaternion()).invert()
    root.quaternion.premultiply(new THREE.Quaternion().slerp(inv, free))
  }
  // How far a shaft turns while one picture is taken, in revolutions. Slow motion takes
  // shorter pictures, so single blades come out again.
  let rate = 1
  const exposure = (rpm) => ((rpm / 60) * Math.min(1, rate)) / 60
  function flyGuest() {
    const S = run.sum,
      root = guest.root,
      hawk = mode === 'hawk',
      x = val('x') - (hawk ? short(t) : 0),
      z = val('z')
    let th = val('th')
    // The nose strut of the model does not move, so its wheel stays on the deck instead.
    if (mode === 'trap' && z < 0.3 && t > S.td) th = Math.max(th, Math.asin(-z / 7.14))
    root.position.copy(at(mode, x, val('y'), z))
    root.rotation.set(val('roll') * (hawk ? 0 : 1), TRACK[mode].a + val('yaw'), th)
    if (mode === 'trap') {
      const clock = t + 40,
        // After the stop the propellers keep turning at a constant speed, as in service.
        turns = (clock * E2D.rpm) / 60
      guest.pose(
        {
          wing_fold: val('fold'), gear: 0, launch_bar: 0, flaps: val('flaps'), roll: val('ail'), rudder: val('rudder'),
          pitch: val('pitch'), hook: val('hook'), strut: strutAt(z), roll_m: Math.max(0, x - val('x', S.td)),
        },
        { turns, dome: (clock * 5.5) / 60, sweep: exposure(E2D.rpm) },
      )
      updateWires(S)
      updateBall(S)
      smoke(S, [0, 2.94])
      loosen(root, Math.max(
        1 - smoothstep(t, S.due - 4, S.due - 0.1),
        S.off ? smoothstep(t, S.off, S.off + 3) : 0,
        S.wave != null ? smoothstep(t, S.wave + 0.5, S.wave + 5) : 0,
      ))
      root.updateWorldMatrix(true, true)
      return
    }
    if (hawk) {
      const clock = t + 40
      guest.pose(
        { wing_fold: 0, gear: val('gear'), launch_bar: val('bar'), flaps: val('flaps'), roll: val('roll'), rudder: val('rudder'), pitch: clamp((val('th', t + 0.3) - th) * 6, -1, 1) * (t > S.rel ? 1 : 0), hook: 0, strut: strutAt(z) * (1 - val('gear')), roll_m: Math.min(x, S.offX ?? x) },
        { turns: (clock * E2D.rpm) / 60, dome: (clock * 5.5) / 60, sweep: exposure(E2D.rpm) },
      )
      machinery.set('deflector_' + cat, 0)
      machinery.set('shuttle_' + cat, val('shut'))
      loosen(root, smoothstep(t, S.off, S.off + 3))
    } else {
      const lean = clamp(-val('th') * 0.10, -0.03, 0.03) * val('spool')
      guest.pose(
        // In slow flight the tailplane hangs down.
        { rotor_fold: val('fold'), cone: val('cone'), stabilator: mode === 'touch' ? val('stabilator') : val('spool') * (1 - 0.85 * smoothstep(val('vair'), 15, 37)) },
        { turns: val('turns'), tail: val('tail'), sweep: 1.5 * exposure(MH60.rpm) * val('spool'), lean: [lean, clamp(val('roll') * 0.12, -0.03, 0.03) * val('spool')] },
      )
      loosen(root, mode === 'touch' ? 1 - smoothstep(t, S.beside - 8, S.over) : smoothstep(t, S.lift + 1, S.lift + 6))
    }
    updateWires(null)
    updateBall(null)
    for (const p of puffs) p.visible = false
    root.updateWorldMatrix(true, true)
  }
  // Tire smoke at touchdown. wheel: metres ahead of the origin and to each side of it.
  function smoke(S, [ahead, side]) {
    const weather = env()
    puffs.forEach((p, i) => {
      const k = !(t > S.td) ? -1 : t - S.td - Math.floor(i / 2) * 0.035,
        sd = i % 2 ? 1 : -1
      p.visible = k > 0 && k < 1.3
      if (!p.visible) return
      p.position.copy(at(mode, val('x', S.td) + ahead + Math.floor(i / 2) * 1.7 - k * (2.5 + 0.55 * S.wind), val('y', S.td) + sd * side + Math.sin(i * 7) * k * 0.5, 0.25 + k * 1.1))
      p.scale.setScalar(0.7 + k * 3.4)
      p.material.opacity = 0.42 * (1 - k / 1.3) * (1 - 0.85 * weather.wet)
      p.material.color.setHex(0xcfd4d6).multiplyScalar(1 - 0.8 * weather.night + 0.2 * weather.flash)
    })
  }

  function apply() {
    if (mode === 'circuit' || guest) {
      contact.hide()
      spray.hide()
      streaks(null)
      return guest ? flyGuest() : fly()
    }
    const S = run.sum,
      L = mode === 'launch',
      x = val('x') - (L ? short(t) : 0)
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
    // The ship is offset from the ocean origin and moves with the waves.
    // Fade out deck motion as the aircraft leaves the immediate vicinity.
    const free = L
      ? smoothstep(t, S.off, S.off + 3)
      : Math.max(
          1 - smoothstep(t, S.due - 4, S.due - 0.1),
          S.off ? smoothstep(t, S.off, S.off + 3) : 0,
          S.wave != null ? smoothstep(t, S.wave + 0.5, S.wave + 5) : 0,
        )
    const weather = env(),
      heading = TRACK[mode].a + val('yaw')
    contact.update(heading, val('mc'), val('nc'), free)
    spray(t, heading, val('vdeck'), weather, S.wind, L ? t - S.t0 : t - S.td)
    streaks(L || !(t > S.td) ? null : at(mode, val('x', S.td), val('y', S.td), 0), TRACK[mode].a + val('yaw', S.td), roll_m, weather.wet)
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
            val('x', S.td) + Math.floor(i / 2) * 1.7 - k * (2.5 + 0.55 * S.wind),
            val('y', S.td) + sd * 1.6 + Math.sin(i * 7) * k * 0.5,
            0.25 + k * 1.1,
          ),
        )
        p.scale.setScalar(0.7 + k * 3.4)
        // Wet steel makes less smoke, and at night it is not lit.
        p.material.opacity = 0.42 * (1 - k / 1.3) * (1 - 0.85 * weather.wet)
        p.material.color.setHex(0xcfd4d6).multiplyScalar(1 - 0.8 * weather.night + 0.2 * weather.flash)
      }
    })
    loosen(root, free)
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
    if (mode === 'helo') return [[S.unfold, 'latch', 'jet', 0.3, 1.1], [S.unfold + 13, 'clank', 'jet', 0.35, 1.2]]
    if (mode === 'touch') return [[0, 'thump', 'jet', 0.4, 0.9], [S.fold, 'latch', 'jet', 0.3, 1.1], [S.fold + 13, 'clank', 'jet', 0.35, 1.2]]
    if (mode === 'hawk')
      return [
        [3.0, 'latch', 'jet', 0.35, 1],
        [S.t0, 'clank', 'jet', 0.65, 1.1],
        [S.t0 + 0.01, 'thump', 'cat', 0.7, 1.2],
        [S.rel, 'brake', 'cat', 1.5, 1],
        [S.off + 2.2, 'latch', 'jet', 0.3, 0.9],
        [S.off + 10.2, 'thump', 'jet', 0.35, 1.5],
      ]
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
      root = guest?.root || jet.root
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
      L = cats(),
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
    // The recorded approach is a jet, so an E-2D takes only the wheels and the wire of it.
    if (trapping()) audio.sync(S, t, prevT, jump, rate, !guest)
    camOld.copy(cam.position)
    jetOld.copy(j)
    const inside = view === 'pilot',
      dv = (k) =>
        (val(k, Math.max(0, t) + 0.02) - val(k, Math.max(0, t - 0.02))) /
        (t < 0.02 ? Math.max(t, 0) + 0.02 : 0.04)
    const E = {
      dry: Math.max(clamp(val('thr'), 0, 1) ** 0.55, L || t > S.td ? 0 : 0.64),
      ab: val('ab'),
    }
    engine.update(
      {
        // The turbofans are silent while another type flies.
        engines: guest ? [{ dry: 0, ab: 0 }, { dry: 0, ab: 0 }] : [E, E],
        dist: guest ? 1e7 : e.dist,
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
    guest
      ? audio.rotor.update(
          {
            kind: vertical() ? 'rotor' : 'propeller',
            spool: mode === 'trap' ? 1 : val('spool'),
            load: vertical() ? clamp(val('lift'), 0, 1.2) : 0.15 + 0.85 * val('thr'),
            dist: e.dist,
            pan: e.pan,
            inside,
            rate: Math.min(1, rate),
            cut,
          },
          when,
        )
      : audio.rotor.hush(when)
    const w = S.wire >= 0 ? WIRE[S.wire] : 0,
      on = t >= S.hit && !(t >= S.stop),
      deckRoll = L
        ? S.off && t > S.off
          ? 0
          : val('vdeck')
        : trapping() && t > S.td && !(S.off && t > S.off)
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
          hook: !trapping() || t < S.stop ? 0 : dv('hook'),
          pay: trapping() && on ? val('vdeck') : 0,
        },
        roll: deckRoll,
        scrape:
          trapping() &&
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

  // The aircraft that the cameras follow.
  const subject = () => guest || jet
  const ended = () => t >= duration
  return {
    settings,
    contact,
    spraying: () => effects.visible && spray.visible,
    catapults,
    recovery: TRACK.landing,
    solve,
    spot,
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
    begin: () => begin,
    heading: () => TRACK[mode].a,
    value: (k) => val(k),
    seek(x) {
      t = clamp(x, begin, duration)
      apply()
    },
    advance(dt) {
      t = Math.min(duration, t + dt)
    },
    // Are the wheels rolling on the deck? The taxi light follows this.
    rolling() {
      if (mode === 'circuit') return false
      const S = run.sum,
        aboard = cats() ? !(t >= S.off) : t >= S.td && !(S.off && t >= S.off)
      if (vertical()) return false
      return aboard && !ended() && (Math.abs(val('vdeck')) > 0.3 || (cats() && rolls(t) > 0.1))
    },
    spread: () => val('fold') < 0.5,
    aid,
    subject,
    pad,
    // Beacons flash while the propellers or the rotor turn.
    running: () => (mode === 'helo' ? t > run.sum.start : mode === 'touch' ? t < run.sum.stopped - 1 : true),
    // The E-2D has it on until its gear is up, the MH-60 from the rotor start on.
    landingLight: () => !ended() && (mode === 'touch' ? t < run.sum.cut : mode === 'helo' ? t > run.sum.full && t < run.sum.go + 14 : mode === 'hawk' && t > run.sum.t0 - 3 && val('gear') < 0.3),
    guest: () => guest,
    speed(r) {
      rate = r
    },
    ball: () => (trapping() ? onBall() : null),
    trapping,
    vertical,
    // The landing officer can send the jet around until it is over the stern.
    canWave: () =>
      trapping() && t < Math.min(run.sum.td, run.sum.wave ?? Infinity) && val('x') < -60,
    waveOff() {
      settings[mode].waveAt = t
      run = solve(mode)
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
      if (mode === 'circuit') return 'Landing pattern'
      if (ended()) return 'Complete'
      if (mode === 'helo')
        return t < S.start ? 'Unfolding' : t < S.full ? 'Rotor start' : t < 0 ? 'Ready' : t < S.go ? 'Hover' : 'Climb'
      if (mode === 'touch')
        return t < S.beside ? 'Approach' : t < S.let ? 'Hover' : t < 0 ? 'Letting down' : t < S.fold ? 'On deck' : 'Folding'
      if (cats())
        return t < 0 ? 'Taxi to the catapult' : t < S.t0 ? 'On deck' : t < S.off ? 'Launching' : 'Climb'
      if (S.wave != null && t >= S.wave) return t < S.wave + 6 ? 'Wave-off' : 'Climb'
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
