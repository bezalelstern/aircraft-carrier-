import test from 'node:test'
import assert from 'node:assert/strict'
import { both, START, starting, STOP, stopping, turning } from '../apps/experience/sound/startup.js'
import { collectPropulsion, createPropulsion, propulsionState } from '../apps/experience/sound/propulsion.js'
import { officerSound } from '../apps/experience/sound/landing-officer.js'
import { machineSound } from '../apps/experience/sound/machines.js'

test('engines start one after the other and stop one after the other, without a step', () => {
  for (const [f, seconds, way] of [[starting, START.seconds, 1], [stopping, STOP.seconds, -1]]) {
    let before = f(0)
    for (let s = 0.1; s <= seconds; s += 0.1) {
      const now = f(s)
      for (const i of [0, 1]) {
        assert.ok(way * (now.engines[i] - before.engines[i]) > -1e-9, `${f.name} ${s}`)
        assert.ok(Math.abs(now.engines[i] - before.engines[i]) < 0.03, `${f.name} jumps at ${s}`)
      }
      before = now
    }
  }
  assert.deepEqual(starting(0).engines, [0, 0])
  assert.deepEqual(starting(START.seconds).engines, [1, 1])
  assert.equal(starting(START.seconds).apu, 0)
  assert.ok(starting(START.second - 1).engines[0] > 0.99 && starting(START.second - 1).engines[1] === 0)
  assert.ok(starting(8).apu > 0.9 && starting(8).engines[0] === 0, 'the small turbine runs first')
  assert.deepEqual(stopping(0).engines, [1, 1])
  assert.ok(Math.max(...stopping(STOP.seconds).engines) < 1e-9)
  assert.deepEqual([both(0), both(1)], [[0, 0], [1, 1]])
  assert.equal(turning(starting(START.seconds)).share, 1)
})

test('a start ends as the running engine goes on, and a stop begins as it was', () => {
  const run = propulsionState('jet', 'ready')
  for (const p of [propulsionState('jet', 'starting', { since: 90, left: 0 }), propulsionState('jet', 'stopping', { since: 0, left: 60 })]) {
    assert.ok(Math.abs(p.spool - run.spool) < 1e-6 && Math.abs(p.share - 1) < 1e-6)
    assert.equal(p.apu, 0)
  }
  // A guest sounds as fast as its blades turn.
  const guest = (state, rate) => collectPropulsion({ rows: [], live: {}, guests: [{ id: 'g', type: 'E2D', hot: true, rate, craft: { root: { visible: true } }, p: { x: 0, y: 0, z: 0, heading: 0, state } }] })
  assert.equal(guest('starting', 0.4)[0].spool, 0.4)
  assert.equal(guest('stopping', 1)[0].spool, 1)
  assert.equal(guest('taxi', 1)[0].spool, 1)
  assert.equal(guest('starting', 0).length, 0)
})

test('the small turbine is heard before an engine turns, and only then', () => {
  const made = []
  const mixer = createPropulsion((layers) => {
    const v = { layers, set(loud, w, set) { Object.assign(v, { loud, set_: set, w }) } }
    made.push(v)
    return v
  })
  const frame = (since, paused = false) => {
    const live = { at: () => ({ state: 'starting' }), part: () => ({ since, left: 90 - since }) }
    const jets = collectPropulsion({ rows: [{ spot: '220', active: true, at: { x: 5, y: 20, z: 0 }, heading: 0 }], live })
    const s = { jets, cam: { x: 0, y: 21, z: 0 }, paused }
    mixer.frame(s, (_, p) => ({ dist: Math.hypot(p.x, p.z), pan: 0, muffle: 1 }), () => 1, { dist: 0 }, 0)
    return mixer.starters.find((v) => v.loud > 0)
  }
  assert.ok(frame(8).set_.apu[0] > 0.3 && frame(8).set_.whine[0] === 0)
  assert.ok(frame(START.second + 10).set_.whine[0] > 0.2)
  assert.ok(frame(START.second + START.crank + 0.4).set_.rumble[0] > frame(START.second + 3).set_.rumble[0])
  assert.equal(frame(30, true), undefined)
})

test('the landing officer speaks once, and not after a jump', () => {
  const said = [], felt = []
  const world = { hit: ([[n]], w, g, at) => said.push([n, at]), feel: ([[n]], g, at) => felt.push([n, at]) }
  const officer = officerSound(world, (_, p) => p, Object.fromEntries(['bolter', 'waveoff'].flatMap((n) => [0, 1, 2].map((k) => [n + k, {}]))))
  const go = (what, from, to, extra) => { for (let t = from; t < to; t += 1 / 30) officer.frame({ rate: 1, call: { what, since: t, at: {} }, ...extra }, t) }
  go('waveoff', 0, 5)
  assert.deepEqual(said.map(([n]) => n.slice(0, -1)), ['waveoff'])
  officer.frame({ rate: 1, call: null }, 0)
  go('bolter', 3, 6) // in the middle
  assert.equal(said.length, 1)
  officer.frame({ rate: 1, call: null }, 0)
  go('bolter', 0, 2, { inside: true })
  assert.deepEqual([said.length, felt.map(([n]) => n.slice(0, -1))], [1, ['bolter']])
  officer.frame({ rate: 1, call: null }, 0)
  go('bolter', 0, 2, { paused: true })
  assert.equal(said.length + felt.length, 2)
  // Without the recording nothing is played.
  officerSound(world, (_, p) => p, {}).frame({ rate: 1, call: { what: 'bolter', since: 0.2, at: {} } }, 0)
  assert.equal(said.length + felt.length, 2)
})

test('the wire is heard while it winds back, not while an aircraft pulls it or the scene jumps', () => {
  const gains = [], hits = []
  const machine = machineSound({ voice: () => ({ set: (g) => gains.push(g) }), hit: ([[n]]) => hits.push(n) }, (_, p) => p)
  const go = (value) => machine.frame({ dt: 0.1, rate: 1, live: null, machines: [{ id: 'wire_2', value, max: 100, x: 0, y: 20, z: 0 }] }, 0)
  go(0)
  for (let v = 0; v <= 90; v += 5) go(v)
  assert.ok(gains.every((g) => g === 0), 'pulled out')
  gains.length = 0
  for (let v = 90; v >= 0; v -= 0.5) go(v)
  assert.ok(gains.slice(2).every((g) => g > 0))
  assert.deepEqual(hits, ['clang'])
  gains.length = 0
  go(0)
  go(90)
  go(0)
  assert.ok(gains.every((g) => g === 0) && hits.length === 1, 'jump')
})
