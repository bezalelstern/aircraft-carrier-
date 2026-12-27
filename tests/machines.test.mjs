import test from 'node:test'
import assert from 'node:assert/strict'
import { machineSound } from '../apps/experience/sound/machines.js'

function fixture(id, max) {
  const sounds = [], gains = []
  const world = {
    voice: () => ({ set: (gain, w) => gains.push([gain, w.y]) }),
    hit: (parts, w, gain, t) => sounds.push([parts[0][0], t]),
  }
  const machine = machineSound(world, (_, p) => p)
  const tick = (t, value, options = {}) => machine.frame({
    dt: .1, rate: 1, live: null,
    machines: [{ id, value, max, y: 20 - value, owned: options.owned }],
    ...options,
  }, t)
  return { tick, sounds, gains }
}

test('lift follows height, gives three warnings per leg and locks only at each end', () => {
  const id = 'lift_starboard_forward', { tick, gains, sounds } = fixture(id, 10.52)
  const live = { rides: () => [{ lift: id, t0: 1, t1: 341 }] }
  for (let i = 0; i <= 3420; i++) {
    const t = live.t = i / 10
    tick(t, 10.52 * Math.max(0, Math.min(1, (t-6)/15, (341-t)/15)), { live })
  }
  assert.deepEqual(sounds.map(([n]) => n), ['horn','horn','horn','pipe','horn','horn','horn','pipe'])
  assert.ok(sounds[2][1] < 6 && sounds[6][1] < 326)
  assert.ok(gains[90][0] > 0 && gains[90][1] < 20)
  assert.equal(gains[220][0], 0)
})

test('manual lift starts from motion and a seek cancels its warning', () => {
  const { tick, sounds, gains } = fixture('lift_port_aft',10.52)
  tick(0,0)
  tick(.1,.02)
  tick(.2,.02)
  tick(.3,10.52,{jump:true})
  for (let i=4;i<35;i++) tick(i/10,10.52)
  assert.deepEqual(sounds,[['horn',.1]])
  assert.equal(gains[2][0],0)
})

test('a flight owns its panel only. Pause and seeks do not make impacts', () => {
  for (const owned of [false,true]) {
    const { tick, gains, sounds } = fixture('deflector_2',50)
    ;[0,10,25,50,50,37,0].forEach((x,i) => tick(i/10,x,{owned}))
    tick(.7,50,{paused:true})
    tick(.8,50)
    tick(.9,0,{jump:true})
    assert.deepEqual(sounds.map(([k]) => k), owned ? [] : ['pipe','stop','pipe','blow'])
    assert.equal(gains.some(([g]) => g > 0), !owned)
  }
})
