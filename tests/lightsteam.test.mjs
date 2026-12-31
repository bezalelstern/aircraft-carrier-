import test from 'node:test'
import assert from 'node:assert/strict'
import { launch } from '../Simulation/Web/sim.js'
import { hawkeye } from '../apps/experience/takeoff.js'
import { lightSteam } from '../apps/experience/lightsteam.js'

function rig(small = false, number = 1) {
  const tracks = Array.from({ length: number }, (_, i) => ({
    n: i + 1, x: 0, z: i * 20, dx: 1, dz: 0, long: 103.6,
    s: { value: 0, power: 91.4 }, jbd: { value: 0, max: 50 },
  }))
  let out
  const fx = lightSteam(tracks, small, (...p) => out.push(p))
  return { tracks, draw(dt, shot, wind = 12.9) {
    out = []
    fx.draw(dt, wind, 0, shot)
    assert.ok(out.length <= (small ? 900 : 2400))
    assert.ok(out.every(p => p.every(Number.isFinite)))
    return out
  } }
}
const mass = points => points.reduce((sum, p) => sum + p[4] * p[3] ** 2, 0)

for (const solve of [launch, hawkeye]) {
  test(solve.name + ': hookup, moving seal, release, drift and rewind', () => {
    const run = solve(), { draw } = rig()
    const frame = time => draw(0, { cat: 1, run, time })
    const taxi = frame(-3), ready = frame(9), stroke = frame(11), away = frame(run.sum.off + 0.2)
    assert.ok(mass(ready) > 5 * mass(taxi))
    assert.ok(mass(ready.filter(p => p[0] < 8)) > mass(ready) / 2)
    assert.ok(stroke.filter(p => p[4] > 0.12).every(p => p[0] <= run.shut[660]))
    assert.ok(away.some(p => p[0] > 85 && p[4] > 0.2))
    assert.ok(mass(frame(run.sum.off + 4)) < mass(away) / 3)
    assert.deepEqual(frame(9), ready)
    assert.deepEqual(frame(11), stroke)
    assert.deepEqual(draw(0.2, { cat: 1, run, time: 11 }), stroke)
  })
}
test('manual shots: simultaneous strokes fit the buffers and returns make no new wake', () => {
  for (const small of [true, false]) {
    const { tracks, draw } = rig(small, 4)
    let peak = 0
    for (let step = 0; step <= 60; step++) {
      for (const k of tracks) k.s.value = k.long * (step / 60) ** 2
      peak = Math.max(peak, mass(draw(0.05)))
    }
    for (let step = 1; step <= 60; step++) {
      for (const k of tracks) k.s.value = k.long * (1 - step / 60)
      draw(0.2)
    }
    assert.ok(peak > 20 * mass(draw(0)))
    for (const k of tracks) k.s.value = k.long
    assert.ok(mass(draw(0.01)) < peak / 20)
  }
})
