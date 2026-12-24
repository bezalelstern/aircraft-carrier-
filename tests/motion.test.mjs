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

