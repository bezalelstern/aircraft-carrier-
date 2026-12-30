// The two-person scenes of the film, without a browser: hands stay on what they hold, the hose
// keeps its length, the tires turn with the distance, boots do not slide, and a seek gives the
// same picture as playing up to it.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'
import { createRig } from '../Crew/Web/rig.js'
import { SCENES, WALKS, cued } from '../apps/experience/posts.js'

const root = fileURLToPath(new URL('../', import.meta.url)), at = (f) => new URL('../' + f, import.meta.url), json = (f) => JSON.parse(readFileSync(at(f)))
const require = createRequire(new URL('../Ocean/package.json', import.meta.url)), { buildSync } = require('esbuild'), T = require('three')
const { outputFiles } = buildSync({
  absWorkingDir: root, stdin: { contents: "export * from './apps/experience/scenes.js'", resolveDir: root }, nodePaths: [root + 'Ocean/node_modules'],
  bundle: true, platform: 'node', format: 'cjs', external: ['three'], write: false, logLevel: 'error', loader: { '.glb': 'empty', '.webp': 'empty' },
})
const mod = { exports: {} }
new Function('require', 'module', 'exports', outputFiles[0].text)(require, mod, mod.exports)
const { createScenes, roll } = mod.exports

const bin = readFileSync(at('Crew/Web/Crew-Motion.bin')), glb = readFileSync(at('Crew/Web/Crew-C01-web.glb')), info = json('Crew/Web/Crew-Motion.json')
const rig = createRig(info, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.length), 1)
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

// The deck without the ship: parked aircraft, one parked tractor and the people of the scenes.
const D = Math.PI / 180, layout = json('Aircraft/Layout/Placement.json'), equipment = json('Ford/Data/Equipment.json')
const jets = Object.entries({ ...layout.layouts.B, ...layout.active_in_B }).map(([spot, p]) => ({ spot, x: p.x, z: -p.y, heading: p.heading * D }))
function stage() {
  const item = equipment.items.T2, kind = equipment.types[item.type], T2 = { id: 'Tractor_T2', hook: kind.rear_hook[0], home: { x: item.x, z: -item.y }, heading0: item.heading * D, x: item.x, z: -item.y, heading: item.heading * D, roll: 0, moved: false }
  const bar = { out: false }, tractors = { list: [T2], loose: () => null, put: (t, p) => Object.assign(t, p, { moved: true }), home: (t) => Object.assign(t, { x: t.home.x, z: t.home.z, roll: 0, moved: false }) }
  const links = { obstacles: { parked: () => jets }, tow: { load: () => null, trail: (p) => Object.assign(bar, p, { out: true }), detach: () => (bar.out = false) } }
  const people = Object.values(SCENES).flatMap((q) => [...Object.values(q.cast), ...Object.keys(q.others ?? {})]).map((key) => ({ key, body: { at: new T.Vector3(), heading: 0, tall: 1, wide: 1, pace: 1, phase: 3, clip: 'wait', time: 0 } }))
  const scenes = createScenes({ model: new T.Group(), rig, links, tractors, beam: null, DECK: 20.02 })
  const play = (key, s) => {
    const cue = { [key]: [[0, s], [1, s + 1]] }
    scenes.settle(cue)
    const acts = scenes.play(cue, (rows) => cued(rows, 0), people), out = {}
    acts.forEach((f, k) => { const { body } = people.find((p) => p.key === k), a = f(body); out[k] = { body, ...a } })
    return out
  }
  const solve = ({ body, yaw, pitch, lean, hands }) => rig.solve(0, Object.assign(body, { yaw, pitch, lean, hands, touch: null, free: null }))
  return { T2, bar, scenes, people, play, solve }
}
const shots = json('apps/film/Recovery.json').shots, film = shots.filter((s) => s.cue && Object.keys(s.cue).some((k) => SCENES[k]))
const LONG = { tow: 3 }, STEP = 1 / 24

test('a hand that has arrived stays on what it holds', () => {
  const S = stage()
  let held = 0
  for (const key in SCENES) for (let s = 0; s <= (LONG[key] ?? 1.5); s += STEP) for (const [who, act] of Object.entries(S.play(key, s))) {
    if (!act.hands) continue
    S.solve(act)
    for (const h of act.hands) {
      if (h.on || h.from || h.go < .999) continue
      const p = rig.palmAt(0, h.hand, !!h.bar), d = Math.hypot(...p.map((x, i) => x - (h.bar ?? h.at)[i]))
      assert.ok(d < .03, `${who} ${h.hand} is ${(d * 1000).toFixed(0)} mm off at ${s.toFixed(2)} s of ${key}`)
      held++
    }
  }
  assert.ok(held > 200, held + ' holds')
})

test('no body part jumps from one frame to the next', () => {
  const S = stage(), bones = ['head', 'hand_l', 'hand_r', 'lowerarm_l', 'lowerarm_r', 'pelvis', 'calf_l', 'calf_r']
  for (const key in SCENES) {
    const last = {}
    for (let s = 0; s <= (LONG[key] ?? 1.5); s += STEP) for (const [who, act] of Object.entries(S.play(key, s))) {
      S.solve(act)
      const now = bones.map((b) => [...rig.joint(rig.id[b])])
      now.forEach((p, i) => assert.ok(!last[who] || Math.hypot(...p.map((x, k) => x - last[who][i][k])) < .16, `${who} ${bones[i]} jumps at ${s.toFixed(2)} s of ${key}`))
      last[who] = now
    }
  }
})

test('the coupling seats once, the hose keeps its length and lies on the deck', () => {
  const S = stage(), { hose, coupling } = S.scenes.props, ends = []
  for (let s = 0; s <= 1.5; s += STEP) {
    S.play('hose', s)
    const { hose, coupling } = S.scenes.props, p = hose.geometry.attributes.position
    let low = Infinity, long = 0, was = null
    for (let i = 0; i < 97; i++) {
      const c = [0, 0, 0]
      for (let j = 0; j < 10; j++) { c[0] += p.getX(i * 11 + j) / 10; c[1] += p.getY(i * 11 + j) / 10; c[2] += p.getZ(i * 11 + j) / 10; low = Math.min(low, p.getY(i * 11 + j)) }
      if (was) long += Math.hypot(...c.map((x, k) => x - was[k]))
      was = c
      // The hose begins inside the coupling.
      if (!i) assert.ok(coupling.localToWorld(coupling.userData.tail.clone()).distanceTo(new T.Vector3(...c)) < .003)
    }
    assert.ok(Math.abs(long - SCENES.hose.length) < .02, `hose ${long.toFixed(3)} m at ${s.toFixed(2)} s`)
    assert.ok(low > 20.02 - .012, 'hose below the deck ' + low)
    ends.push(coupling.position.clone())
  }
  assert.ok(ends[0].distanceTo(ends.at(-1)) > .04 && ends[0].distanceTo(ends.at(-1)) < .08)
  for (const e of ends.slice(10)) assert.ok(e.distanceTo(ends.at(-1)) < .001, 'the coupling stays in the socket')
})

test('the tractor answers the guide, its tires turn with the distance, and it stops', () => {
  const S = stage(), q = SCENES.tow, x = []
  for (let s = 0; s <= 3; s += STEP) {
    S.play('tow', s)
    const far = S.T2.x - S.T2.home.x
    assert.ok(Math.abs(far - S.T2.roll) < 1e-9)
    // The ring of the bar stays on the hook.
    assert.ok(Math.abs(S.bar.x + q.bar - (S.T2.x + S.T2.hook)) < 1e-9 && S.bar.out)
    x.push(far)
  }
  const first = x.findIndex((v) => v > 1e-4) * STEP, end = x.findIndex((v) => v > x.at(-1) - 1e-4) * STEP
  assert.ok(first > q.guide.come.at + q.guide.come.up, 'moves only after the signal')
  assert.ok(end > q.guide.stop.at + .2 && end < 2.95, 'stops after the stop signal, inside the shot')
  assert.ok(x.at(-1) > .9 && x.at(-1) < 1.3)
  for (let i = 2; i < x.length; i++) assert.ok(Math.abs(x[i] - 2 * x[i - 1] + x[i - 2]) < .009, 'no jerk')
  assert.equal(roll(99, q.long, q.soft, q.speed), roll(q.long, q.long, q.soft, q.speed))
  // The guide keeps clear of the side of the tractor all the way.
  for (const p of [q.guide.from, q.guide.to]) assert.ok(Math.abs(p[1]) > .95 + .6)
  // A cut to another shot: parked again, on its chains, and no bar.
  S.scenes.settle({ hose: [[0, 0], [1, 1]] })
  assert.ok(!S.T2.moved && S.T2.x === S.T2.home.x && !S.bar.out)
  // A tractor that the user had driven away goes back to where they left it.
  Object.assign(S.T2, { x: S.T2.home.x - 5, moved: true })
  S.play('tow', 2)
  S.scenes.settle(null)
  assert.equal(S.T2.x, S.T2.home.x - 5)
})

test('boots in the scenes hold their patch of deck', () => {
  const S = stage(), h = 1 / 96
  for (const key in SCENES) {
    const last = {}
    for (let s = 0; s <= (LONG[key] ?? 1.5); s += h) for (const [who, act] of Object.entries(S.play(key, s))) {
      S.solve(act)
      const b = act.body, c = Math.cos(b.heading), d = Math.sin(b.heading)
      const now = sole.map((v) => { const p = skin(v); return [p[1], b.at.x + c * p[0] + d * p[2], b.at.z - d * p[0] + c * p[2]] })
      const low = Math.min(...now.map((p) => p[0]))
      assert.ok(low > -.03 && low < .03, `${who} floats ${low} at ${s.toFixed(2)} s of ${key}`)
      if (last[who]) {
        const moves = now.map((p, i) => [p, last[who][i]]).filter(([p, o]) => p[0] < .004 && o[0] < .004).map(([p, o]) => Math.hypot(p[1] - o[1], p[2] - o[2])).sort((a, e) => a - e)
        if (moves.length) assert.ok(moves[moves.length >> 1] < .004, `${who} slides ${(moves[moves.length >> 1] * 1000).toFixed(1)} mm in 1/96 s at ${s.toFixed(2)} s of ${key}`)
      }
      last[who] = now
    }
  }
})

test('a jump to a second shows the same picture as playing to it', () => {
  const S = stage(), F = stage(), pose = (S, act) => { S.solve(act); return [...rig.out.slice(0, rig.bones * 12), act.body.at.x, act.body.at.z, act.body.heading] }
  for (const key in SCENES) {
    const s = key === 'tow' ? 2.3 : 1.2
    for (let k = 0; k < s; k += .1) Object.values(S.play(key, k)).forEach((a) => S.solve(a))
    S.play(key, (LONG[key] ?? 1.5) - .01)
    const a = S.play(key, s), b = F.play(key, s)
    for (const who in a) { const p = pose(S, a[who]), q = pose(F, b[who]); p.forEach((x, i) => assert.ok(Math.abs(x - q[i]) < 1e-5, `${who} differs in ${key}`)) }
  }
})

test('shots name scenes that exist, and shots 29 and 30 are one action of 72 frames', () => {
  const known = (k) => SCENES[k] || WALKS[k] || k === 'watch' || k.startsWith('launch ')
  for (const s of shots) for (const k in s.cue ?? {}) assert.ok(known(k), s.id + ' ' + k)
  assert.deepEqual(film.map((s) => s.id), ['plane', 'stores', 'fuel', 'tugs', 'blue', 'rescue', 'lift', 'kneel'])
  for (const s of film) assert.equal(s.frames, 36)
  const [wide, close] = ['tugs', 'blue'].map((id) => shots.find((s) => s.id === id)), end = (s) => s.start + s.frames / 24
  assert.equal(shots.indexOf(close), shots.indexOf(wide) + 1)
  assert.ok(Math.abs(cued(wide.cue.tow, wide.start)) < 1e-9)
  assert.ok(Math.abs(cued(wide.cue.tow, end(wide)) - cued(close.cue.tow, close.start)) < 1e-9)
  assert.ok(Math.abs(cued(close.cue.tow, end(close)) - 3) < 1e-9)
  assert.equal(shots.reduce((n, s) => n + s.frames, 0), 1512)
})
