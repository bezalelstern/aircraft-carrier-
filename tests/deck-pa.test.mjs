import test from 'node:test'
import assert from 'node:assert/strict'
import { deckPA } from '../apps/experience/deck-pa.js'

test('PA respects range, pause, spacing and shuffled cycles', () => {
  const calls = []
  const node = () => ({
    gain: {setTargetAtTime(){}}, pan: {setTargetAtTime(){}}, Q: {}, frequency: {setTargetAtTime(){}},
    connect(dst){return dst}, disconnect(){},
    start(time, offset, duration){calls.push({time, offset, duration, src:this})},
    stop(){this.stopped=true},
  })
  const ctx = {currentTime:0, createGain:node, createBiquadFilter:node, createStereoPanner:node, createBufferSource:node}
  const pa = deckPA(ctx, node(), {}, () => .5)
  function run(seconds, d, mute=false) {
    for(let i=0;i<seconds*4;i++){
      ctx.currentTime+=.25
      pa.update(d, .3, mute)
      const last=calls.at(-1)
      if(last && ctx.currentTime-last.time===5)last.src.onended()
    }
  }
  run(50,300)
  run(50,10,true)
  run(8,60)
  assert.equal(calls.length,0)
  run(2,60)
  assert.equal(calls.length,1)
  pa.quiet()
  assert.ok(calls[0].src.stopped)
  run(400,60)
  assert.equal(new Set(calls.slice(0,5).map(c=>c.offset)).size,5)
  assert.ok(calls.length>=6)
  for(let i=1;i<calls.length;i++){
    assert.notEqual(calls[i].offset,calls[i-1].offset)
    assert.ok(calls[i].time-calls[i-1].time>=53)
  }
})

function fixture() {
  const log = [], bank = {}, events = {}
  const param = { setTargetAtTime() {} }
  const node = () => ({
    gain: param, pan: param, frequency: param, Q: {}, connect(dst) { return dst }, disconnect() {},
    start(time, offset, duration) {
      const key = this.buffer === events ? offset : 'general'
      this.row = { key, time, end: time + duration, src: this }
      log.push(this.row)
    },
    stop(t) { this.row.end = Math.min(this.row.end, t) },
  })
  const ctx = { currentTime: 0, createGain: node, createBiquadFilter: node, createStereoPanner: node, createBufferSource: node }
  const pa = deckPA(ctx, node(), bank, () => .5, events)
  const live = { t: 0, ids: () => ['222'], at: () => live.p, soon: () => null, rides: () => [] }
  function tick(state, { y = 0, jump = false, muted = false, rate = 1, distance = 50, dt = .25 } = {}) {
    ctx.currentTime += dt / rate
    live.t += dt
    live.p = { state, y }
    for (const row of log) if (row.end <= ctx.currentTime && row.src.onended) {
      row.src.onended()
      row.src.onended = null
    }
    pa.update(distance, .2, muted, { live, dt, rate, jump })
  }
  return { pa, live, tick, log }
}

test('only confirmed transitions play, including actual airborne clearance', () => {
  const { tick, log } = fixture()
  tick('parked')
  for (const state of ['starting', 'power', 'launch', 'final']) {
    for (let i = 0; i < 20; i++) tick(state, { y: state === 'launch' && i >= 3 ? 4 : 0 })
  }
  assert.deepEqual(log.map(r => r.key), [0, 2.4, 5.4, 7.6])
  assert.ok(log[2].time >= 11.25)
  for (let i = 1; i < log.length; i++) assert.ok(log[i].time >= log[i - 1].end)
})

test('lift warning wins, including return ride, with no stale queue', () => {
  const { tick, live, log } = fixture()
  live.rides = () => [{ t0: 1, t1: 341 }]
  for (let i = 0; i < 40; i++) tick(i < 3 ? 'ready' : 'power')
  assert.deepEqual(log.map(r => r.key), [10.7])
  live.t = 320
  for (let i = 0; i < 220; i++) tick('parked')
  assert.equal(log.length, 1) // only ten real seconds elapsed before the second warning
  live.t = 320
  for (let i = 0; i < 5; i++) tick('parked')
  assert.equal(log.at(-1).key, 10.7)
  assert.equal(log.filter(r => r.key === 10.7).length, 2)
})

test('a matching event fades the general line before starting another source', () => {
  const { tick, log } = fixture()
  for (let i = 0; i < 38; i++) tick('parked')
  tick('starting')
  assert.deepEqual(log.map(r => r.key), ['general', 0])
  assert.ok(log[1].time >= log[0].end)
})

test('ignore paused, skipped, too fast and inaudible transitions', () => {
  for (const options of [{muted:true}, {jump:true}, {rate:8}, {rate:16}, {distance:260}]) {
    const { tick, log, live } = fixture()
    tick('parked')
    tick('starting', options)
    tick('starting')
    live.t += 100
    tick('final')
    tick('final')
    assert.equal(log.length, 0)
  }
})

test('repeat delay follows audio time and quiet cancels the active call', () => {
  const { tick, log, pa } = fixture()
  tick('parked')
  tick('starting')
  pa.quiet()
  assert.ok(log[0].end <= .57)
  for (let i = 0; i < 59; i++) tick('ready', { rate: 4, dt: 1 })
  tick('starting')
  assert.equal(log.length, 1)
  for (let i = 0; i < 185; i++) tick('ready', { rate: 4, dt: 1 })
  tick('starting')
  assert.equal(log.filter(r => r.key === 0).length, 2)
})
