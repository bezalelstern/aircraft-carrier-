// node --test tests/motion.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { Group } from '../Ocean/node_modules/three/build/three.module.js'
import { follow, modes } from '../Ocean/motion.js'
import { sink } from '../Ocean/draft.js'

test('the ship moves in six bounded ways, freezes, and depends only on the time', () => {
  const ship = new Group(),
    field = (x, z, t) => 0.023 * Math.sin(x * 0.02 - z * 0.025 - t),
    pose = () => [...ship.position, ...ship.rotation.toArray().slice(0, 3)],
    seek = (t, s) => follow(ship, field, 11 * t, 0, t, s, 11),
    peaks = []
  for (const storm of [0, 0.24, 1]) {
    seek(10, storm)
    const values = Object.values(ship.userData.motion)
    assert.equal(values.length, 6)
    const peak = values.map(() => 0)
    for (let i = 1; i <= 600; i++) {
      const t = 10 + i / 20
      follow(ship, field, 11 * t, 0.05, t, storm)
      values.forEach(([d], j) => (peak[j] = Math.max(peak[j], Math.abs(d))))
    }
    Object.values(modes).forEach(([, , , limit], i) => assert.ok(peak[i] > 0 && peak[i] <= limit))
    assert.ok(Math.abs(ship.position.y + sink - ship.userData.motion.heave[0]) < 1e-12)
    peaks.push(peak)
    const frozen = pose()
    follow(ship, field, 440, 0, 40, storm)
    assert.deepEqual(pose(), frozen)
    seek(22, storm)
    const a = pose()
    seek(4, storm)
    seek(22, storm)
    assert.deepEqual(pose(), a)
  }
  peaks[2].forEach((p, i) => assert.ok(p > peaks[0][i]))
  console.log('Peaks in metres and radians', peaks.map((p) => p.map((x) => x.toFixed(4)).join(' ')))
})
