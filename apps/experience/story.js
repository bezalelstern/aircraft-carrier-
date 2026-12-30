// The deck story: one F/A-18F is towed out, starts, taxis, launches, flies a circuit,
// lands, clears the landing area and is pushed back to where it stood. Then it starts
// again. The coordinator below asks the rules in rules.js before every step and waits
// until they agree. All movements are planned once, before the first step.
import { plan, trace, candidates, pace, read } from './path.js'
import { haul, trailer, LENGTH, TOW_SPEED, TOW_REVERSE } from './haul.js'
import { outline, box, TUG } from './shapes.js'
import { AIRCRAFT, TRACTOR, CATAPULT, LANDING_AREA, follow, reasons } from './rules.js'

const D = Math.PI / 180,
  REAR = 0.965, // as in tractors.js
  AXLES = 1.885,
  WHEELS = 1.6
export const SPOT = 'D6', // the aircraft of the story, by its parking spot
  TRACTOR_ID = 'Tractor_T1',
  CAT = 2
// Heading and place of the two stops between towing and taxiing. Both were chosen on
// the deck map of layout B, see DECK-STORY.md.
const START_UP = { x: 188, z: -20.5, heading: 180 * D },
  RETURN = { x: 210, z: -12, heading: 90 * D },
  BACK_UP = 8 // metres that the tractor reverses to bring the bar to the nose gear
const CUT = 4.6, // seconds after the stop when the aircraft begins to roll
  HANDOVER = 4.4 // seconds after leaving the deck when the circuit takes over
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t)),
  toward = (v, to, step) => v + clamp(to - v, -step, step)

// host: what the viewer lends to the story, see index.js.
export function createStory(host) {
  const { flight, machinery, tractors, tow, links, jet } = host,
    nose = jet.axle.x
  let on = false,
    s = null, // everything that changes while the story runs
    plans = null
  const tug = tractors.list.find((t) => t.id === TRACTOR_ID),
    home = { x: tug.x, z: tug.z, heading: tug.heading },
    bar = trailer(LENGTH, tug.hook)

  // ---------------------------------------------------------------- planning
  const parts = (p, kind = 'F18F_folded', grow = 0.3) => outline(kind, 'high', p.x, p.z, p.heading, grow),
    tugParts = (x, z, h, grow = 0.2) => [box(x, z, h, tug.back, TUG.front, TUG.half, grow)]
  const gear = (p) => {
    const c = Math.cos(p.heading),
      q = Math.sin(p.heading)
    return [
      [p.x + c * nose, p.z - q * nose],
      [p.x - q * WHEELS, p.z - c * WHEELS],
      [p.x + q * WHEELS, p.z + c * WHEELS],
    ]
  }
  // Is an aircraft free to follow this path? With a tractor in front of it, or alone.
  function free(path, towing) {
    blocked = obstacleOn(path, towing)
    return !blocked
  }
  let blocked = ''
  function obstacleOn(path, towing) {
    const high = { part: 'high', spot: SPOT, tractor: towing ? tug : null },
      low = { ...high, part: 'low' },
      skip = Math.max(1, Math.round((0.5 / path.length) * path.n))
    for (let i = 0; ; i = Math.min(path.n - 1, i + skip)) {
      const p = { x: path.x[i], z: path.z[i], heading: path.heading[i] },
        [hit] = links.obstacles.hits(parts(p), high)
      if (hit) return hit
      if (gear(p).some(([x, z]) => !host.supported(x, z))) return `the deck edge or an opening at ${p.x.toFixed(0)}, ${p.z.toFixed(0)}`
      if (towing) {
        const x = path.tx[i],
          z = path.tz[i],
          h = path.th[i],
          [other] = links.obstacles.hits(tugParts(x, z, h), low)
        if (other) return other
        for (const u of [tug.back, 1.8])
          for (const v of [-0.9, 0.9])
            if (!host.supported(x + Math.cos(h) * u - Math.sin(h) * v, z - Math.sin(h) * u - Math.cos(h) * v)) return 'the deck edge for the tractor'
      }
      if (i === path.n - 1) return ''
    }
  }
  const towable = (path) => haul(path, { base: nose, bar: LENGTH, hook: tug.hook, rear: REAR, axles: AXLES }),
    // Limits of the nose wheels, the bar and the tractor steering.
    bends = (h) => h.fold < 45 * D && h.hitch < 60 * D && h.lock < 28 * D
  const berth = (p, ahead = 0) => {
    const { x, z, heading } = tow.berth(p, tug, ahead)
    return { x, z, heading }
  }
  function prepare() {
    const parked = host.spot(),
      cat = flight.catapults[CAT],
      stop = { x: cat.p.x, z: cat.p.z, heading: cat.a },
      landing = flight.solve('landing'),
      launch = flight.solve('launch'),
      end = landing.sum.stop + CUT,
      stopped = flight.spot('landing', end)
    const need = (value, what) => {
      if (!value) throw Error(`No way for ${what}${blocked ? ': ' + blocked : ''}`)
      return value
    }
    // The tractor waits at home while the aircraft moves, and is out of its own way.
    let out = null
    need(
      plan(parked, START_UP, { radius: [12, 11, 13, 10], ramp: 9, lead: 3, tail: 6 }, (p) => {
        const h = towable(p)
        return bends(h) && free(h, true) && ((out = h), true)
      }),
      'the tow',
    )
    const taxiOut = need(plan(START_UP, stop, { radius: [8.5, 8, 9, 7.5], ramp: 7, lead: 1, tail: 12 }, (p) => free(p)), 'the taxi to the catapult'),
      taxiIn = need(plan(stopped, RETURN, { radius: [9, 8.5, 10, 8], ramp: 7, lead: 1, tail: 3 }, (p) => free(p)), 'the taxi back')
    // Pushed back: a pull out of the spot, read from its end to its start.
    let back = null
    need(
      plan(parked, RETURN, { radius: [12, 11, 10], ramp: 9, lead: 3, tail: 4 }, (p) => {
        const h = towable(p)
        return bends(h) && free(h, true) && ((back = h), true)
      }) ||
        (() => {
          const p = trace(straight(parked, RETURN)),
            h = towable(p)
          return free(h, true) && (back = h)
        })(),
      'the push back',
    )
    // Tractor routes, with the aircraft where it will be then.
    const at = (path, i) => ({ x: path.tx[i], z: path.tz[i], heading: path.th[i] }),
      route = (from, to, hero, what) => {
        host.hero(hero)
        return need(tractors.find(tug, to, [], from), what)
      }
    const drive = {
      fetch: route(home, [berth(parked, BACK_UP), berth(parked)], parked, 'the tractor to the aircraft'),
      away: route(at(out, out.n - 1), [home], START_UP, 'the tractor back from the start-up spot'),
      meet: route(home, [berth(RETURN, BACK_UP), berth(RETURN)], RETURN, 'the tractor to the landed aircraft'),
      rest: route(at(back, 0), [home], parked, 'the tractor back from the parking spot'),
    }
    host.hero(parked)
    // On a stored sample, so that both flights meet in one point.
    const off = Math.round((launch.sum.off + HANDOVER) * 60) / 60
    return {
      parked,
      out,
      back,
      taxiOut,
      taxiIn,
      drive,
      off,
      end,
      fire: launch.sum.t0 - 0.1,
      first: flight.pattern(off, false),
      again: flight.pattern(0, true),
      pace: {
        out: pace(out, { top: TOW_SPEED, accel: 0.35, side: 0.35 }),
        back: pace(back, { top: TOW_REVERSE, accel: 0.3, side: 0.3 }),
        taxiOut: pace(taxiOut, { top: 4, accel: 0.7, brake: 0.6, side: 0.8 }),
        taxiIn: pace(taxiIn, { top: 4, accel: 0.9, brake: 0.6, side: 0.9 }),
      },
    }
  }
  const straight = (a, b) => {
    const none = { length: 0, k: () => 0 },
      length = Math.hypot(b.x - a.x, b.z - a.z)
    return { from: a, to: b, one: none, two: none, lead: 0, tail: 0, straight: length, length }
  }

  // ---------------------------------------------------------------- the deck now
  const stripBox = () => {
    const T = flight.recovery
    return [box(T.p.x, T.p.z, T.a, -55, 125, 10)]
  }
  const trackBox = () => {
    const c = flight.catapults[CAT]
    return [box(c.p.x, c.p.z, c.a, 14, c.end - 2, 7)]
  }
  const others = (boxes) => [...links.obstacles.hits(boxes, { part: 'high', spot: SPOT })][0] || ''
  const inStrip = () => s.kind !== 'air' && touching(parts(s.at, s.v.wing_fold < 0.5 ? 'F18F_spread' : 'F18F_folded', 0), stripBox())
  function world(path) {
    const p = (id) => machinery.parts[id]?.value || 0,
      gap = (() => {
        const b = bar.state()
        return Math.hypot(b.x - s.at.x - Math.cos(s.at.heading) * nose, b.z - s.at.z + Math.sin(s.at.heading) * nose)
      })()
    return {
      deflector: p('deflector_' + CAT),
      shuttle: p('shuttle_' + CAT),
      lift: Math.max(p('lift_starboard_aft'), p('lift_starboard_forward')),
      portLift: p('lift_port_aft'),
      barricade: p('barricade'),
      wire: Math.max(p('wire_1'), p('wire_2'), p('wire_3')),
      aircraft: { ...s.v, wings: s.v.wing_fold, bar: s.v.launch_bar, engines: s.engines, speed: s.speed },
      tractor: {
        gap,
        attached: s.attached,
        moving: !!tug.route,
        distance: Math.hypot(tug.x - s.at.x, tug.z - s.at.z),
      },
      track: others(trackBox()),
      strip: others(stripBox()),
      path: path && blocker(path),
    }
  }
  // What stands in the way of a planned movement right now?
  function blocker(path) {
    const options = { part: 'high', spot: SPOT, tractor: s.attached ? tug : null }
    for (let i = 0; i < path.n; i += Math.ceil(path.n / 60)) {
      const [hit] = links.obstacles.hits(parts({ x: path.x[i], z: path.z[i], heading: path.heading[i] }, undefined, 0.1), options)
      if (hit) return hit
    }
    return ''
  }

  // ---------------------------------------------------------------- coordinator
  // next: aircraft state. The rule, if any, has to agree first.
  function enter(next) {
    s.state = follow(AIRCRAFT, s.state, next)
    s.t = 0
    s.wait = 0
    s.why = ''
    s.log.push([+s.clock.toFixed(2), next])
    if (s.log.length > 400) s.log.shift()
    begin[next]?.()
    host.changed()
  }
  const tugState = (next) => (s.tug = follow(TRACTOR, s.tug, next)),
    catState = (next) => (s.cat = follow(CATAPULT, s.cat, next))
  function ask(rule, next, path) {
    const why = reasons(rule, world(path))
    s.why = why.join(', ')
    if (why.length) return false
    s.asked.push(rule)
    enter(next)
    return true
  }
  // Drive the tractor along a prepared route. The bar follows it.
  function send(name, state, done) {
    tugState(state)
    tractors.drive(tug, plans.drive[name].map((p) => ({ ...p })), () => {
      done?.()
      host.changed()
    })
  }
  const begin = {
    parked() {
      s.engines = 0
      s.cycle++
      s.v = { ...s.v, wing_fold: 1, flaps: 0, hook: 0, launch_bar: 0, throttle: 0, ab: 0, steer: 0 }
      if (s.cycle > 1) send('rest', 'leaving', () => tugState('home'))
    },
    towed: () => run(plans.out, plans.pace.out, 1),
    pushed: () => run(plans.back, plans.pace.back, -1),
    taxi_out: () => run(plans.taxiOut, plans.pace.taxiOut, 1),
    taxi_in: () => run(plans.taxiIn, plans.pace.taxiIn, 1),
    starting: () => send('away', 'leaving', () => tugState('home')),
    launching() {
      s.kind = 'clip'
      flight.cue('launch')
    },
    circuit() {
      s.kind = 'air'
      catState('fired')
      flight.leave()
      flight.cue('circuit', plans.first)
      host.hero(null)
      machinery.go('shuttle_' + CAT, 0)
      machinery.go('deflector_' + CAT, 0)
    },
    go_around() {
      flight.leave()
      flight.cue('circuit', plans.again)
    },
    landing() {
      flight.leave()
      flight.cue('landing')
    },
  }
  // Follow a planned path on deck, forwards or backwards.
  function run(path, table, way) {
    s.kind = 'deck'
    s.run = { path, table, way, roll: s.v.roll_m || 0, nose: s.v.roll_nose || 0, tug: tug.roll }
  }
  function along() {
    const { path, table, way, roll, nose: turned, tug: spun } = s.run,
      go = table.at(s.t),
      p = read(path, way > 0 ? go : path.length - go)
    s.speed = s.t < table.seconds ? 1 : 0
    Object.assign(s.at, { x: p.x, z: p.z, heading: p.heading })
    s.v.roll_m = roll + way * go
    if (path.th) {
      s.v.steer = (p.bar - p.heading) / (75 * D)
      s.v.roll_nose = turned + way * (way > 0 ? p.nose : path.nose[path.n - 1] - p.nose)
      tractors.put(tug, { x: p.tx, z: p.tz, heading: p.th, steer: p.steer, roll: spun + (way > 0 ? p.roll : p.roll - path.roll[path.n - 1]), v: way * s.speed })
      s.bar = { bar: p.bar, x: p.x + Math.cos(p.heading) * nose, z: p.z - Math.sin(p.heading) * nose }
      bar.set(tug, p.bar)
    } else {
      s.v.steer = Math.atan(nose * p.k) / (75 * D)
      s.v.roll_nose = turned + way * go
    }
    return s.t >= table.seconds
  }
  const settle = (dt, values, seconds) => {
    let left = 0
    for (const k in values) {
      s.v[k] = toward(s.v[k], values[k], dt / seconds)
      left = Math.max(left, Math.abs(s.v[k] - values[k]))
    }
    return left < 1e-6
  }
  // One step of each state. t: seconds in this state.
  const act = {
    parked() {
      if (s.tug === 'home' && s.t > 2) {
        if (s.sent !== 'fetch') {
          s.sent = 'fetch'
          send('fetch', 'coming', () => (s.ready = true))
        }
      }
      if (s.ready && ask('hook_up', 'hooking')) {
        s.ready = false
        tugState('hooking')
      }
    },
    hooking() {
      // Last centimetres, and the bar comes up onto the hook of the tractor.
      s.raise = ease(s.t / 2)
      if (s.t < 2.5) return
      s.attached = true
      const push = s.sent === 'meet'
      if (ask('tow', push ? 'pushed' : 'towed', push ? plans.back : plans.out)) tugState('towing')
    },
    towed: () => along() && enter('unhooking'),
    pushed: () => along() && enter('unhooking'),
    unhooking(dt) {
      s.raise = 1
      s.speed = 0
      if (s.tug === 'towing') tugState('unhooking')
      if (settle(dt, { steer: 0 }, 1) && s.t > 2) {
        s.attached = false
        host.hero(s.at)
        enter(s.sent === 'meet' ? 'parked' : 'starting')
      }
    },
    starting(dt) {
      // One engine after the other.
      if (!s.lit) {
        if (reasons('start_engines', world()).length) {
          s.why = reasons('start_engines', world()).join(', ')
          return
        }
        s.lit = true
        s.asked.push('start_engines')
      }
      s.engines = Math.min(1, s.engines + dt / 9)
      if (s.engines === 1) ask('taxi', 'taxi_out', plans.taxiOut)
    },
    taxi_out(dt) {
      if (!s.entered && s.t > plans.pace.taxiOut.seconds * 0.55) {
        // Before the deflector, while there is still room to stop.
        const why = reasons('enter_catapult', world())
        s.why = why.join(', ')
        if (why.length) return void (s.t -= dt)
        s.entered = true
        s.asked.push('enter_catapult')
      }
      // The launch bar goes down in the last 2 m and drops over the shuttle at the stop.
      if (s.run.path.length - s.run.table.at(s.t) < 2) settle(dt, { launch_bar: 1 }, 1)
      if (!along()) return
      s.speed = 0
      catState('occupied')
      host.hero(s.at)
      enter('spreading')
    },
    spreading(dt) {
      s.v.steer = 0
      const a = settle(dt, { wing_fold: 0 }, 9),
        b = settle(dt, { flaps: 0.62 }, 6)
      if (a && b && s.t > 10) enter('launching')
    },
    launching(dt) {
      const before = flight.time()
      flight.advance(dt)
      if (before < plans.fire && flight.time() >= plans.fire) {
        // The last look of the catapult officer.
        flight.seek(plans.fire)
        fromClip()
        const why = reasons('launch', world())
        s.why = why.join(', ')
        if (why.length) return void flight.seek(before)
        s.asked.push('launch')
        flight.advance(Math.max(0, before + dt - plans.fire) + 1e-6)
      }
      const over = flight.time() - plans.off
      if (over < 0) {
        flight.apply()
        return fromClip()
      }
      flight.seek(plans.off)
      fromClip()
      enter('circuit')
      carry(over)
    },
    circuit: (dt) => fly(dt),
    go_around: (dt) => fly(dt),
    landing(dt) {
      flight.advance(dt)
      if (flight.time() >= plans.end) flight.seek(plans.end)
      else flight.apply()
      fromClip()
      if (flight.time() < plans.end) return
      const v = flight.leave(),
        sum = flight.solve('landing').sum
      // From here the wire winds itself in.
      machinery.go('wire_' + (sum.wire + 1), 0)
      s.tilt = v.th
      Object.assign(s.v, { main_compress: v.mc, nose_compress: v.nc, flaps: v.flaps, hook: v.hook, wing_fold: v.fold, throttle: v.thr, ab: 0, gear: 0, launch_bar: 0, pitch: 0, roll: 0, rudder: 0 })
      s.landed++
      s.lit = s.entered = false
      enter('taxi_in')
      along()
      host.hero(s.at)
    },
    taxi_in(dt) {
      const done = along()
      settle(dt, { flaps: 0, hook: 0 }, 3)
      settle(dt, { wing_fold: 1 }, 7)
      if (!done || s.v.wing_fold < 1) return
      s.speed = 0
      host.hero(s.at)
      enter('stopping')
    },
    stopping(dt) {
      settle(dt, { steer: 0 }, 1)
      s.engines = Math.max(0, s.engines - dt / 5)
      if (!s.engines) enter('waiting')
    },
    waiting() {
      if (s.sent !== 'meet') {
        s.sent = 'meet'
        send('meet', 'coming', () => (s.ready = true))
      }
      if (s.ready && ask('hook_up', 'hooking')) {
        s.ready = false
        tugState('hooking')
      }
    },
  }
  // Time left over from the last step of the flight before.
  function carry(dt) {
    flight.advance(dt)
    flight.apply()
  }
  function fly(dt) {
    const over = flight.time() + dt - flight.duration()
    flight.advance(dt)
    flight.apply()
    const c = flight.shown()
    Object.assign(s.v, { throttle: c.thr, ab: c.ab, hook: c.hook, gear: c.gear })
    if (!flight.ended()) return
    // Clear to land? Otherwise it goes round once more.
    if (!ask('land', 'landing')) {
      s.note = 'Waved off: ' + s.why
      enter('go_around')
    } else s.note = ''
    carry(over)
  }
  function fromClip() {
    const v = flight.value
    Object.assign(s.v, { throttle: v('thr'), ab: v('ab'), wing_fold: v('fold'), launch_bar: v('bar'), hook: v('hook'), gear: v('gear') })
    const p = jet.root.position
    if (s.kind === 'clip' || s.state === 'landing') Object.assign(s.at, { x: p.x, z: p.z, heading: flight.heading() + v('yaw') })
  }
  // Two rectangles sets in contact?
  const touching = (a, b) => a.some((p) => b.some((q) => host.overlap(p, q)))

  // Stop everything if something on deck touches the aircraft. This must never happen.
  function watch() {
    if (s.kind !== 'deck' && s.state !== 'hooking') return
    const kind = s.v.wing_fold < 0.5 ? 'F18F_spread' : 'F18F_folded',
      own = ['hooking', 'towed', 'pushed', 'unhooking', 'waiting', 'parked'].includes(s.state),
      [hit] = links.obstacles.hits(parts(s.at, kind, 0), { part: 'high', spot: SPOT, tractor: own ? tug : null })
    if (hit) throw Error(`${AIRCRAFT[s.state].text}: contact with ${hit}`)
  }

  function step(dt) {
    if (!on || !dt || s.fault) return false
    // Long steps are split, so that a fast replay takes the same decisions.
    try {
      for (let left = dt; left > 1e-9; left -= 0.1) once(Math.min(0.1, left))
    } catch (e) {
      s.fault = e.message
      console.warn('Deck story stopped: ' + e.message)
    }
    draw(dt)
    return true
  }
  function once(dt) {
    s.t += dt
    s.clock += dt
    machinery.step(dt)
    tractors.step(dt)
    if (tug.route || s.tug === 'home' || s.tug === 'leaving' || s.tug === 'coming') {
      s.bar = bar.follow(tug)
      s.raise = 1
    }
    if (s.cat === 'fired' && s.state !== 'launching' && machinery.parts['shuttle_' + CAT].value < 0.05) catState('ready')
    act[s.state](dt)
    s.v.main_compress = toward(s.v.main_compress, 0.8, dt * 0.4)
    s.v.nose_compress = toward(s.v.nose_compress, 0.8, dt * 0.4)
    s.tilt = toward(s.tilt, 0, dt * 0.02)
    const foul = s.state === 'landing' ? 'clear' : (s.state !== 'circuit' && s.state !== 'go_around' && inStrip()) || others(stripBox()) || machinery.parts.wire_1.value + machinery.parts.wire_2.value + machinery.parts.wire_3.value > 0.05 ? 'foul' : 'clear'
    s.strip = follow(LANDING_AREA, s.strip, foul)
    s.wait = s.why ? s.wait + dt : 0
    if (s.wait > 120) throw Error('Waits too long: ' + s.why)
    watch()
  }
  // The aircraft and the bar, where the story has them now.
  function draw(dt = 0) {
    if (!flight.mode()) host.pose(s.at, s.v, { engines: s.engines, tilt: s.tilt })
    if (s.bar) tow.trail(s.bar, s.raise)
    host.moved(dt)
  }

  return {
    get on() {
      return on
    },
    // Returns '' or the reason why the story cannot run.
    start() {
      stop()
      try {
        plans = prepare()
      } catch (e) {
        host.hero(host.spot())
        return e.message
      }
      const parked = plans.parked
      s = {
        state: 'parked',
        tug: 'home',
        cat: 'ready',
        strip: 'clear',
        kind: 'deck',
        t: 0,
        clock: 0,
        wait: 0,
        why: '',
        note: '',
        cycle: 0,
        landed: 0,
        speed: 0,
        engines: 0,
        attached: false,
        tilt: 0,
        raise: 1,
        log: [],
        asked: [],
        fault: '',
        at: { x: parked.x, z: parked.z, heading: parked.heading },
        v: { wing_fold: 1, main_compress: 0.8, nose_compress: 0.8, flaps: 0, hook: 0, launch_bar: 0, throttle: 0, ab: 0, gear: 0, pitch: 0, roll: 0, rudder: 0, steer: 0, roll_m: 0, roll_nose: 0 },
      }
      on = true
      tractors.put(tug, home)
      bar.set(tug)
      s.bar = bar.state()
      begin.parked()
      draw()
      return ''
    },
    stop,
    step,
    draw,
    plans: () => plans,
    // For the panel and for tests.
    state: () => s && { ...s, at: { ...s.at }, v: { ...s.v }, text: AIRCRAFT[s.state].text, tugAt: { x: tug.x, z: tug.z, heading: tug.heading } },
    rolling: () => on && (flight.mode() ? flight.rolling() : s.speed > 0),
    // Which shot tells this moment best. director: the edit of a solved flight.
    shot() {
      const q = s.t
      switch (s.state) {
        case 'parked':
          return s.tug === 'leaving' ? 'bow3' : 'tug'
        case 'waiting':
          return 'tug'
        case 'hooking':
          return 'bar'
        case 'towed':
          return q < 13 ? 'quarter' : q < 26 ? 'high' : 'tug'
        case 'pushed':
          return q < 8 ? 'bar' : q < 20 ? 'high' : 'quarter'
        case 'unhooking':
          return 'bar'
        case 'starting':
          return q < 14 ? 'quarter' : 'tail'
        case 'taxi_out':
          return q < 9 ? 'high' : q < 16 ? 'pilot' : 'signal'
        case 'spreading':
          return 'bow3'
        case 'launching':
        case 'landing':
          return 'director'
        case 'circuit':
        case 'go_around': {
          const m = (s.state === 'circuit' ? plans.first : plans.again).marks
          // Every row: until this second, this shot.
          return [
            [8, 'side'],
            [19, 'follow'],
            [31, 'left'],
            [m.turned - 2, 'ship'],
            [m.turned + 7, 'belly'],
            [m.abeam + 8, 'ship'],
            [m.base - 4, 'side'],
            [m.base + 12, 'follow'],
            [m.base + 30, 'ship'],
            [m.final - 9, 'left'],
            [m.final + 1.5, 'pilot'],
            [Infinity, 'follow'],
          ].find(([until]) => q < until)[1]
        }
        case 'taxi_in':
          return q < 9 ? 'quarter' : q < 20 ? 'high' : 'side'
        default:
          return 'quarter'
      }
    },
  }
  function stop() {
    if (!on) return
    on = false
    if (flight.mode()) flight.leave()
    tow.detach()
    machinery.halt(CAT)
    for (const id of ['shuttle_' + CAT, 'deflector_' + CAT, 'wire_1', 'wire_2', 'wire_3']) {
      machinery.cancel(id)
      machinery.set(id, 0)
    }
    tractors.reset(true)
    host.hero(plans.parked)
  }
}
