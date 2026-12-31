// The deck story without the renderer: node --test tests/story.test.mjs (after npm ci --prefix Ocean)
import test from 'node:test'
import assert from 'node:assert/strict'
import { plan, candidates, trace, pace, read, join } from '../apps/experience/path.js'
import { haul, trailer } from '../apps/experience/haul.js'
import { circuit, PATTERN } from '../apps/experience/circuit.js'
import { RULES, reasons, follow, AIRCRAFT, TRACTOR, CATAPULT, LANDING_AREA } from '../apps/experience/rules.js'
import { launch, landing } from '../Simulation/Web/sim.js'

const D = Math.PI / 180,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const A = { x: 210, z: 26, heading: 90 * D },
  B = { x: 188, z: -20.5, heading: 180 * D },
  RIG = { base: 5.815, bar: 6, hook: -2.41, rear: 0.965, axles: 1.885 }

test('paths meet both ends and never jump', () => {
  const goals = [B, { x: 221, z: -4.3, heading: 1.5 * D }, { x: 150, z: 5, heading: -100 * D }]
  for (const to of goals)
    for (const c of candidates(A, to, { radius: 9, ramp: 7, lead: 2, tail: 3 })) {
      const p = trace(c)
      assert.ok(p.error < 0.02, `misses by ${p.error}`)
      assert.ok(Math.abs(wrap(p.heading[p.n - 1] - to.heading)) < 1e-9)
      for (let i = 1; i < p.n; i++) {
        assert.ok(Math.abs(p.k[i]) <= 1 / 9 + 1e-9)
        assert.ok(Math.abs(p.k[i] - p.k[i - 1]) < 0.0025, 'nose wheels jump')
      }
    }
})

test('a path that is not accepted is not used', () => {
  assert.equal(plan(A, B, { radius: 9, ramp: 7 }, () => false), null)
})

test('speed starts and ends at zero and stays under its limits', () => {
  const p = plan(A, B, { radius: 9, ramp: 7, lead: 2, tail: 3 }),
    t = pace(p, { top: 4, accel: 0.7, side: 0.8 })
  let last = 0
  for (let i = 1; i <= t.seconds * 20; i++) {
    const s = t.at(i / 20),
      v = (s - last) * 20
    assert.ok(v >= -1e-6 && v <= 4.01)
    assert.ok(v * v * Math.abs(read(p, s).k) < 0.85, 'too fast in the bend')
    last = s
  }
  assert.ok(Math.abs(t.at(t.seconds) - p.length) < 1e-6)
})

for (const hook of [-1.56, -2.41])
  test(`tractor, bar and aircraft stay connected with the hook at ${hook} m`, () => {
    const p = haul(plan(A, B, { radius: 12, ramp: 9, lead: 3, tail: 6 }), { ...RIG, hook })
    assert.ok(p.hitch < 60 * D && p.fold < 45 * D && p.lock < 28 * D, 'folds or steers too far')
    for (let i = 0; i < p.n; i += 10) {
      const nx = p.x[i] + Math.cos(p.heading[i]) * RIG.base,
        nz = p.z[i] - Math.sin(p.heading[i]) * RIG.base,
        hx = p.tx[i] + Math.cos(p.th[i]) * hook,
        hz = p.tz[i] - Math.sin(p.th[i]) * hook
      assert.ok(Math.abs(Math.hypot(hx - nx, hz - nz) - RIG.bar) < 1e-6, 'bar changes length')
    }
    // Neither the main wheels nor the rear wheels of the tractor slip sideways.
    for (let i = 20; i < p.n - 20; i += 10) {
      const side = (x, z, h, q) => Math.abs((x[i + 1] - x[i - 1]) * Math.sin(h) + (z[i + 1] - z[i - 1]) * Math.cos(h)) / q
      assert.ok(side(p.x, p.z, p.heading[i], 0.1) < 1e-3)
      const rx = p.tx.map((x, j) => x - Math.cos(p.th[j]) * RIG.rear),
        rz = p.tz.map((z, j) => z + Math.sin(p.th[j]) * RIG.rear)
      if (i % 200 === 0) assert.ok(side(rx, rz, p.th[i], 0.1) < 0.01, 'tractor slides')
    }
    // Straight at both ends, so the bar goes on and comes off without force.
    for (const i of [0, p.n - 1]) assert.ok(Math.abs(wrap(p.th[i] - p.heading[i])) < 0.3 * D)
  })

test('a trailing bar follows and lines up in reverse', () => {
  const bar = trailer(6, -2.41),
    t = { x: 0, z: 0, heading: 0 }
  bar.set(t, 0.6)
  for (let i = 0; i < 400; i++) bar.follow({ ...t, x: i * 0.1 })
  assert.ok(Math.abs(bar.state().bar) < 0.01)
  bar.set(t, 0.6)
  for (let i = 0; i < 80; i++) bar.follow({ ...t, x: -i * 0.1 })
  assert.ok(Math.abs(bar.state().bar) < 0.01)
})

test('the circuit joins the launch and the approach', () => {
  const L = launch({}),
    N = landing({}),
    cat = { x: 221.05, z: -4.28, a: 1.5 * D },
    rec = { x: 61.36, z: -1.9, a: 9.1 * D },
    state = (r, T, t, accel) => {
      const i = Math.round(t * 60),
        a = Math.max(0, i - 3),
        rate = (k) => ((r[k][i + 3] - r[k][a]) * 60) / (i + 3 - a),
        s = { x: T.x + Math.cos(T.a) * r.x[i], z: T.z - Math.sin(T.a) * r.x[i], heading: T.a, height: r.z[i], climb: rate('z'), speed: rate('x'), air: r.vair[i], accel: accel ? rate('vair') : 0 }
      for (const k of ['th', 'al', 'thr', 'ab', 'gear', 'flaps', 'hook', 'pitch', 'roll', 'rudder']) s[k] = r[k][i]
      return s
    },
    a = state(L, cat, 20.9, true),
    b = state(N, rec, 0)
  for (const [from, again] of [[a, false], [b, true]]) {
    const c = circuit(from, b, { wind: 12.86, again }),
      n = c.x.length - 1,
      dt = c.seconds / n
    for (const [i, s] of [[0, from], [n, b]]) {
      assert.ok(Math.hypot(c.x[i] - s.x, c.z[i] - s.z, c.y[i] - s.height) < 0.05, 'position')
      assert.ok(Math.abs(wrap(c.heading[i] - s.heading)) < 1e-3 && Math.abs(c.th[i] - s.th) < 1e-3 && Math.abs(c.bank[i]) < 1e-3, 'attitude')
      for (const k of ['gear', 'flaps', 'hook', 'thr', 'ab']) assert.ok(Math.abs(c[k][i] - s[k]) < 1e-3, k)
      const j = i ? n - 1 : 0,
        v = Math.hypot(c.x[j + 1] - c.x[j], c.z[j + 1] - c.z[j]) / dt
      assert.ok(Math.abs(v - s.speed) < 1.5, `speed ${v} for ${s.speed}`)
    }
    assert.ok(Math.max(...c.y) < PATTERN + 5 && Math.min(...c.y) > 10)
    assert.ok(Math.max(...c.bank) < 50 * D, 'bank')
    for (let i = 1; i <= n; i++) {
      assert.ok(Math.abs(c.bank[i] - c.bank[i - 1]) / dt < 40 * D, 'roll rate')
      assert.ok(Math.abs(c.heading[i] - c.heading[i - 1]) / dt < 20 * D, 'turn rate')
      assert.ok(Math.abs(c.th[i] - c.th[i - 1]) / dt < 12 * D, 'pitch rate')
    }
  }
})

// A deck on which every rule agrees. Each case below breaks one thing.
const good = {
  hook_up: { aircraft: { engines: 0, speed: 0 }, tractor: { moving: false, gap: 0 } },
  tow: { aircraft: { wings: 1 }, tractor: { attached: true }, path: '', lift: 0 },
  start_engines: { tractor: { attached: false, distance: 30 } },
  taxi: { aircraft: { engines: 1 }, tractor: { attached: false, moving: false }, deflector: 0, path: '', lift: 0 },
  enter_catapult: { shuttle: 0, track: '' },
  launch: { deflector: 50, aircraft: { wings: 0, bar: 1, hook: 0, engines: 1, throttle: 1 }, track: '' },
  land: { strip: '', wire: 0, barricade: 0, portLift: 0, aircraft: { hook: 1, gear: 0 } },
}
const bad = {
  hook_up: { engines_off: ['aircraft', 'engines', 0.4], standing: ['aircraft', 'speed', 1], in_place: ['tractor', 'gap', 0.4] },
  tow: { bar_on: ['tractor', 'attached', false], wings_folded: ['aircraft', 'wings', 0.5], path_clear: ['path', 'aircraft 210'], lifts_up: ['lift', 3] },
  start_engines: { bar_off: ['tractor', 'attached', true], tractor_away: ['tractor', 'distance', 9] },
  taxi: { bar_off: ['tractor', 'attached', true], engines_on: ['aircraft', 'engines', 0.5], tractor_away: ['tractor', 'moving', true], deflector_down: ['deflector', 50], path_clear: ['path', 'tractor T1'], lifts_up: ['lift', 10] },
  enter_catapult: { shuttle_back: ['shuttle', 40], track_clear: ['track', 'aircraft 222'] },
  launch: { deflector_up: ['deflector', 20], wings_locked: ['aircraft', 'wings', 0.2], bar_down: ['aircraft', 'bar', 0], hook_up: ['aircraft', 'hook', 1], full_power: ['aircraft', 'throttle', 0.6], track_clear: ['track', 'aircraft 222'] },
  land: { strip_clear: ['strip', 'tractor T1'], wires_ready: ['wire', 60], barricade_down: ['barricade', 80], lift_level: ['portLift', 5], hook_down: ['aircraft', 'hook', 0], gear_down: ['aircraft', 'gear', 1] },
}
for (const rule in RULES) {
  test(`rule before ${RULES[rule].before}`, () => {
    assert.deepEqual(reasons(rule, good[rule]), [])
    assert.deepEqual(Object.keys(bad[rule]).sort(), Object.keys(RULES[rule].checks).sort(), 'every check needs a case')
    for (const check in bad[rule]) {
      const world = structuredClone(good[rule]),
        [a, b, c] = bad[rule][check]
      if (c === undefined) world[a] = b
      else world[a][b] = c
      assert.equal(reasons(rule, world).length, 1, check)
      assert.ok(RULES[rule].checks[check](world), check)
    }
  })
}

test('states only follow each other as the tables allow', () => {
  for (const table of [AIRCRAFT, TRACTOR, CATAPULT, LANDING_AREA])
    for (const [from, { next, text }] of Object.entries(table)) {
      assert.ok(text && next.length)
      for (const to of next) assert.equal(follow(table, from, to), to)
    }
  assert.throws(() => follow(AIRCRAFT, 'parked', 'launching'))
  assert.throws(() => follow(AIRCRAFT, 'towed', 'taxi_out'))
  assert.throws(() => follow(CATAPULT, 'ready', 'fired'))
})
test('paths join without a gap', () => {
  const M = { x: 188, z: -40, heading: 180 * D },
    o = { radius: 9, ramp: 7 },
    p = join(trace(candidates(A, B, o)[0]), trace(candidates(B, M, o)[0]))
  for (let i = 1; i < p.n; i++) assert.ok(Math.hypot(p.x[i] - p.x[i - 1], p.z[i] - p.z[i - 1]) < 0.06 && Math.abs(p.heading[i] - p.heading[i - 1]) < 0.02)
})
