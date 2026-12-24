// The skeleton of the crew without a browser: joints keep their length in a blend, feet
// on the deck do not slide, and nothing jumps when somebody leaves, turns or arrives.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRig } from '../Crew/Web/rig.js'
import { planWalk } from '../Crew/Web/gait.js'

const at = (f) => new URL('../Crew/Web/' + f, import.meta.url),
  info = JSON.parse(readFileSync(at('Crew-Motion.json'))),
  bin = readFileSync(at('Crew-Motion.bin')),
  rig = createRig(info, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), 2),
  size = { wide: 1.02, tall: 0.98, pace: 1.05 },
  far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i])),
  arm = ['upperarm_l', 'lowerarm_l', 'hand_l'].map((b) => rig.id[b])

test('the motion file has one row for every frame', () => {
  assert.equal(bin.length, info.frames * (info.bones.length + 1) * 8)
})

test('an arm keeps its length while one signal turns into another', () => {
  rig.solve(0, { clip: 'wait', time: 0, mix: 0 })
  const L = far(rig.joint(arm[0]), rig.joint(arm[1])) + far(rig.joint(arm[1]), rig.joint(arm[2]))
  for (let k = 0; k <= 1; k += 0.05) {
    rig.solve(0, { clip: 'wait', time: 1, clipB: 'stop', timeB: 1, mix: k })
    assert.ok(Math.abs(far(rig.joint(arm[0]), rig.joint(arm[1])) + far(rig.joint(arm[1]), rig.joint(arm[2])) - L) < 1e-3)
  }
})

const JOINTS = ['foot_l', 'foot_r', 'pelvis', 'head', 'calf_l', 'calf_r', 'hand_l', 'hand_r']
function film(plan) {
  const p = { at: { x: 0, z: 0 }, heading: 0 },
    rows = []
  for (let t = -0.3; t < plan.T + 0.3; t += 1 / 60) {
    plan.pose(p, t, t + 3, t + 3)
    rig.solve(0, p)
    const w = Math.cos(p.heading), s = Math.sin(p.heading)
    rows.push(JOINTS.map((n) => { const h = rig.joint(rig.id[n]), x = h[0] * size.wide, z = h[2] * size.wide; return [p.at.x + w * x + s * z, h[1] * size.tall, p.at.z - s * x + w * z] }))
  }
  return rows
}
for (const [name, from, to, gait] of [
  ['walk straight on', { x: 0, z: 0, heading: 0 }, { x: 1, z: 11, heading: 0.1 }, 'walk'],
  ['walk back and turn round', { x: 3, z: 1, heading: 0 }, { x: -4, z: -8, heading: 0.4 }, 'walk'],
  ['turn on the spot', { x: 0, z: 0, heading: 0 }, { x: 0, z: 0, heading: -2.8 }, 'walk'],
  ['one step aside', { x: 0, z: 0, heading: 0 }, { x: 0.5, z: 0.3, heading: 0.3 }, 'walk'],
  ['jog', { x: 0, z: 0, heading: 1 }, { x: 6, z: 5, heading: 3 }, 'jog'],
])
  test(name, () => {
    const plan = planWalk(rig, { from, to, gait, size, before: { clip: 'wait', time: 3 }, after: { clip: 'hips', time: 3 } }),
      rows = film(plan)
    assert.ok(far([rows.at(-1)[2][0], rows.at(-1)[2][2]], [to.x, to.z]) < 0.12, 'did not arrive')
    for (let i = 1; i < rows.length - 1; i++) {
      const v = [0, 1].map((k) => far(rows[i][k], rows[i - 1][k]) * 60)
      if (gait === 'walk') assert.ok(Math.min(...v) < 0.95, `both feet move at frame ${i}: ${v}`)
      rows[i].forEach((p, k) => {
        const a = Math.hypot(...p.map((x, j) => rows[i + 1][k][j] - 2 * x + rows[i - 1][k][j])) * 3600
        assert.ok(a < (gait === 'jog' ? 220 : 110), `${JOINTS[k]} jumps at frame ${i}: ${a.toFixed(0)} m/s²`)
      })
    }
  })
