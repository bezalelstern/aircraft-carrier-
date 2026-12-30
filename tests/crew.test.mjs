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

test('C01 launch contact, helmet clearance and recovery on both sides', async () => {
  const { GLTFLoader } = await import('../Ocean/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
  const glb = readFileSync(at('Crew-C01-web.glb'))
  const { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '')
  let mesh
  scene.traverse(o => { if (o.isMesh && o.name.startsWith('Crew_Near')) mesh = o })
  const { position, skinIndex: joint, skinWeight: share, uv1: gear } = mesh.geometry.attributes
  const actor = createRig(info, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), 1)
  actor.bindSoles({ attributes: { position, joint, share, gear } })

  // Measure the finished skin independently of the support solver's cache.
  const feet = [[], []], trousers = [[], []], gloves = []
  for (let v = 0; v < position.count; v++) {
    const b = joint.getX(v)
    // Sample the trousers around each knee in the bind pose.
    if (position.getY(v) > .29 && position.getY(v) < .62) trousers[Number(position.getX(v) < 0)].push(v)
    if (position.getY(v) < .169 && gear.getX(v) <= .5) feet[Number(position.getX(v) < 0)].push(v)
    if ((b >= actor.id.hand_l && b <= actor.id.thumb_03_l) || (b >= actor.id.hand_r && b <= actor.id.thumb_03_r)) gloves.push(v)
  }
  function lowest(vertices) {
    let y = Infinity
    for (const v of vertices) {
      let h = 0
      for (let j = 0; j < 4; j++) {
        const i = joint.getComponent(v, j) * 12 + 4, m = actor.out
        h += share.getComponent(v, j) * (position.getX(v) * m[i] + position.getY(v) * m[i + 1] + position.getZ(v) * m[i + 2] + m[i + 3])
      }
      y = Math.min(y, h)
    }
    return y
  }
  const point = name => actor.joint(actor.id[name])
  for (const clip of ['launch', 'launchR']) {
    const [lead, rear] = clip === 'launch' ? ['l', 'r'] : ['r', 'l']
    let contact = Infinity, last, lastKnee, frontMark, rearMark
    const lastHips = []
    for (let frame = 0; frame <= 460; frame++) {
      const time = frame / 60
      actor.solve(0, { clip, time })
      const [a, b] = feet.map(lowest)
      assert.ok(Math.abs(Math.min(a, b)) < .0002, clip + ' lost support at ' + time)
      if (time >= 3 && time <= 5.4) assert.ok(Math.max(a, b) < .0002, clip + ' rear toe lifted')
      // At an evenly weighted sleeve seam the two rotation blocks retain
      // cos(angle / 2) of the width perpendicular to their relative axis.
      if (time >= 2.36 && time <= 4.02) {
        const arm = actor.id['upperarm_' + rear] * 12
        const forearm = actor.id['lowerarm_' + rear] * 12
        let trace = 0
        for (let j = 0; j < 12; j++) {
          if (j % 4 !== 3) trace += actor.out[arm + j] * actor.out[forearm + j]
        }
        assert.ok((1 + trace) / 4 > .70 ** 2, clip + ' pinched sleeve at ' + time)
      }
      const knee = point('calf_' + rear)
      if (lastKnee && time >= 1.85 && time <= 6.8) {
        assert.ok(far(knee, lastKnee) < .035, clip + ' rear knee jump at ' + time)
      }
      lastKnee = knee
      // The rear boot has to turn with the knee above it, or the shin looks twisted.
      // The boot's sideways axis stays level, so its heading holds with the heel up.
      if (time >= 5.4 && time <= 6.5) {
        const hip = point('thigh_' + rear), foot = point('foot_' + rear), i = actor.id['foot_' + rear] * 12
        const d = foot.map((v, j) => v - hip[j]), along = d.reduce((u, v, j) => u + v * (knee[j] - hip[j]), 0) / d.reduce((u, v) => u + v * v, 0)
        const out = knee.map((v, j) => v - hip[j] - along * d[j])
        const twist = Math.atan2(out[0], out[2]) - Math.atan2(-actor.out[i + 8], actor.out[i])
        assert.ok(Math.abs(Math.atan2(Math.sin(twist), Math.cos(twist))) < .75, clip + ' rear shin twisted at ' + time + ': ' + twist)
      }
      const hips = point('pelvis')
      if (lastHips.length > 1 && time >= 6) {
        const [u, v] = lastHips.slice(-2)
        assert.ok(Math.hypot(...hips.map((x, j) => x - 2 * v[j] + u[j])) < .002, clip + ' hips jump at ' + time)
      }
      lastHips.push(hips)
      if (time >= 2.46 && time <= 6.05) {
        const front = point('foot_' + lead)
        frontMark ??= front
        assert.ok(Math.hypot(frontMark[0] - front[0], frontMark[2] - front[2]) < .001, clip + ' lead boot slid at ' + time)
      }
      if (time >= 3 && time <= 5.4) {
        const back = point('foot_' + rear)
        rearMark ??= back
        assert.ok(Math.hypot(rearMark[0] - back[0], rearMark[2] - back[2]) < .001, clip + ' rear boot slid at ' + time)
        const clearance = lowest(trousers[rear === 'r' ? 1 : 0])
        assert.ok(clearance >= 0 && clearance < .008, clip + ' rear knee clearance at ' + time)
      }
      const h = lowest(gloves)
      assert.ok(h >= 0, clip + ' glove below deck')
      if (time >= 3 && time <= 3.35) contact = Math.min(h, contact)
      const tip = point(clip === 'launch' ? 'middle_03_r' : 'middle_03_l')
      if (last) assert.ok(far(tip, last) < .12, clip + ' discontinuity at ' + time)
      last = tip
    }
    assert.ok(contact < .002, clip + ' missed the deck')
    let previous
    for (let i = 0; i <= 82; i++) {
      const t = i / 60, u = i / 82
      actor.solve(0, { clip, time: 6.3 + t, clipB: 'wait', timeB: t, mix: u * u * (3 - 2 * u) })
      const knees = [point('calf_l'), point('calf_r')]
      if (previous) knees.forEach((p, k) => assert.ok(far(p, previous[k]) < .04, clip + ' knee jump at ' + t))
      previous = knees
    }
  }
  for (let i = 0; i < 300; i++) {
    actor.solve(0, { clip: 'stop', time: i / 60 })
    for (const side of ['l', 'r']) {
      assert.ok(far(point('head'), point('lowerarm_' + side)) > .20, 'elbow inside helmet envelope')
      assert.ok(far(point('head'), point('hand_' + side)) > .21, 'wrist inside helmet envelope')
    }
  }
})
