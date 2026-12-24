import test from 'node:test'
import assert from 'node:assert/strict'
import { Group, Quaternion, Vector3 } from '../Ocean/node_modules/three/build/three.module.js'
import { airborne, worldBlend } from '../apps/experience/frames.mjs'
import { landing, launch } from '../Simulation/Web/sim.js'

test('arrival, catch, launch and missed catch blend continuously', () => {
  const caught = landing({}).sum, missed = landing({aim:22}).sum, start = launch({}).sum
  for (const s of [caught, missed]) {
    assert.equal(airborne(0, s), 1)
    assert.equal(airborne(s.td, s), 0)
  }
  assert.equal(airborne(24, caught), 0)
  for (const s of [start, missed]) {
    assert.equal(airborne(s.off, s), 0)
    assert.equal(airborne(s.off + 3.1, s), 1)
    for (let t = 0; t < 25; t += 1/60)
      assert.ok(Math.abs(airborne(t, s) - airborne(t + 1/60, s)) < .009)
  }
})

test('deck pose inherits the ship, free pose retains the model offset only', () => {
  const ship = new Group(), model = new Group(), jet = new Group()
  ship.add(model); model.add(jet)
  ship.position.set(.3,2,-.6); ship.rotation.set(.05,.002,-.023)
  model.position.x = -168
  jet.position.set(72, 23, -3); jet.rotation.set(0,.16,.1)
  const q = jet.quaternion.clone(), p = jet.position.clone()
  worldBlend(model, jet, 0)
  assert.ok(jet.getWorldPosition(new Vector3()).distanceTo(model.localToWorld(p.clone())) < 1e-8)
  worldBlend(model, jet, 1)
  assert.ok(jet.getWorldPosition(new Vector3()).distanceTo(p.add(model.position)) < 1e-8)
  assert.ok(jet.getWorldQuaternion(new Quaternion()).angleTo(q) < 1e-6)
})

import { follow, modes } from '../Ocean/motion.js'

test('six bounded axes, calm to storm, freeze and random access', () => {
  const ship = new Group(), field = (x,z,t) => .023*Math.sin(x*.02-z*.025-t)
  const snapshot = () => [...ship.position, ...ship.rotation.toArray().slice(0,3)]
  const seek = (t,s) => follow(ship,field,11*t,0,t,s,11)
  const peaks = []
  for(const storm of [0,.24,1]){
    seek(10,storm)
    const values = Object.values(ship.userData.motion)
    assert.equal(values.length,6)
    const peak = values.map(()=>0)
    for(let i=1;i<=600;i++){
      const t=10+i/20
      follow(ship,field,11*t,.05,t,storm)
      values.forEach(([d],j)=>peak[j]=Math.max(peak[j],Math.abs(d)))
    }
    Object.values(modes).forEach(([, , ,limit],i) => assert.ok(peak[i] > 0 && peak[i] <= limit))
    peaks.push(peak)
    const frozen=snapshot()
    follow(ship,field,440,0,40,storm)
    assert.deepEqual(snapshot(),frozen)
    seek(22,storm);const a=snapshot()
    seek(4,storm);seek(22,storm)
    assert.deepEqual(snapshot(),a)
  }
  for (const i of [0,1,2,3,4,5]) assert.ok(peaks[2][i]>peaks[0][i])
  console.log('Peaks in metres and radians',peaks.map(a=>a.map(x=>x.toFixed(5))))
})
