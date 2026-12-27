import assert from 'node:assert/strict'
import test from 'node:test'
import fs from 'node:fs'
import { elevation, setSun, sunWeight, goldenShot, exposureStops, light } from '../apps/film/golden.mjs'

const shots = JSON.parse(fs.readFileSync(new URL('../apps/film/Shots.json', import.meta.url))).shots

test('sun remains unit length and holds the sunset azimuth', () => {
  for (const angle of [1, 2, 3.5, 4, 6, 7, NaN]) {
    const v = { x: -.83, z: -.53, set(x, y, z) { Object.assign(this, { x, y, z }) } }
    const before = Math.atan2(v.z, v.x)
    setSun(v, angle)
    assert.ok(Math.abs(Math.hypot(v.x,v.y,v.z) - 1) < 1e-10)
    assert.ok(Math.abs(Math.atan2(v.z,v.x) - before) < 1e-10)
    assert.ok(Math.abs(Math.asin(v.y) * 180 / Math.PI - elevation(angle)) < 1e-9)
  }
  assert.equal(elevation(9), 6)
  assert.equal(elevation(-1), 2)
  assert.equal(elevation(NaN), 3.5)
})
test('all eight shots have deterministic trims and preserve the original controls', () => {
  assert.deepEqual(Object.keys(exposureStops).sort(), shots.map(s => s.id).sort())
  for (const shot of shots) {
    const copy = structuredClone(shot)
    const base = goldenShot(shot, .24)
    assert.deepEqual(shot, copy)
    assert.deepEqual(base, goldenShot(shot, .24))
    assert.ok(Math.abs(goldenShot(shot,.24,1).grade.exposure / base.grade.exposure - 2) < 1e-10)
    assert.ok(base.flare > 0 && base.grade.gold > 0)
    assert.equal(base.frames, shot.frames)
    assert.equal(base.start, shot.start)
  }
  assert.ok(goldenShot({id:'ship'}, .24).haze[0] < goldenShot({id:'signal'}, .24).haze[0])
})
test('storm cuts direct flare and restores normal shadow softness', () => {
  const lamp = {shadow:{radius:2.35},intensity:1}
  light({}, lamp, 0)
  assert.equal(lamp.shadow.radius,1)
  assert.equal(lamp.intensity,1)
  assert.equal(sunWeight(0),1)
  assert.equal(sunWeight(1),0)
  for (const s of shots) {
    const storm = goldenShot(s,1)
    assert.equal(storm.flare,0)
    assert.equal(storm.grade.gold,0)
    assert.equal(storm.sun,1)
  }
})
