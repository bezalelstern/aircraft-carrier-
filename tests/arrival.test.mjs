import test from 'node:test'
import assert from 'node:assert/strict'
import { approach, flightSeconds } from '../apps/film/arrival.mjs'

test('the whole ship fits before the descent on phones and wide monitors', () => {
  for (const aspect of [390/844, .75, 1, 16/9, 21/9, 32/9]) {
    assert.equal(approach(0,aspect).stabilize,1)
    assert.equal(approach(2.36,aspect).stabilize,0)
    const {eye, target, fov} = approach(0,aspect)
    const halfHeight = (eye[1]-target[1])*Math.tan(fov*Math.PI/360)
    assert.ok(halfHeight > (aspect<1 ? 170 : 42))
    assert.ok(halfHeight*aspect > (aspect<1 ? 42 : 170))
    assert.ok(Math.hypot(eye[0],eye[2])<1)
  }
})

test('the orbit handoff is level, eased and above the flight deck', () => {
  for (const aspect of [.46, 1.78]) {
    let previous = approach(0,aspect)
    for (let i=1;i<=560;i++) {
      const p = approach(i/100,aspect)
      assert.ok(p.eye[1] <= previous.eye[1]+1e-8 && p.eye[1] >= 26.5)
      assert.ok(p.eye[0]>=0 && p.eye[0]<=98)
      assert.ok(p.eye.every((n,j)=>Math.abs(n-previous.eye[j])<3))
      previous = p
    }
    assert.deepEqual(previous,approach(flightSeconds+1,aspect))
    assert.deepEqual(previous.eye,[97,26.5,-5])
    assert.ok(approach(flightSeconds-.01,aspect).eye[0]>96.999)
  }
})
