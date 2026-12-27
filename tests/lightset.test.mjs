// node --test tests/lightset.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { lightset, MODELS } from '../Ocean/lightset.js'

const shelf = (start = {}) => ({ data: start, getItem(k) { return this.data[k] ?? null }, setItem(k, v) { this.data[k] = v } })

test('automatic lights follow the hour, on and off do not', () => {
  const l = lightset()
  l.mode('E2D', 'on')
  l.mode('ship', 'off')
  l.step(0, 1)
  assert.deepEqual([l.state.F18F.level, l.state.E2D.level, l.state.ship.level], [0, 1, 0])
  l.step(1, 1)
  assert.deepEqual([l.state.F18F.level, l.state.E2D.level, l.state.ship.level], [1, 1, 0])
})
test('one circuit of one model', () => {
  const l = lightset()
  l.circuit('MH60R', 'formation', false)
  l.step(1, 1)
  assert.deepEqual(l.aircraft('MH60R').groups, [1, 0, 1])
  assert.deepEqual(l.aircraft('MH60S').groups, [1, 1, 1])
  assert.equal(l.aircraft('F18F').every, false)
  l.mode('all', 'on')
  assert.equal(l.aircraft('F18F').every, true)
  l.mode('F18F', 'off')
  assert.equal(l.aircraft('F18F').taxi, false)
})
test('settings are kept, and a broken or old entry does no harm', () => {
  const box = shelf(),
    a = lightset()
  a.keep(box)
  a.mode('crew', 'off')
  a.circuit('ship', 'searchlight', true)
  const b = lightset()
  b.keep(box)
  assert.equal(b.state.crew.mode, 'off')
  assert.equal(b.state.ship.circuits.searchlight, true)
  for (const text of ['no json', 'null', '{"ship":{"mode":"red","circuits":{"edge":"x","gone":true}}}']) {
    const c = lightset()
    c.keep(shelf({ 'ford-lights-v1': text }))
    assert.equal(c.state.ship.mode, 'auto')
    assert.deepEqual(Object.keys(c.state.ship.circuits), MODELS.ship)
    assert.equal(c.state.ship.circuits.edge, true)
  }
  const refused = lightset()
  refused.keep({ getItem() { throw Error('no') }, setItem() { throw Error('no') } })
  refused.mode('ship', 'on')
  assert.equal(refused.state.ship.mode, 'on')
})
test('aircraft on deck are dark at night, and the landing area waits for a landing', () => {
  const l = lightset()
  l.dark = true
  l.recovery = false
  l.step(1, 1)
  assert.deepEqual([l.aircraft('F18F').parked, l.aircraft('E2D').parked, l.landing()], [0, 0, 0])
  assert.equal(l.aircraft('F18F').taxi, false)
  assert.equal(l.aircraft('MH60S').taxi, true)
  l.each = true
  assert.equal(l.aircraft('F18F').parked, 1)
  l.mode('all', 'on')
  l.step(1, 1)
  assert.deepEqual([l.aircraft('E2D').parked, l.aircraft('E2D').taxi, l.landing()], [1, true, 1])
})
