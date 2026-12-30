// Contact of the crew with the deck and the nose wheel, without a browser: the toe holds until
// it leaves, the palm stays where it was put, and an action carries on through a cut.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRig } from '../Crew/Web/rig.js'
import { planWalk } from '../Crew/Web/gait.js'
import { wheelGrip } from '../Crew/Web/team.js'
import { cued } from '../apps/experience/posts.js'

const at = (f) => new URL('../' + f, import.meta.url), json = (f) => JSON.parse(readFileSync(at(f)))
const bin = readFileSync(at('Crew/Web/Crew-Motion.bin')), glb = readFileSync(at('Crew/Web/Crew-C01-web.glb'))
const rig = createRig(json('Crew/Web/Crew-Motion.json'), bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), 1)
const { GLTFLoader } = await import('../Ocean/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
const { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '')
let mesh
scene.traverse((o) => { if (o.isMesh && o.name.startsWith('Crew_Near')) mesh = o })
const { position, skinIndex: joint, skinWeight: share, uv1: gear } = mesh.geometry.attributes
rig.bindSoles({ attributes: { position, joint, share, gear } })
const skin = (v) => {
  const p = [0, 0, 0], r = [position.getX(v), position.getY(v), position.getZ(v)]
  for (let i = 0; i < 4; i++) {
    const s = share.getComponent(v, i), o = joint.getComponent(v, i) * 12
    if (s) for (let k = 0; k < 3; k++) p[k] += s * (rig.out[o + k * 4] * r[0] + rig.out[o + k * 4 + 1] * r[1] + rig.out[o + k * 4 + 2] * r[2] + rig.out[o + k * 4 + 3])
  }
  return p
}

test('a walking boot holds its patch of deck until the toe leaves', () => {
  const size = { wide: 1.02, tall: .98, pace: 1 }, stand = { clip: 'shift', time: 3 }, h = 1 / 96, person = { at: { x: 0, z: 0 }, heading: 0 }
  const plan = planWalk(rig, { from: { x: 0, z: 0, heading: 0 }, to: { x: 0, z: 9.8, heading: 0 }, size, before: stand, after: stand })
  const soles = [[], []]
  for (let v = 0; v < position.count; v++) if (position.getY(v) < .02 && gear.getX(v) < .5) soles[Number(position.getX(v) < 0)].push(v)
  let steps = 0
  const run = [null, null]
  let last
  for (let t = 1.5; t < plan.T - 1.5; t += h) {
    plan.pose(person, t, t + 3, t + 3)
    rig.solve(0, person)
    const now = soles.map((l) => l.map((v) => { const p = skin(v); return [p[1] * size.tall, p[2] * size.wide + person.at.z] }))
    if (last) now.forEach((list, i) => {
      const low = Math.min(...list.map((p) => p[0])), before = Math.min(...last[i].map((p) => p[0]))
      const v = list.map((p, k) => [p, last[i][k]]).filter(([a, b]) => a[0] < low + .003 && b[0] < before + .006).map(([a, b]) => a[1] - b[1]).sort((a, b) => a - b)
      const move = v[v.length >> 1]
      if (low < .004 && Math.abs(move) < .01) { run[i] ??= { t, back: 0, sum: 0 }; run[i].sum += move; run[i].back = Math.min(run[i].back, run[i].sum) }
      else if (run[i]) { if (t - run[i].t > .4) { steps++; assert.ok(run[i].back > -.02, 'boot slid back ' + run[i].back + ' at ' + t) } run[i] = null }
    })
    last = now
  }
  assert.ok(steps >= 5, 'measured ' + steps + ' steps')
})

test('the palm rests on one spot of the nose wheel and comes and goes without a jump', () => {
  const body = { at: { x: 0, z: 0 }, heading: 0, wide: 1, tall: 1 }, radius = .28
  const near = { x: .10, y: radius, z: .62 }, wheelAt = { x: -.26, y: radius, z: .62 }
  const hand = rig.id.hand_l * 3
  let held, before, jump = 0
  for (let t = 1.2; t < 4.6; t += 1 / 60) {
    const grip = wheelGrip(body, near, wheelAt, radius, 0, 1, t)
    assert.ok(grip, 'the wheel is within reach')
    rig.solve(0, { clip: 'kneel', time: t, touch: grip.touch, free: grip.free })
    const p = [...rig.joint(hand / 3)]
    assert.ok(p.every(Number.isFinite))
    if (before) jump = Math.max(jump, Math.hypot(...p.map((x, i) => x - before[i])))
    if (t > 2.3 && t < 3.25) { held ??= p; const d = Math.hypot(...p.map((x, i) => x - held[i])); assert.ok(d < .012, 'the wrist wandered ' + d + ' at ' + t) }
    before = p
  }
  assert.ok(jump < .045, 'the hand jumped ' + jump)
  assert.equal(wheelGrip(body, { x: 0, y: radius, z: 2 }, { x: -.3, y: radius, z: 2 }, radius, 0), null)
})

test('the launch officer goes down and up without a jump of the knees', () => {
  for (const clip of ['launch', 'launchR']) {
    let a, b
    for (let t = 1.2; t < 7.6; t += 1 / 60) {
      rig.solve(0, { clip, time: t })
      const p = ['calf_l', 'calf_r', 'pelvis'].map((n) => [...rig.joint(rig.id[n])])
      if (a && b) p.forEach((q, k) => { const d = Math.hypot(...q.map((x, i) => x - 2 * b[k][i] + a[k][i])); assert.ok(d < [.0095, .0095, .002][k], clip + ' jerk ' + d + ' of ' + k + ' at ' + t) })
      a = b; b = p
    }
  }
})

test('an action carries on through the cut', () => {
  const first = json('apps/film/FirstLight.json').shots, more = json('apps/film/Recovery.json').shots
  const shot = (list, id) => list.find((s) => s.id === id), end = (s) => s.start + s.frames / 24 * (s.rate ?? 1)
  const under = shot(first, 'fl_under'), gear = shot(first, 'fl_gear'), T = 'launch holdback', W = 'aircraft 3'
  assert.ok(Math.abs(cued(under.cue[T], end(under)) - cued(gear.cue[T], gear.start)) < .06)
  const runner = shot(more, 'runner'), steps = shot(more, 'steps')
  assert.ok(Math.abs(cued(runner.cue[W], end(runner)) - cued(steps.cue[W], steps.start)) < .06)
  for (const [s, name] of [[under, T], [gear, T], [runner, W], [steps, W]]) {
    let last = -Infinity
    for (let t = s.start; t <= end(s); t += 1 / 24) { const c = cued(s.cue[name], t); assert.ok(c > last && (last === -Infinity || c - last < .06)); last = c }
  }
})
