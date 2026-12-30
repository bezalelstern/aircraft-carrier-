// The people beside the landing area, without a browser: who looks where on a catch, a missed wire
// and a wave-off, that nobody knows the end of a pass before it comes, and that a jump, a rewind and
// a replay show the same picture.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { createRig } from '../Crew/Web/rig.js'
import { SCENES, WATCH, cued } from '../apps/experience/posts.js'
import { createPlans, sample } from '../apps/experience/flightplan.js'

const root = fileURLToPath(new URL('../', import.meta.url)), at = (f) => new URL('../' + f, import.meta.url), json = (f) => JSON.parse(readFileSync(at(f)))
const require = createRequire(new URL('../Ocean/package.json', import.meta.url)), { buildSync } = require('esbuild'), T = require('three')
const { outputFiles } = buildSync({
  absWorkingDir: root, stdin: { contents: "export * from './apps/experience/watch.js'; export * from './apps/experience/props.js'", resolveDir: root }, nodePaths: [root + 'Ocean/node_modules'],
  bundle: true, platform: 'node', format: 'cjs', external: ['three'], write: false, logLevel: 'error', loader: { '.glb': 'empty', '.webp': 'empty' },
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', outputFiles[0].text)(require, mod, mod.exports)
const { createWatch, news, GLASSES } = mod.exports

const bin = readFileSync(at('Crew/Web/Crew-Motion.bin')), glb = readFileSync(at('Crew/Web/Crew-C01-web.glb')), info = json('Crew/Web/Crew-Motion.json')
const rig = createRig(info, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), 2)
const { GLTFLoader } = await import('../Ocean/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
const { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '')
let mesh
scene.traverse((o) => { if (o.isMesh && o.name.startsWith('Crew_Near')) mesh = o })
const { position, skinIndex: joint, skinWeight: share, uv1: gear } = mesh.geometry.attributes
rig.bindSoles({ attributes: { position, joint, share, gear } })
const sole = []
for (let v = 0; v < position.count; v++) if (position.getY(v) < .02 && gear.getX(v) < .5) sole.push(v)
const skin = (v) => {
  const p = [0, 0, 0], r = [position.getX(v), position.getY(v), position.getZ(v)]
  for (let i = 0; i < 4; i++) {
    const s = share.getComponent(v, i), o = joint.getComponent(v, i) * 12
    if (s) for (let k = 0; k < 3; k++) p[k] += s * (rig.out[o + k * 4] * r[0] + rig.out[o + k * 4 + 1] * r[1] + rig.out[o + k * 4 + 2] * r[2] + rig.out[o + k * 4 + 3])
  }
  return p
}

// The solved passes of the viewer on the deck map, and the places of the team in the 60-person layout.
const map = json('apps/deck/Map.json'), DECK = 20.02
const POSTS = { 0: [91.76, 10.85], 1: [107.53, 8.12], 2: [110.68, 8.83], 3: [32.92, -15.06], 4: [34.76, -16.17], 5: [30.83, -15.44], 6: [36.88, -15.6], 7: [154.92, .52] }
const plans = () => createPlans({ catapults: map.catapults, recovery: map.recovery, gear: map.gear })
const pass = (change) => { const p = plans(); Object.assign(p.settings.landing, change); return p.solve('landing') }
const CATCH = pass({}), MISS = pass({ aim: 25 }), WAVED = pass({ waveAt: 10 })
function stage(run, sum = run.sum) {
  const { p, a } = map.recovery, props = {}, now = { t: 0, run, sum }
  const flight = {
    recovery: { p }, time: () => now.t, outcome: () => now.sum, duration: () => now.run.x.length / 60,
    path: (s) => { const v = (k) => sample(now.run, k, s); return new T.Vector3(p.x + Math.cos(a) * v('x') - Math.sin(a) * v('y'), DECK + v('z'), p.z - Math.sin(a) * v('x') - Math.cos(a) * v('y')) },
  }
  const watch = createWatch({ rig, flight, DECK, prop: (k, make) => (props[k] ??= make()) })
  const people = Object.entries(POSTS).map(([k, [x, z]], i) => ({ key: 'landing ' + k, x, z, body: { at: new T.Vector3(x, 0, z), heading: 0, tall: .96 + .01 * i, wide: 1.03 - .01 * i, pace: 1, phase: 2.3 * i, clip: 'wait', time: 0 } }))
  /** Everybody at second t. s: second of the action, as a shot may set it. */
  const play = (t, s = t) => {
    now.t = t
    const out = {}
    watch.play(s, people).forEach((f, key) => { const p = people.find((q) => q.key === key), told = f(p.body, p); out[key.slice(8)] = Object.assign(p.body, { touch: null, free: null }, told) })
    return out
  }
  return { now, flight, play, props, people }
}
const solve = (b) => { rig.solve(0, b); return b }
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const faces = (b) => b.heading + b.turn + b.yaw
// How far the helmet points past a place, to the side, in radians.
const beside = (b, p) => Math.abs(wrap(faces(b) - Math.atan2(p.x - b.at.x, p.z - b.at.z)))
const WIRES = { x: map.recovery.p.x + 9, z: map.recovery.p.z }, FRAME = 1 / 24
const all = WATCH.flatMap((g) => Object.keys(g.team)).map((k) => k.slice(8))
// How often the chin goes down by more than a glance within a third of a second and comes up again.
function nods(run, who, sum) {
  const S = stage(run, sum), row = []
  for (let t = 11; t < 26; t += FRAME) row.push(S.play(t)[who].pitch)
  const low = row.map((v, i) => v - Math.min(row[Math.max(0, i - 8)], row[Math.min(row.length - 1, i + 12)]) > .3)
  return low.filter((v, i) => v && !low[i - 1]).length
}

test('the three passes are a catch, a missed wire and a wave-off', () => {
  assert.ok(CATCH.sum.hit != null && CATCH.sum.stop > CATCH.sum.hit)
  assert.ok(MISS.sum.hit == null && MISS.sum.bolter && MISS.sum.wave == null)
  assert.ok(WAVED.sum.hit == null && WAVED.sum.wave >= 10)
  assert.deepEqual(news(CATCH.sum, CATCH.sum.hit - .001), { caught: null, stopped: null, gone: null })
  assert.deepEqual(news(MISS.sum, 30).caught, null)
})

test('both observers of shot 36 aim at the aircraft, boots still, until it is over the ramp', () => {
  const S = stage(CATCH), first = S.play(0), stood = Object.fromEntries(all.map((k) => [k, first[k].heading]))
  const ramp = (() => { let t = 0; while (sample(CATCH, 'x', t) < -58) t += .01; return t })()
  for (let t = 0; t < ramp; t += FRAME) {
    const now = S.play(t)
    // Within 2 degrees while it is on its way in. As it comes past at 56 m/s the helmets fall a little behind.
    if (t < 11) for (const k of ['3', '5', '0', '1']) assert.ok(beside(now[k], S.flight.path(t)) < 2 * Math.PI / 180, `${k} is off by ${beside(now[k], S.flight.path(t)).toFixed(3)} at ${t.toFixed(2)}`)
    assert.ok(beside(now['2'], WIRES) < .03, 'one of the wire crew keeps the eyes on the landing area')
    for (const k of all) assert.ok(now[k].heading === stood[k] && !now[k].steps, k + ' moves the boots early')
  }
  // The chest comes after the helmet when the aircraft goes past, and the two turn at different rates.
  const a = S.play(ramp + .9), lead = (b) => b.yaw - b.turn
  assert.ok(lead(a['3']) > 0 && Math.abs(faces(a['3']) - faces(a['5'])) > .05)
})

test('nobody reacts before the event, whatever the end of the pass', () => {
  // The same path with another end: until the hook takes the wire the picture must be the same.
  const { hit, td } = CATCH.sum, other = { ...CATCH.sum, hit: null, stop: null, td: td + 0 }
  const A = stage(CATCH), B = stage(CATCH, other), key = (b) => { solve(b); return [...rig.out.slice(0, rig.bones * 12), b.heading] }
  for (let t = 9; t < hit; t += 1 / 12) { const a = A.play(t), b = B.play(t); for (const k of all) assert.deepEqual(key(a[k]), key(b[k]), k + ' at ' + t.toFixed(2)) }
  const a = A.play(hit + 1.6), b = B.play(hit + 1.6)
  assert.ok(Math.abs(wrap(faces(a['5']) - faces(b['5']))) > .15, 'after the catch the partner looks somewhere else')
})

test('a catch: one follows, one checks the wires, the glasses come down after the stop, one nod', () => {
  const S = stage(CATCH), { hit, stop } = CATCH.sum
  const early = S.play(hit + .25)
  assert.ok(beside(early['5'], WIRES) > .1 || beside(early['5'], S.flight.path(hit + .15)) < .5)
  for (let t = hit + 1.4; t < stop; t += .1) {
    const now = S.play(t)
    assert.ok(beside(now['3'], S.flight.path(t)) < .08, 'the observer follows the aircraft at ' + t.toFixed(2))
    assert.ok(beside(now['5'], WIRES) < .08, 'the partner checks the landing area at ' + t.toFixed(2))
  }
  const height = (t) => { S.play(t); return S.props.glasses.position.y - DECK }
  assert.ok(height(stop) > 1.45 && height(stop + .25) > 1.45 && height(stop + 1) < 1.35)
  for (const k of ['5', '2']) assert.equal(nods(CATCH, k), 1, k)
  for (const k of ['0', '1', '3', '4', '6', '7']) assert.equal(nods(CATCH, k), 0, k)
})

test('a missed wire and a wave-off: no nod, the eyes stay on the aircraft, then back to the watch', () => {
  for (const [name, run] of [['miss', MISS], ['wave-off', WAVED]]) {
    for (const k of all) assert.equal(nods(run, k), 0, `${name} ${k}`)
    const S = stage(run)
    let t = 14.4
    for (; sample(run, 'x', t) < 260; t += .1) {
      const now = S.play(t)
      for (const k of ['3', '5', '6']) assert.ok(beside(now[k], S.flight.path(t)) < .12, `${name}: ${k} loses it at ${t.toFixed(1)}`)
      assert.ok(S.props.glasses.position.y - DECK > 1.45, name + ': the glasses stay up')
    }
    const end = S.play(run.x.length / 60 - .5), ready = stage(CATCH).play(8, -1.6)
    for (const k of all) assert.ok(Math.abs(wrap(end[k].heading - ready[k].heading)) < 1e-6, `${name}: ${k} is back`)
    assert.ok(S.props.glasses.position.y - DECK < 1.35)
  }
})

test('a jump, a rewind and a replay after another pass show the same picture', () => {
  const S = stage(CATCH), shot = (t) => { const now = S.play(t), out = []; for (const k of all) { solve(now[k]); out.push(...rig.out.slice(0, rig.bones * 12), now[k].at.x, now[k].at.z, now[k].heading) } return [...out, ...S.props.glasses.position, ...S.props.glasses.quaternion] }
  for (const t of [9.2, 12.5, 13.6, 17.2, 22]) {
    for (let k = t - 1.5; k < t; k += .1) S.play(k)
    const played = shot(t)
    S.play(24); assert.deepEqual(shot(t), played, 'rewind to ' + t)
    S.play(0); assert.deepEqual(shot(t), played, 'jump to ' + t)
    // Another pass in between, waved off. Nothing of it is left.
    Object.assign(S.now, { run: WAVED, sum: WAVED.sum }); for (let k = 8; k < 20; k += .5) S.play(k)
    Object.assign(S.now, { run: CATCH, sum: CATCH.sum }); assert.deepEqual(shot(t), played, 'replay to ' + t)
    assert.deepEqual(stage(CATCH).play(t)['3'].yaw, S.play(t)['3'].yaw)
  }
})

test('both gloves stay on the glasses, and the glasses at the eyes', () => {
  const S = stage(CATCH)
  for (const [t, s] of [...Array.from({ length: 37 }, (_, i) => [8 + i / 24, -1.5 + i / 24]), ...Array.from({ length: 200 }, (_, i) => [9.5 + i / 12, 9.5 + i / 12])]) {
    const b = solve(S.play(t, s)['3'])
    for (const h of b.hands) { const p = rig.palmAt(0, h.hand), d = Math.hypot(...p.map((x, i) => x - h.at[i])); assert.ok(d < .02, `${h.hand} is ${(d * 1000).toFixed(0)} mm off at ${t.toFixed(2)}`) }
    // Elbows below the shoulders, and never through the chest.
    for (const side of ['l', 'r']) { const e = rig.joint(rig.id['lowerarm_' + side]), u = rig.joint(rig.id['upperarm_' + side]); assert.ok(e[1] < u[1] + .10, `elbow ${side} ${(e[1] - u[1]).toFixed(2)} at ${t.toFixed(2)}`) }
  }
  const b = solve(S.play(9.2, -.2)['3']), o = rig.id.head * 12, m = rig.out, c = Math.cos(b.heading), d = Math.sin(b.heading)
  const eye = [0, 1, 2].map((k) => m[o + k * 4] * GLASSES.eyes[0] + m[o + k * 4 + 1] * GLASSES.eyes[1] + m[o + k * 4 + 2] * GLASSES.eyes[2] + m[o + k * 4 + 3])
  const place = new T.Vector3(b.at.x + b.wide * (c * eye[0] + d * eye[2]), DECK + b.tall * eye[1], b.at.z + b.wide * (c * eye[2] - d * eye[0]))
  assert.ok(place.distanceTo(S.props.glasses.position) < .002)
})

test('no body part jumps and no boot slides, on all three passes', () => {
  const bones = ['head', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'pelvis', 'calf_l', 'calf_r'], h = 1 / 48
  let planted = 0
  for (const [name, run] of [['catch', CATCH], ['miss', MISS], ['wave-off', WAVED]]) {
    const S = stage(run), last = {}
    for (let t = 10.5; t < 25; t += h) for (const [k, b] of Object.entries(S.play(t))) {
      solve(b)
      const c = Math.cos(b.heading), d = Math.sin(b.heading), out = (p) => [p[1], b.at.x + c * p[0] + d * p[2], b.at.z - d * p[0] + c * p[2]]
      const now = { bones: bones.map((n) => out(rig.joint(rig.id[n]))), face: faces(b), soles: b.steps ? sole.map((v) => out(skin(v))) : null }
      const was = last[k]
      if (was) {
        now.bones.forEach((p, i) => { const m = Math.hypot(...p.map((x, j) => x - was.bones[i][j])); assert.ok(m < .11, `${name}: ${bones[i]} of ${k} jumps ${m.toFixed(2)} m at ${t.toFixed(2)}`) })
        assert.ok(Math.abs(wrap(now.face - was.face)) < .13, `${name}: the head of ${k} whips ${(now.face - was.face).toFixed(2)} at ${t.toFixed(2)}`)
        // A boot that stands: more than its tip is on the deck. The tip may brush it as a step begins or ends.
        if (now.soles && was.soles) for (const side of [1, -1]) {
          const moves = now.soles.map((p, i) => [p, was.soles[i], position.getX(sole[i])]).filter(([p, o, x]) => x * side > 0 && p[0] < .004 && o[0] < .004).map(([p, o]) => Math.hypot(p[1] - o[1], p[2] - o[2])).sort((a, e) => a - e)
          if (moves.length > 40) assert.ok(moves[moves.length >> 1] < .004, `${name}: ${k} slides ${(moves[moves.length >> 1] * 1000).toFixed(1)} mm at ${t.toFixed(2)}`), planted++
        }
      }
      last[k] = now
    }
  }
  assert.ok(planted > 1000, planted + ' looks at a standing boot')
})

test('shot 37 goes on where shot 36 ends, and the edit is as long as before', () => {
  const { shots } = json('apps/film/Recovery.json'), [arrest, paddles, clear] = ['arrest', 'paddles', 'clear'].map((id) => shots.find((s) => s.id === id))
  assert.deepEqual(shots.filter((s) => s.cue?.watch), [arrest, paddles])
  assert.equal(shots.indexOf(clear), shots.indexOf(paddles) + 1)
  assert.equal(shots.reduce((n, s) => n + s.frames, 0), 1512)
  for (const s of [arrest, paddles]) { assert.equal(cued(s.cue.watch, s.start), -1.5); assert.ok(Math.abs(cued(s.cue.watch, s.start + s.frames / 24)) < 1e-9) }
  const S = stage(CATCH), end = paddles.start + 35 / 24, a = { ...S.play(end, cued(paddles.cue.watch, end)) }, was = all.map((k) => [faces(a[k]), a[k].pitch])
  const b = S.play(clear.start)
  all.forEach((k, i) => assert.ok(Math.abs(wrap(faces(b[k]) - was[i][0])) < .09 && Math.abs(b[k].pitch - was[i][1]) < .05, `${k} turns the head by ${wrap(faces(b[k]) - was[i][0]).toFixed(3)} at the cut`))
})

test('the watch and the other scenes never ask for the same person', () => {
  const cast = Object.values(SCENES).flatMap((q) => [...Object.values(q.cast), ...Object.keys(q.others ?? {})])
  for (const g of WATCH) for (const k in g.team) assert.ok(!cast.includes(k), k)
})
