// node --test tests/lightrules.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { approach, identifies, recovers, shows } from '../apps/experience/lightrules.js'

test('dark on deck, lit from the salute to the wire', () => {
  const out = { t0: 13.4 }, home = { td: 13, stop: 16 }
  assert.deepEqual([3, 9, 9.5, 20].map((t) => shows('launch', out, t)), [false, false, true, true])
  assert.deepEqual([3, 14, 16.5, 18].map((t) => shows('landing', home, t)), [true, true, true, false])
  assert.equal(shows('trap', { wave: 9, stop: null }, 40), true)
  assert.equal(shows(null, undefined, 0), false)
})
test('the landing area is lit only for a landing in the wires', () => {
  const home = { td: 13, stop: 16 }
  assert.deepEqual([0, 20, 23].map((t) => recovers('trap', home, t)), [true, true, false])
  for (const m of ['launch', 'hawk', 'helo', 'touch', null]) assert.equal(recovers(m, {}, 5), false)
  assert.equal(recovers('circuit', undefined, 5), true)
})
test('the approach light shows the angle and flashes with the hook up', () => {
  assert.deepEqual([10, 8.1, 6].map((a) => approach(a, 8.1, 1, 0.5)), ['slow', 'onspeed', 'fast'])
  assert.deepEqual([0.1, 0.5, 1].map((t) => approach(5, 5, 0, t)), ['onspeed', null, 'onspeed'])
})
test('the white strobe belongs to the day', () => {
  assert.equal(identifies(true, 0, false, 3.05), true)
  for (const a of [[false, 0, false], [true, 1, false], [true, 0, true]]) assert.equal(identifies(...a, 3.05), false)
})
