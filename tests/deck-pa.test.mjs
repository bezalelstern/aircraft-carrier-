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
