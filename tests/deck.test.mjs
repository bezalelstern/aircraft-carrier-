// The deck without a picture: node --test tests/deck.test.mjs (after npm ci --prefix Ocean)
import test from 'node:test'
import assert from 'node:assert/strict'
import { deck } from '../tools/deck-bundle.mjs'

const { createDeck, run, map, SPOT, outline, overlap } = await deck()
const ROUND = ['hooking', 'towed', 'unhooking', 'starting', 'taxi_out', 'spreading', 'launching', 'circuit', 'landing', 'taxi_in', 'stopping', 'waiting', 'hooking', 'pushed', 'unhooking', 'parked']

test('one round of the story, faster than real time', () => {
  const began = performance.now(),
    d = createDeck(map),
    r = run(d),
    took = (performance.now() - began) / 1000
  assert.equal(r.fault, '')
  assert.deepEqual(r.log.map(([, s]) => s), ROUND)
  assert.equal(new Set(r.asked).size, 7)
  assert.ok(r.seconds / took > 20, `only ${(r.seconds / took).toFixed(0)} times real time`)
  const { x, z } = d.at,
    home = map.aircraft.find((a) => a.spot === SPOT)
  assert.ok(Math.hypot(x - home.x, z - home.z) < 1e-6, 'back on its spot')
})
test('ten rounds without a fault, every one the same', () => {
  const r = run(createDeck(map), { until: (s) => s.cycle === 11, every: 60 })
  assert.equal(r.fault, '')
  assert.equal(r.landed, 10)
})
test('the size of a step does not change what happens', () => {
  const r = run(createDeck(map), { dt: 0.93 })
  assert.equal(r.fault, '')
  assert.deepEqual(r.log.map(([, s]) => s), ROUND)
})
test('a raised barricade sends the aircraft around, a raised deflector stops the taxi', () => {
  const d = createDeck(map)
  assert.equal(d.story.start(), '')
  const until = (ok) => { for (let n = 0; n < 20000; n++) { d.story.step(0.05); const s = d.story.state(); if (s.fault || ok(s)) return s } assert.fail('it does not get there') }
  until((s) => s.state === 'circuit')
  d.machinery.parts.barricade.value = 80
  assert.match(until((s) => s.state === 'go_around').note, /barricade/)
  d.machinery.parts.barricade.value = 0
  assert.equal(until((s) => s.landed === 1).fault, '')
  const e = createDeck(map)
  e.story.start()
  for (let n = 0; e.story.state().state !== 'taxi_out' && n < 20000; n++) e.story.step(0.05)
  e.machinery.parts.deflector_2.value = 50
  for (let n = 0; n < 4000 && !e.story.state().fault; n++) e.story.step(0.05)
  assert.match(e.story.state().fault, /deflector 2/)
})
test('something in the way is reported before the start', () => {
  const start = map.aircraft.find((a) => a.spot === SPOT),
    r = run(createDeck(map, { aircraft: [...map.aircraft, { kind: 'F18F_folded', label: 'aircraft 999', spot: 'X', x: start.x, z: start.z - 14, heading: 0 }] }))
  assert.match(r.fault, /^No way for/)
})
