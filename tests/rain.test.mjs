import test from 'node:test'
import assert from 'node:assert/strict'
import { rainSound } from '../apps/experience/sound/rain.js'

test('rain follows drawn amount and switches to the canopy', () => {
  let level, mix
  const frame = rainSound({ voice: () => ({ set(g,w,m) { level=g; mix=m } }) })
  const s = { cam:{z:0}, rate:1, storm:.28 }
  for (const storm of [0,.27,.28]) {
    frame({...s, storm},0)
    assert.equal(level,0)
  }
  frame({...s,storm:.64},0)
  assert.ok(Math.abs(level-.5 * 10 ** (-1.5 / 20))<1e-6)
  assert.ok(mix.deck[0] && mix.sea[0] && mix.near[0] && !mix.glass[0])
  frame({...s,storm:1,inside:true},0)
  assert.equal(level,1)
  assert.ok(mix.glass[0] && !mix.deck[0] && !mix.sea[0] && !mix.near[0])
  for (const opt of [{paused:true},{rate:8},{rate:16}]) {
    frame({...s,storm:1,...opt},0)
    assert.equal(level,0)
  }
})
