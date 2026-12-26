import test from 'node:test'
import assert from 'node:assert/strict'
import { mechanismMixer, profiles } from '../apps/experience/actuators.js'

function setup() {
  const voices = []
  const param = {setTargetAtTime(){}, cancelScheduledValues(){}}
  const node = () => ({
    gain: {...param}, Q: {}, frequency: {...param}, pan: {...param}, playbackRate: {},
    connect(to) {return to}, disconnect(){},
    start(time) {this.time = time; voices.push(this)}, stop() {this.stopped = true},
  })
  const ctx = {
    currentTime: 1, createGain: node, createStereoPanner: node, createBiquadFilter: node,
    createBufferSource: node, createBuffer: () => ({copyToChannel(){}}),
  }
  const mixer = mechanismMixer(ctx, node(), {sampleRate: 24000, getChannelData: () => new Float32Array(192000)})
  const frame = (pose, distance = 4) => mixer.frame([{id:1, type:'F18F', pose, distance, pan:0}], .05)
  return {voices, frame, mixer}
}
for (const k of Object.keys(profiles)) test(k + ' follows motion and stops at the limit', () => {
  const {voices,frame} = setup()
  frame({[k]:.86})
  frame({[k]:.86})
  assert.equal(voices.length, 0)
  frame({[k]:.93})
  assert.ok(voices.some(v => v.loop))
  frame({[k]:1})
  assert.ok(voices.every(v => !v.loop || v.stopped))
  const count = voices.length
  frame({[k]:1})
  assert.equal(voices.length, count)
})
test('no false latch mid travel, during a jump or on removal', () => {
  const {voices,frame,mixer} = setup()
  frame({gear:.4})
  frame({gear:.45})
  frame({gear:.45})
  assert.ok(voices.every(v => v.loop && v.stopped))
  mixer.reset()
  const n = voices.length
  frame({gear:1})
  frame({gear:0})
  frame({gear:.02},150)
  assert.equal(voices.length,n)
})
test('reversing and pausing stop every loop', () => {
  const {voices,frame,mixer} = setup()
  frame({gear:.3,canopy:.5})
  frame({gear:.35,canopy:.54})
  const a = voices.slice()
  frame({gear:.31,canopy:.51})
  assert.ok(a.every(v => v.stopped))
  mixer.frame([],0)
  assert.ok(voices.every(v => v.stopped))
})
