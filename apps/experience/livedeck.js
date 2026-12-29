// The living deck: plays in 3D what the handler of apps/deck decides. Everything is read from
// the plan for one second, so the clock can run, stand still or jump. Nothing here decides
// anything and nothing is solved but the flights, which are the same as everywhere else.
//
// Who is drawn how: folded aircraft are the light copies of Ocean/jets.js. One that launches or
// lands is the rigged jet with engines, wire, smoke and sound, played by flight.js. Up to three
// more with open wings are doubles of it, further ones are light copies with open wings.
import * as THREE from 'three'
import map from '../deck/Map.json'
import day from '../deck/Day.json'
import { createLivePage } from '../deck/livepage.js'
import { createHangar } from '../deck/hangar.js'
import { copies } from '../../Ocean/carrier.js'
import { createPlans } from './flightplan.js'
import { DECK_Y, SINK } from '../../Ocean/tires.js'
import { bar } from './tow.js'
import { dolly } from './dolly.js'
import { LENGTH } from './haul.js'
import { LEAD, recovers, SALUTE, shows } from './lightrules.js'

const D = Math.PI / 180,
  DECK = 20,
  DEEP = 10.52 / 11, // the handler counts 11 m to the hangar, the model has 10.52
  DOUBLES = 3,
  START = 20, // seconds before the first launch at which it begins
  { clamp, smoothstep } = THREE.MathUtils,
  UP = new THREE.Vector3(0, 1, 0)
const HOT = new Set(['starting', 'ready', 'hold', 'taxi', 'spreading', 'catapult', 'power', 'launch', 'away', 'flight', 'final', 'landing', 'taxi_in', 'stopping'])
// When an aircraft shows its lights in the dark. The pilot turns them on at full power: that is
// the salute, and the catapult officer answers it. After a landing they go off in the wire.
const SHOWS = new Set(['launch', 'away', 'flight', 'final', 'landing', 'rotor', 'hover', 'guard flight', 'guard'])
export const HELO = '613',
  HAWK = '600'

export function createLiveDeck({ model, jet, flight, crafts, fleet, squad, machinery, tractors, shadows, lamps, changed }) {
  let on = false,
    t = 0,
    ready = false, // is there anything to play yet?
    news = null,
    decisions = [],
    flights = [],
    drawn = NaN,
    lamped = ''
  const page = createLivePage(map, () => {}, (n) => {
    if (!ready) {
      ready = true
      decisions = []
      flights = []
      t = n.zero - START
    }
    news = n
    decisions = decisions.concat(n.decisions).sort((a, b) => a.t - b.t)
    flights = flights.concat(n.flights).sort((a, b) => a.from - b.from)
    drawn = NaN
    changed()
  })
  const track = ({ p, a, end }) => ({ p: { x: p.x, z: p.z }, a, end }),
    places = { catapults: Object.fromEntries(Object.entries(flight.catapults).map(([n, c]) => [n, track(c)])), recovery: track(flight.recovery), gear: flight.gear },
    plans = createPlans(places),
    solve = (f) => {
      if (f.cat) plans.settings.catapult = f.cat
      else plans.settings[f.key].pass = f.pass
      return (f.run ??= plans.solve(f.key))
    }
  const kinds = new Map(map.aircraft.map((r) => [r.label.split(' ').pop(), r.kind])),
    jets = () => [...page.all.values()].filter((a) => a.kind?.startsWith('F18F')),
    doubles = Array.from({ length: DOUBLES }, () => ({ ...jet.double(), id: null })),
    bars = Array.from({ length: 4 }, () => {
      const m = bar()
      m.visible = false
      model.add(m)
      return m
    }),
    // Below deck everything is a copy: low tractors without a tow bar, and folded aircraft.
    hangar = createHangar(map),
    below = { tugs: copies(dolly(), 12), jets: new Map() },
    // What the cameras look at.
    focus = { root: new THREE.Object3D(), id: null }
  model.add(focus.root, below.tugs.group)

  // The flight that is on now, and the next ones, solved early enough.
  // After a landing the plan takes over when the aircraft starts to roll.
  const over = (f) => f.at + (f.cat ? solve(f).x.length / 60 : solve(f).sum.stop + 4.6),
    current = () => flights.findLast((f) => t >= f.from && t < over(f)) || null
  let flying = null
  const place = (o, p, y = 0) => {
    o.position.set(p.x, DECK + (p.y < 0 ? p.y * DEEP : p.y) + y, p.z)
    o.rotation.set(0, p.heading, 0)
    flight.loosen(o, smoothstep(p.y, 4, 40))
    return o
  }
  const holder = new THREE.Object3D()
  holder.rotation.order = 'YZX'
  const rows = new Map()

  function lit(type, p, id) {
    if (!lamps.hidden(type)) return true
    if (p.state === 'landing') {
      const f = flights.findLast((q) => q.jet === id && !q.cat && q.at <= t)
      return !f || shows('landing', solve(f).sum, t - f.at)
    }
    if (SHOWS.has(p.state)) return true
    if (p.state !== 'power') return false
    const f = flights.find((q) => q.jet === id && q.cat && q.at + 20 > t)
    return !!f && t > f.at + solve(f).sum.t0 - SALUTE
  }

  // Are aircraft landing now, or soon? Then the landing area is lit.
  const recovering = () => flights.some((f) => !f.cat && t > f.at - LEAD && (t < f.at || recovers('landing', solve(f).sum, t - f.at)))

  // Where an aircraft is now: on the flight deck, in the air, on a lift or below deck.
  const spot = (id) => below.jets.get(id) || page.at(id, t)
  const M = new THREE.Matrix4()
  // A platform that is up hides the hangar from above: the sight line runs under its outer edge.
  const sees = () => double.eye.y < 19 + 0.4 * Math.max(0, Math.abs(double.eye.z) - 37) || page.values(t).lifts.some((v) => v > 0.1)
  let seen = true,
    shown = []
  function lower() {
    seen = sees()
    const { jets, tugs } = seen ? hangar.scene(news?.rides || [], t) : { jets: [], tugs: [] }
    below.jets = new Map(jets.map((p) => [p.id, { fold: 1, jet: '', ...p }]))
    tugs.forEach((p, i) => {
      place(holder, p).updateMatrix()
      below.tugs.place(i, holder.matrix)
    })
    below.tugs.show(tugs.length)
  }

  // Everything at second t.
  function draw() {
    const f = current()
    if (f !== flying) {
      flying = f
      if (f) flight.ride(f.key, solve(f), { number: f.jet, catapult: f.cat })
      else flight.alight()
    }
    const v = page.values(t),
      list = [],
      open = []
    lower()
    for (const a of [...jets(), ...[...below.jets.keys()].filter((id) => !page.all.has(id)).map((id) => ({ id, parts: [] }))]) {
      const p = below.jets.get(a.id) || page.at(a.id, t)
      if ((p.state === 'hangar' && !below.jets.has(a.id)) || (p.state === 'away' && t >= a.parts.findLast((q) => q.t0 <= t).t1)) continue
      const r = rows.get(a.id) || { id: a.id, modex: a.id, at: new THREE.Vector3(), matrix: new THREE.Matrix4() }
      rows.set(a.id, r)
      place(holder, p, -SINK.F18F).updateMatrix()
      r.matrix.copy(holder.matrix)
      r.at.copy(holder.position).y += SINK.F18F
      r.heading = p.heading / D
      r.spread = p.fold < 0.5
      r.active = HOT.has(p.state)
      r.drawn = flying?.jet !== a.id
      r.p = p
      // The rigged jet of the flight has its own lamps.
      r.lit = r.drawn && lit('F18F', p, a.id)
      if (!r.drawn) flying.lit = lit('F18F', p, a.id)
      r.feet = r.drawn && (Math.abs(p.y) < 0.5 || p.state === 'lift' || below.jets.has(a.id))
      list.push(r)
      if (r.drawn && p.fold < 0.985) open.push(r)
    }
    double(open)
    shown = list
    fleet.live(list)
    others()
    pull(v)
    if (flying) {
      flight.seek(t - flying.at)
      // The plan has its own time for the deflectors, which others wait for.
      drive(v)
    } else drive(v, true)
    drawn = t
    shadows.redraw()
  }
  // Which aircraft with open wings get a rigged double: those that already have one, then the
  // closest to the camera.
  function double(open) {
    const eye = double.eye
    open.sort((a, b) => a.at.distanceToSquared(eye) - b.at.distanceToSquared(eye))
    const want = open.filter((r) => r.p.y < 150).slice(0, DOUBLES)
    for (const d of doubles) if (!want.some((r) => r.id === d.id)) d.id = null
    for (const r of want) {
      let d = doubles.find((q) => q.id === r.id)
      if (!d) {
        d = doubles.find((q) => !q.id)
        d.id = r.id
        d.number(r.id)
      }
      r.drawn = false
      place(d.root, r.p, -SINK.F18F)
      // Before a launch it stands as at the start of that launch, after a landing as at its end.
      const out = ['spreading', 'catapult', 'power', 'hold', 'launch', 'away'].includes(r.p.state),
        f = out ? flights.find((q) => q.jet === r.id && q.at + 40 > t && q.cat) : flights.findLast((q) => q.jet === r.id && !q.cat && q.at < t + 400)
      if (f) d.pose({ ...flight.controls(solve(f), out ? clamp(t - f.at, 3.4, 60) : Math.max(0, t - f.at), out), wing_fold: r.p.fold, ...(r.p.y > 200 && { gear: 1, hook: 0 }) })
      else d.pose({ wing_fold: r.p.fold, main_compress: 0.8, nose_compress: 0.8 })
    }
    for (const d of doubles) d.root.visible = !!d.id
  }
  double.eye = new THREE.Vector3()

  // The E-2D and the rescue helicopter are rigged whenever they do something.
  const away = (a) => a.parts.length && t >= a.parts[0].t0 && (t < a.parts.at(-1).t1 || Math.hypot(a.parts.at(-1).rows.at(-1)[0] - a.first.x, a.parts.at(-1).rows.at(-1)[1] - a.first.z) > 0.05)
  const guests = []
  function others() {
    const hidden = new Map()
    guests.length = 0
    for (const [id, type] of [[HAWK, 'E2D'], [HELO, 'MH60S']]) {
      const a = page.all.get(id),
        r = squad.rows().find((q) => q.number === id),
        craft = crafts(type)
      if (!a || !r) continue
      if (!away(a)) {
        craft.away()
        continue
      }
      hidden.set(r.spot, { hidden: true })
      const p = page.at(id, t),
        gone = p.state === 'away' && t >= a.parts.findLast((q) => q.t0 <= t).t1
      craft.root.visible = !gone
      if (gone) craft.shades.hide()
      const g = { craft, p, type, id, hot: type === 'E2D' ? HOT.has(p.state) : ['rotor', 'hover', 'guard', 'guard flight'].includes(p.state), lit: lit(type, p, id) }
      if (!gone) guests.push(g)
      if (gone || flying?.jet === id) continue
      const { turned, rate } = spin(a, type)
      place(craft.root, p, -craft.sink)
      // Wheels on deck are pressed flat and have a shade.
      craft.press.aboard.value = p.y < 0.5 ? 1 : 0
      craft.press.level.value = DECK_Y
      if (p.y < 0.5) craft.shades.stand(p.heading)
      else craft.shades.hide()
      if (type === 'E2D') {
        const f = ['spreading', 'catapult', 'power', 'taxi', 'starting', 'ready', 'hold'].includes(p.state) ? null : flights.findLast((q) => q.jet === id && !q.cat && q.at < t + 400),
          k = (name) => (f ? flight.controls(solve(f), clamp(t - f.at, 0, 99))[name] || 0 : 0)
        craft.pose({ wing_fold: p.fold, gear: p.y > 200 ? 1 : 0, launch_bar: 0, flaps: k('flaps'), hook: p.y > 200 ? 0 : k('hook'), roll: 0, rudder: 0, pitch: 0, strut: 0, roll_m: 0 }, { turns: turned * 18.4, dome: g.hot ? (t * 5.5) / 60 : 0, sweep: 0.3 * rate })
      } else craft.pose({ rotor_fold: p.fold, cone: 0.35 * rate, stabilator: rate * 0.6 }, { turns: turned * 4.3, sweep: 0.107 * rate, lean: [0, 0] })
    }
    squad.override(hidden)
  }
  // Seconds that the shaft has turned at full speed, with a soft start and stop.
  function spin(a, type) {
    const works = (p) => (type === 'E2D' ? HOT.has(p.state) : ['rotor', 'hover', 'guard', 'guard flight'].includes(p.state)),
      soft = 20,
      from = a.parts.find((q) => q.t1 > t - 1e-6 && works(q)) && a.parts.findLast((q, i) => q.t0 <= t && works(q) && !(i && works(a.parts[i - 1]) && a.parts[i - 1].t1 >= q.t0 - 1)),
      s = from ? t - from.t0 : 0,
      last = a.parts.findLast((q) => works(q)),
      left = last ? last.t1 - t : 0,
      rate = from ? clamp(Math.min(s, left) / soft, 0, 1) : 0
    return { rate, turned: s < soft ? (s * s) / 2 / soft : s - soft / 2 }
  }

  // Tractors and tow bars.
  const nose = jet.axle,
    before = new Map()
  function pull() {
    let n = 0
    for (const c of tractors.list) {
      const p = page.at(c.id, t),
        was = before.get(c.id)
      if (!was || Math.abs(was.x - p.x) + Math.abs(was.z - p.z) + Math.abs(was.heading - p.heading) > 1e-5) {
        const ahead = was ? (p.x - was.x) * Math.cos(p.heading) - (p.z - was.z) * Math.sin(p.heading) : 0,
          turn = was ? Math.atan2(Math.sin(p.heading - was.heading), Math.cos(p.heading - was.heading)) : 0,
          home = Math.hypot(p.x - c.home.x, p.z - c.home.z) < 0.02
        if (!home || c.moved) tractors.put(c, { x: p.x, z: p.z, heading: p.heading, v: 0, roll: c.roll + clamp(ahead, -5, 5), steer: Math.abs(ahead) > 0.004 && Math.abs(ahead) < 2 ? clamp(Math.atan((turn / ahead) * 1.885), -0.7, 0.7) : c.steer })
        before.set(c.id, p)
      }
      // The bar is there from the hooking to the unhooking.
      const load = p.state === 'tow' && p.jet
      if (load && n < bars.length) bind(bars[n++], page.at(load, t), p, c.hook, kinds.get(load))
    }
    for (const a of page.all.values()) {
      if (n >= bars.length || !a.parts.length) continue
      const p = page.at(a.id, t)
      if (p.state !== 'hooking' && p.state !== 'unhooking') continue
      // The tractor that stands in front of it.
      const [x, z] = axle(p, a.kind),
        c = tractors.list.reduce((m, q) => (Math.hypot(q.x - x, q.z - z) < Math.hypot(m.x - x, m.z - z) ? q : m))
      if (Math.hypot(c.x - x, c.z - z) < 12) bind(bars[n++], p, c, c.hook, a.kind)
    }
    while (n < bars.length) bars[n++].visible = false
  }
  const axle = (p, kind) => ((w) => [p.x + Math.cos(p.heading) * w, p.z - Math.sin(p.heading) * w])(kind?.startsWith('E2D') ? 7.1 : nose.x)
  function bind(m, plane, tug, hook, kind) {
    const [x, z] = axle(plane, kind),
      hx = tug.x + Math.cos(tug.heading) * hook,
      hz = tug.z - Math.sin(tug.heading) * hook
    m.visible = true
    m.position.set(x, DECK + nose.y, z)
    m.rotation.set(0, Math.atan2(-(hz - z), hx - x), Math.asin((0.35 - nose.y) / LENGTH))
  }

  // Deflectors, shuttles, lifts, and the wires when no landing moves them.
  function set(id, value) {
    if (Math.abs(machinery.parts[id].value - value) > 1e-3) machinery.set(id, value)
  }
  const LIFTS = map.lifts.map((l) => l.id)
  function drive(v, wires) {
    v.deflectors.forEach((x, i) => set('deflector_' + (i + 1), x))
    v.shuttles.forEach((x, i) => set('shuttle_' + (i + 1), x))
    v.lifts.forEach((x, i) => set(LIFTS[i], x * DEEP))
    if (wires) v.wires.forEach((x, i) => set('wire_' + (i + 1), x))
  }

  // ---------------------------------------------------------------- what happens
  const WORTH = { power: 9, launch: 9, final: 9, landing: 9, lift: 7, spreading: 6, taxi_in: 5, hover: 5, unfolding: 4, towed: 4, pushed: 5, taxi: 4, catapult: 3, chained: 2, hooking: 2, unhooking: 2, flight: 1 }
  const BELOW = { towed: 6, pushed: 6, chained: 3, unhooking: 3 }
  // What is worth a look now, best first: {id, state, worth, since}.
  function events() {
    const list = []
    for (const a of page.all.values()) {
      if (!a.kind) continue
      const q = a.parts.findLast((p) => p.t0 <= t)
      if (!q || q.t1 <= t || !WORTH[q.state] || q.rows[0][3] > 300) continue
      list.push({ id: a.id, state: q.state, worth: WORTH[q.state], since: t - q.t0, left: q.t1 - t })
    }
    for (const r of news?.rides || [])
      for (const id of [r.down, r.up]) if (BELOW[below.jets.get(id)?.state]) list.push({ id, state: below.jets.get(id).state, worth: BELOW[below.jets.get(id).state], since: 0, left: 9 })
    return list.sort((a, b) => b.worth - a.worth || a.since - b.since)
  }
  const far = (l, p) => Math.hypot((l.min[0] + l.max[0]) / 2 - p.x, (l.min[1] + l.max[1]) / 2 - p.z)
  const last = () => (news?.done ? Math.max(...[...page.all.values()].filter((a) => a.kind && a.parts.length).map((a) => a.parts.at(-1).t1)) : Infinity)
  let quiet = 0, skipQuiet = true

  return {
    hangarBatches: [below.tugs.group],
    get on() {
      return on
    },
    // options: a flight plan for the handler, or nothing for the recorded day.
    start(options) {
      on = true
      ready = false
      news = null
      flying = null
      quiet = 0
      rows.clear()
      before.clear()
      page.stop()
      if (options) page.run(options)
      else page.play(day)
    },
    stop() {
      on = false
      page.stop()
      flight.alight()
      flying = null
      for (const d of doubles) (d.id = null), (d.root.visible = false)
      for (const b of bars) b.visible = false
      below.tugs.show(0)
      below.jets = new Map()
      for (const type of ['E2D', 'MH60S']) crafts(type).away()
      squad.override(new Map())
    },
    // Walking keeps the real quiet intervals; other cameras skip them by default.
    get skipQuiet() { return skipQuiet },
    set skipQuiet(value) { skipQuiet = !!value },
    // dt: seconds on deck. Never past what is decided; optionally skip empty hours.
    step(dt, cam) {
      if (!on || !ready) return
      model.worldToLocal(double.eye.copy(cam.position))
      if (dt) {
        t = Math.min(t + dt, Math.max(t, (news.done ? last() + 20 : news.sure) - 0.01))
        const next = page.quietUntil(t)
        // The minutes below deck are worth a look, too.
        if (skipQuiet && hangar.works(news.rides, t) < 0 && next && next !== Infinity && next - t > 25 && next - 8 <= (news.done ? Infinity : news.sure)) {
          quiet = next - 8 - t
          t = next - 8
        }
        // The day is over: again from the start.
        if (news.done && t >= last() + 19) t = news.zero - START
      }
      // A landing takes a quarter of a second or more to solve, so the worker does it. What is
      // needed before it answers, or without a worker, is solved here.
      const soon = flights.find((f) => !f.run && !f.asked && f.from > t && f.from < t + 90)
      if (soon) {
        soon.asked = page.fly({ places, key: soon.key, cat: soon.cat, pass: soon.pass }, (run) => (soon.run ??= run))
        if (!soon.asked) solve(soon)
      }
      const rule = ['F18F', 'E2D', 'MH60S'].map(lamps.hidden).join()
      if (dt || drawn !== t || flying || rule !== lamped || seen !== sees()) draw()
      lamped = rule
    },
    draw,
    go(x) {
      t = clamp(x, news ? news.zero - 900 : 0, news?.done ? last() : (news?.sure ?? 0))
      quiet = 0
      before.clear()
      draw()
    },
    get ready() {
      return ready
    },
    get t() {
      return t
    },
    get clock() {
      return news ? t - news.zero : 0
    },
    range: () => (news ? [-900, (news.done ? last() : news.sure) - news.zero] : [0, 1]),
    get zero() {
      return news?.zero ?? 0
    },
    report: () => news?.report || null,
    // For the weapons, see arms.js.
    plan: () => ({ t, flights, rides: news?.rides || [] }),
    decisions: () => decisions,
    flight: () => flying,
    // For the tests: every flight, with the second at which the catapult fires, and every exchange by lift.
    flights: () => flights.map((f) => ({ jet: f.jet, cat: f.cat, at: f.at, fire: f.cat ? f.at + solve(f).sum.t0 : null })),
    rides: () => news?.rides || [],
    // Who launches or touches down within these seconds?
    soon: (seconds) => flights.find((f) => (f.td ?? f.from) > t && (f.td ?? f.from) < t + seconds)?.jet,
    // The launch crew: catapult and second of the launch, from the moment it takes its places.
    crew() {
      const f = flights.find((q) => q.cat && t > q.at - 14 && t < q.at + 22)
      return f && { cat: f.cat, script: t - f.at, release: t - f.at - solve(f).sum.t0, side: [...page.people().values()].flatMap((p) => (p.role === 'director' ? p.acts : [])).find((a) => a.what === 'launch' && Math.abs(a.script - f.at) < 1)?.side }
    },
    // Aircraft with moving parts that are drawn now, each with the number that it has on this deck.
    rigged: () => [
      ...(flying && !flight.guest() ? [{ id: flying.jet, craft: jet }] : []),
      ...doubles.filter((d) => d.id && d.root.visible).map((d) => ({ id: d.id, craft: d })),
      ...guests.map((g) => ({ id: g.id, craft: g.craft })),
    ],
    // The nose axle of the F/A-18F that stands here, for the man at its gear.
    axle(at, out) {
      for (const r of shown) {
        if (Math.abs(r.at.y - DECK) > 0.5) continue
        const h = r.heading * D
        out.copy(nose).applyAxisAngle(UP, h).add(r.at)
        out.y -= SINK.F18F
        if (Math.hypot(out.x - at.x, out.z - at.z) < 2.5) return out
      }
      return null
    },
    events,
    // How long nothing happened before the last jump of the clock, once.
    skipped: () => ((q) => ((quiet = 0), q))(quiet),
    // Who is on deck, with all their ways and tasks so far.
    people: page.people,
    ids: () => [...page.all.values()].filter((a) => a.kind).map((a) => a.id),
    at: spot,
    // The lift bay next to an aircraft that is below the flight deck: {u, side}, or null.
    bay(id) {
      const p = spot(id)
      if (!(p.y < -1)) return null
      const l = map.lifts.reduce((m, q) => (far(q, p) < far(m, p) ? q : m))
      return { u: (l.min[0] + l.max[0]) / 2, side: Math.sign(l.min[1] + l.max[1]) }
    },
    guests: () => guests,
    recovering,
    // Whose lamps are allowed to burn now, for the tests.
    shows: () => [...shown.filter((r) => r.lit).map((r) => r.id), ...(flying?.lit ? [flying.jet] : []), ...guests.filter((g) => g.lit).map((g) => g.id)],
    // For the cameras: an aircraft that is followed, as an object in the scene.
    focus(id) {
      const p = spot(id)
      place(focus.root, p).updateWorldMatrix(true, false)
      focus.id = id
      return focus
    },
  }
}
