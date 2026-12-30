// Secondary motion of the crew without a browser: a wind that all share, an exhaust that a raised
// deflector keeps off, straps that stay sewn on and out of the clothes, people who get up one after
// the other, and the same picture after a jump.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRig } from '../Crew/Web/rig.js'
import { planWalk } from '../Crew/Web/gait.js'
import { react } from '../Crew/Web/reaction.js'
import { STRAPS, DROP, LENGTH, CHANNELS, breeze, wash, hem, createStraps, sewn } from '../Crew/Web/secondary.js'
import { bake, cloth, above, hangs, mesh, motion } from '../Crew/Source/straps.mjs'
import { LAUNCH } from '../apps/experience/posts.js'

const { info, bin } = motion(), body = await mesh(), rig = createRig(info, bin, 1), file = readFileSync(new URL('../Crew/Web/Crew-Straps.bin', import.meta.url)),
  baked = file.buffer.slice(file.byteOffset, file.byteOffset + file.length), sew = STRAPS.map((s) => sewn(body, s.at)), hang = createStraps(info, baked, sew)
rig.bindSoles({ attributes: body })
const far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))
const skin = ({ joints, weights }, p, w = 1) => [0, 4, 8].map((k) => joints.reduce((s, j, i) => { const o = j * 12 + k; return s + weights[i] * (rig.out[o] * p[0] + rig.out[o + 1] * p[1] + rig.out[o + 2] * p[2] + w * rig.out[o + 3]) }, 0))
const person = (clip, time, more) => ({ at: { x: 0, z: 0 }, heading: 0, tall: 1, wide: 1, pace: 1, phase: 3, clip, time, mix: 0, ...more })
const straps = (p, x = 0, z = 0) => { const o = new Float32Array(4); rig.solve(0, p); hang(rig, 0, p, x, z, o, 0); return [...o] }

test('the straps were baked for this motion and this mesh', () => {
  const clips = ['talk', 'launch'], some = bake(info, bin, body, clips), saved = new Int16Array(baked), row = CHANNELS * 2
  for (const c of clips.map((k) => info.clips[k])) for (let i = c.start * row; i < (c.start + c.frames) * row; i++) assert.ok(Math.abs(some[i] - saved[i]) < 20, 'run node Crew/Source/straps.mjs')
})

test('a strap keeps its sewn end and its length, however it is turned', () => {
  for (const s of STRAPS) for (const [a, o] of [[0, 0], [.9, .1], [-.9, .4], [.3, 1.2]]) {
    assert.ok(far(hangs(s, DROP[0], a, o), s.at) < .0035, 'the seam moved')
    const p = DROP.map((d) => hangs(s, d, a, o)), long = p.slice(1).reduce((n, q, i) => n + far(q, p[i]), 0)
    assert.ok(Math.abs(long - LENGTH) < LENGTH * .11, `${(long * 1000).toFixed(0)} mm long at ${a}, ${o}`)
  }
  // The seam sits on the loose edge of the vest, on both sides.
  for (const s of STRAPS) { let d = 9; for (let v = 0; v < body.position.count; v++) if (body.gear.getX(v) < .5) d = Math.min(d, far([body.position.getX(v), body.position.getY(v), body.position.getZ(v)], s.at)); assert.ok(d < .02, d) }
  assert.ok(hem(.93) > .8 && hem(1) === 0)
})

test('forward is forward and out is out, on both hips', () => {
  for (const s of STRAPS) {
    const still = hangs(s, DROP.at(-1), 0, 0), fore = hangs(s, DROP.at(-1), .5, 0), out = hangs(s, DROP.at(-1), 0, .5), step = (a) => a.map((x, i) => x - still[i])
    assert.ok(step(fore).reduce((t, x, i) => t + x * s.along[i], 0) > .05)
    assert.ok(step(out).reduce((t, x, i) => t + x * s.out[i], 0) > .05)
  }
})

test('no strap goes into the vest or the trousers, in any clip and any wind', () => {
  const sides = STRAPS.map((s) => cloth(info, body, s))
  let seen = 0
  for (const [clip, c] of Object.entries(info.clips)) for (let f = 0; f < c.frames; f += Math.ceil(c.frames / 6)) for (const [x, z] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1], [1.6, -1.6]]) {
    const turn = straps(person(clip, f / info.fps), x, z)
    STRAPS.forEach((s, k) => {
      const C = sides[k], X = C.list.map((q) => skin({ joints: q.j, weights: q.w }, q.p)), N = C.list.map((q) => skin({ joints: q.j, weights: q.w }, q.n, 0))
      for (const d of [DROP[5], DROP[10]]) {
        const gap = above(skin(sew[k], hangs(s, d, turn[2 * k], turn[2 * k + 1])), C, X, N)
        assert.ok(gap > -.004, `${clip} ${f}: ${(gap * 1000).toFixed(0)} mm, wind ${x}, ${z}`)
        seen++
      }
    })
  }
  assert.ok(seen > 2000, seen + ' places')
})

test('a strap does not jump, and a seek gives the same strap', () => {
  const at = (t) => straps(person('tension', t, { clipB: 'jog', timeB: t, mix: Math.max(0, Math.min(1, (t - 4) / .55)) }), ...Object.values(breeze(t, 200, -20, 3)))
  let was = at(0)
  for (let t = 1 / 60; t < 6; t += 1 / 60) { const now = at(t); now.forEach((x, i) => assert.ok(Math.abs(x - was[i]) < .16, `${(x - was[i]).toFixed(2)} at ${t.toFixed(2)}`)); was = now }
  const later = at(3.21); at(.4); assert.deepEqual(at(3.21), later)
})

test('the tip stays behind when somebody turns', () => {
  const plan = planWalk(rig, { from: { x: 0, z: 0, heading: 0 }, to: { x: 0, z: 0, heading: 2.4 }, size: person(), before: { clip: 'wait', time: 0 }, after: { clip: 'wait', time: 0 } }), p = person('wait', 0)
  plan.pose(p, plan.T / 2, 0, 0)
  assert.ok(p.spin > .5, p.spin)
  const turning = straps(p), still = straps({ ...p, spin: 0 })
  // Turning to the left carries the left hip back and the right hip forward.
  assert.ok(turning[0] > still[0] + .04 && turning[2] < still[2] - .04)
  plan.pose(p, plan.T + 1, 0, 0)
  assert.equal(p.spin, 0)
})

test('everybody has the same wind, with small differences', () => {
  for (let t = 0; t < 40; t += .7) {
    const all = LAUNCH.map((r, i) => { const o = breeze(t, 200 + r.u, r.v, i * 1.7); return [Math.atan2(o.z, o.x), Math.hypot(o.x, o.z)] })
    assert.ok(Math.max(...all.map((q) => q[0])) - Math.min(...all.map((q) => q[0])) < .5, 'directions apart')
    for (const [, f] of all) assert.ok(f > .45 && f < 1.6, f)
    assert.ok(new Set(all.map((q) => q[1].toFixed(4))).size > 9, 'all the same')
  }
  assert.deepEqual(breeze(7, 1, 2, 3), breeze(7, 1, 2, 3))
})

test('the exhaust follows the place and the power of the jet, and a raised deflector keeps it off', () => {
  const nozzle = { x: 0, y: 2, z: 0 }, aft = { x: -1, y: 0, z: 0 }, plate = (up) => [{ x: -10, z: 0, c: 1, s: 0, a: 2.7, b: 5.7, up }], feel = (at, power = 1.5, shields = []) => { const o = wash(nozzle, aft, power, shields, { y: 1.2, ...at }); return Math.hypot(o.x, o.z) }
  assert.equal(feel({ x: -30, z: 3 }, 0), 0)
  assert.ok(feel({ x: -30, z: 3 }, 1.5) > feel({ x: -30, z: 3 }, 1) && feel({ x: -30, z: 3 }, 1) > feel({ x: -30, z: 3 }, .05))
  assert.ok(feel({ x: -30, z: 0 }, 1.5, plate(1)) < .45 * feel({ x: -30, z: 0 }), 'no shelter behind the deflector')
  assert.ok(feel({ x: -7, z: 11 }, 1.5, plate(1)) > feel({ x: -7, z: 11 }) + .3, 'nothing comes off its edge')
  assert.ok(feel({ x: 12, z: 9 }) < .02, 'a wind ahead of the jet')
  for (let x = -200; x < 40; x += .5) assert.ok(feel({ x, z: 1 }) <= 2.4 && feel({ x, z: 1 }) >= 0)
  // It comes and goes softly as the jet leaves.
  let was = 0, top = 0
  for (let t = 0; t < 5; t += 1 / 24) { const now = feel({ x: -15 * t * t, z: 10 }); assert.ok(Math.abs(now - was) < .12, `${was} to ${now}`); was = now; top = Math.max(top, now) }
  assert.ok(top > .35 && was < .5 * top)
})

test('the crew gets up one after the other, and nobody dips twice', () => {
  const rise = (sum) => LAUNCH.filter((r) => ['observer', 'weapons 1', 'weapons 2', 'catapult 1', 'catapult 2', 'chocks', 'captain'].includes(r.id)).map((r) => { const rows = r.script(sum); return [r.u, rows[rows.findIndex((q) => q[1] === 'brace') + 1][0] - sum.t0] }).sort((a, b) => a[1] - b[1])
  const now = rise({ t0: 9.5 }), old = rise({ t0: 9.5, together: true })
  assert.ok(old.at(-1)[1] - old[0][1] < .11)
  now.forEach((q, i) => i && assert.ok(q[1] - now[i - 1][1] >= .24, 'two at once'))
  assert.ok(now[0][0] < now.at(-1)[0] && now[0][1] >= 1.2, 'up before the exhaust has gone')
  // While they brace, the lean is the one of before.
  for (let t = -1.5; t < 1.2; t += .05) { const a = { phase: 4, yaw: 0, pitch: 0 }, b = { ...a, risen: null }; react(a, 1, t, 0, 1, 0); react(b, 1, t, 0, 1, 0); assert.equal(a.lean, b.lean) }
  const lean = (u) => { const p = { phase: 4, yaw: 0, pitch: 0, risen: u }; react(p, 0, null, 0, 0, 0); return p.lean }
  assert.ok(Math.abs(lean(0)) < 1e-9 && Math.abs(lean(3.5)) < 1e-9 && lean(1.2) < -.03)
})
