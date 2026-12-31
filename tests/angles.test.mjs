import { test } from 'node:test'
import assert from 'node:assert/strict'
import { fileURLToPath } from 'node:url'
import { createRequire } from 'node:module'

// The viewer installs its dependencies inside Ocean. Bundle the same imports,
// including JSON, as the offline viewer does.
const require = createRequire(new URL('../Ocean/package.json', import.meta.url))
const { buildSync } = require('esbuild')
const T = require('three')
const { outputFiles } = buildSync({
  absWorkingDir: fileURLToPath(new URL('../', import.meta.url)),
  stdin: { contents: "export * from './Ocean/coverage.js'; export * from './apps/film/shots.js'", resolveDir: fileURLToPath(new URL('../', import.meta.url)) },
  bundle: true, platform: 'node', format: 'cjs', external: ['three'], write: false,
})
const mod = { exports: {} }
new Function('require', 'module', outputFiles[0].text)(require, mod)
const { createCoverage, cameras, original, places, aim, ASPECT } = mod.exports

test('ten independent cameras, all focus points inside the promoted volume at every frame', () => {
  assert.equal(original.length, 360)
  assert.equal(cameras.fps, original.fps)
  assert.equal(cameras.shots.length, 10)
  assert.equal(new Set([...original.shots, ...cameras.shots].map(s => s.id)).size, 18)
  const camera = new T.PerspectiveCamera(36, ASPECT, .25, 22000)
  const model = new T.Group(), root = new T.Group(), world = new T.Group()
  model.add(root)
  model.position.set(-168, .3, 2)
  model.rotation.set(.023, .015, -.01)
  root.position.set(221, 20.02, -4.3)
  const place = places({ model, root: () => root, people: () => ['director', 'officer'].map(k => ({ key: 'launch ' + k, x: 229, z: -13 })) })
  const coverage = createCoverage()
  let at = 0
  for (const s of cameras.shots) {
    assert.equal(s.from, at)
    assert.ok(s.padding > 0 && s.padding < .25)
    for (let k = 0; k < s.frames; k++) {
      const t = s.start + k / cameras.fps
      camera.near = s.near ?? .25
      const focus = aim(camera, s, t, place)
      camera.updateProjectionMatrix()
      coverage.update(camera, s.padding)
      assert.ok(Number.isFinite(focus) && focus > camera.near, s.id)
      assert.ok(coverage.includes(world, camera.getWorldDirection(new T.Vector3()).multiplyScalar(focus).add(camera.position), 0, 0))
    }
    at += s.frames
  }
  assert.equal(at, cameras.length)
})

test('edge overlap, off-screen rejection, moving parents, long lens and clipping planes', () => {
  const camera = new T.PerspectiveCamera(90, 1, .1, 1200)
  const coverage = createCoverage().update(camera, .1)
  const g = new T.Group(), p = new T.Vector3(11, 0, -10)
  assert.ok(coverage.includes(g, p, 0, 0))
  p.x = 13
  assert.ok(coverage.includes(g, p, 1.1, 0))
  assert.ok(!coverage.includes(g, p, .1, 0))
  g.position.x = -13
  g.updateMatrixWorld()
  assert.ok(coverage.includes(g, p, 0, 0))
  const batch = new T.Mesh(new T.BoxGeometry(4, 2, 5))
  batch.position.z = -40
  assert.ok(coverage.fittings(batch))
  batch.position.z = 40
  assert.ok(!coverage.fittings(batch))
  camera.fov = 3
  camera.updateProjectionMatrix()
  coverage.update(camera, .12)
  assert.ok(coverage.includes(g, p.set(13, 0, -1000), 1, 0))
  assert.ok(!coverage.includes(g, p.set(13, 0, -1300), 1, 0))
  assert.ok(!coverage.includes(g, p.set(13, 0, 25), 1, 0))
  camera.rotateY(Math.PI)
  coverage.update(camera, .12)
  assert.ok(coverage.includes(g, p, 1, 0))
})

test('wing enters before fuselage, same prototype can rotate and move off screen', () => {
  const camera = new T.PerspectiveCamera(90, 1, .1, 1500)
  const volume = createCoverage().update(camera, 0)
  const deck = new T.Group(), matrix = new T.Matrix4().makeTranslation(15, 0, -10)
  const wing = [{ geometry: new T.BoxGeometry(16, 1, 1), userData: { base: new T.Matrix4() } }]
  assert.ok(volume.aircraft(deck, matrix, wing, []))
  matrix.makeRotationY(Math.PI / 2).setPosition(20, 0, -10)
  assert.ok(!volume.aircraft(deck, matrix, wing, []))
  deck.position.x = -20
  deck.updateMatrixWorld()
  assert.ok(volume.aircraft(deck, matrix, wing, []))
  const rear = [{ geometry: new T.BoxGeometry(1, 1, 1), userData: { base: new T.Matrix4().makeTranslation(0, 0, 40) } }]
  assert.ok(!volume.aircraft(deck, matrix, rear, []))
  assert.ok(volume.aircraft(deck, matrix, [], wing))
})

test('First Light retains all three reels and resolves every frame of the new edit', () => {
  const { firstLight: reel, key } = mod.exports
  assert.equal(reel.shots.length, 20)
  assert.equal(reel.fps, 24)
  assert.equal(reel.length, 1284)
  const all = [...original.shots, ...cameras.shots, ...reel.shots]
  assert.equal(new Set(all.map(s => s.id)).size, all.length)
  const camera = new T.PerspectiveCamera(36, ASPECT, .25, 22000)
  const model = new T.Group(), root = new T.Group()
  model.add(root)
  const people = ['director', 'officer'].map(k => ({ key: 'launch ' + k, x: 230, z: -12 }))
  const place = places({ model, root: () => root, people: () => people })
  let frame = 0
  for (const s of reel.shots) {
    assert.equal(s.from, frame)
    assert.equal(s.mode, 'launch')
    assert.ok(s.padding > 0 && s.padding < .25)
    if (s.space.startsWith('crew:')) assert.ok(people.some(p => p.key === s.space.slice(5)))
    camera.near = s.near ?? .25
    for (let i = 0; i < s.frames; i++) {
      const t = s.start + i / reel.fps
      const x = Math.max(0, t - 9.6)
      root.position.set(221 + (x < 3 ? 12*x*x : 108 + 72*(x-3)), 20, -4)
      const distance = aim(camera, s, t, place)
      assert.ok(Number.isFinite(distance) && distance > camera.near, s.id)
      assert.ok(key(s.mm, t) > 0 && camera.fov < 180)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const target = place(s.look ?? s.space, key(s.to, t)).project(camera)
      assert.ok(Math.abs(target.x) < 1 && Math.abs(target.y) < 1 && Math.abs(target.z) < 1, s.id)
      frame++
    }
  }
  assert.equal(frame, reel.length)
})

test('Recovery cuts, launch inheritance and 116.5-second timeline', () => {
  const { fullFilm, recovery, firstLight, key } = mod.exports
  assert.equal(recovery.length, 1512)
  assert.equal(fullFilm.length, 2796)
  assert.equal(fullFilm.fps, 24)
  assert.equal(fullFilm.shots.length, 58)
  assert.equal(new Set(fullFilm.shots.map(s => s.id)).size, 58)
  assert.deepEqual([20, 22, 37, 55].map(i => fullFilm.shots[i].from), [1284, 1440, 1992, 2580])
  assert.deepEqual(fullFilm.shots.slice(0,20).map(s => s.buzz), firstLight.shots.map(s => s.buzz))
  const model = new T.Group(), root = new T.Group()
  model.add(root)
  const people = recovery.shots.filter(s => s.space.startsWith('crew:')).map(s => ({key:s.space.slice(5), x:140, z:20}))
  const place = places({model, root:()=>root, people:()=>people})
  const cam = new T.PerspectiveCamera(30, ASPECT, .25, 22000)
  for (const shot of fullFilm.shots) assert.equal(shot.shake, 0)
  for (const s of recovery.shots) {
    assert.equal(s.mode, 'landing')
    assert.ok(s.start >= 0 && s.end <= 28.4)
    for (let i=0; i<s.frames; i++) {
      const t = s.start + i*(s.rate ?? 1)/24, x = Math.min(176, 81 + (t-13.1)*56)
      root.position.set(x, Math.max(20,20+(81-x)*.062), 8-x*.16)
      cam.near = s.near ?? .25
      const focus = aim(cam, s, t, place)
      assert.ok(Number.isFinite(focus) && focus > cam.near, s.id)
      cam.updateProjectionMatrix()
      cam.updateMatrixWorld()
      const hit = place(s.look ?? s.space, key(s.to,t)).project(cam)
      assert.ok(hit.toArray().every(v => Math.abs(v) < 1), s.id)
    }
  }
})

test('wire study follows the moving shoe at 13 cm without changing the other cuts', () => {
  const { wireStudy, fullFilm, aim, places, key } = mod.exports
  const shots = wireStudy.shots
  assert.equal(wireStudy.length, 108)
  assert.deepEqual(shots.map(s => s.id), ['wire_line', 'wire_shoe', 'wire_draw'])
  assert.deepEqual(fullFilm.shots.slice(47,50).map(s => s.id), shots.map(s => s.id))
  assert.deepEqual(shots.map(s=>s.from), [0,36,72])
  assert.ok(shots[0].start < 13.051 && shots[0].end > 13.051)
  const model = new T.Group(), jet = new T.Group(), shoe = new T.Group()
  model.position.set(-168,1.8,2)
  model.rotation.set(.02,.1,-.03)
  model.add(jet)
  jet.add(shoe)
  shoe.name = 'F18F_Hook'
  const place = places({model, root:()=>jet})
  const camera = new T.PerspectiveCamera(30, ASPECT)
  for (const s of shots) {
    assert.ok(Math.abs(s.end - s.start - s.frames*s.rate/24) < 1e-9)
    for (let frame=0;frame<s.frames;frame++) {
      const t = s.start + frame*s.rate/24, run = (t-13.051)*55
      jet.position.set(73.55+run*.9874,20.05+Math.max(0,run)*.044,-4-run*.1583)
      shoe.position.set(1.837,-.293,0)
      camera.near=s.near
      const focus = aim(camera,s,t,place)
      assert.ok(focus>camera.near)
      camera.updateProjectionMatrix()
      camera.updateMatrixWorld()
      const hit = place('shoe',[0,0,0]).project(camera)
      assert.ok(Math.abs(hit.x)<.95 && Math.abs(hit.y)<.95 && Math.abs(hit.z)<1, s.id+' '+frame)
      const eye = model.worldToLocal(place(s.space,key(s.eye,t)))
      assert.ok(Math.abs(eye.y-20.13)<1e-7)
    }
  }
})

test('Deck Cycle follows 30 fps edit points without cumulative drift or changes to First Light', () => {
  const { referenceCut: reel, fullFilm, firstLight, recovery, key } = mod.exports
  const bases = new Map([...firstLight.shots, ...recovery.shots].map(s => [s.id, s]))
  assert.equal(fullFilm.shots.length, 58)
  assert.equal(reel.shots.length, 83)
  assert.equal(reel.fps, 24)
  const ids = new Set(fullFilm.shots.map(s => s.id))
  const camera = new T.PerspectiveCamera(36, ASPECT, .25, 22000)
  const model = new T.Group(), root = new T.Group()
  model.add(root)
  root.position.set(221, 20.02, -4.3)
  const team = ['launch director', 'launch officer', 'launch holdback', 'launch checker port',
    'launch checker starboard', 'aircraft 10', 'aircraft 3', 'weapons 2', 'weapons 3',
    'landing 1', 'landing 3', 'tow 4'].map(key => ({ key, x: 229, z: -13 }))
  const place = places({ model, root: () => root, people: () => team })
  let src = 0, frame = 0
  for (const s of reel.shots) {
    const { in30, out30, base, match } = s.cue
    assert.equal(s.shake, 0)
    assert.ok(!ids.has(s.id))
    ids.add(s.id)
    assert.equal(in30, src)
    assert.equal(s.from, frame)
    assert.ok(s.rate > 0 && s.frames > 0)
    assert.equal(s.from + s.frames, Math.round(out30 * 24 / 30))
    if (match !== 'new') assert.ok(bases.has(base))
    if (match === 'reuse') {
      const b = bases.get(base)
      assert.equal(s.space, b.space)
      for (const field of ['eye', 'to', 'mm']) {
        const values = v => Array.isArray(v[0]) ? v.map(row => row[1]) : v
        assert.deepEqual(values(s[field]), values(b[field]))
      }
    }
    if (s.space.startsWith('crew:')) assert.ok(team.some(p => 'crew:' + p.key === s.space), s.id)
    for (let k = 0; k < s.frames; k++) {
      const t = s.start + k * s.rate / reel.fps
      const f = aim(camera, s, t, place)
      assert.ok(Number.isFinite(f) && f > (s.near ?? .25) && key(s.mm, t) > 0, s.id)
      assert.ok(camera.quaternion.toArray().every(Number.isFinite))
      frame++
    }
    src = out30
  }
  assert.equal(src, 3364)
  assert.equal(frame, 2691)
  assert.equal(reel.length, frame)
})

test('Deck traffic is an additive cut with a reversible, seekable two-aircraft lift', async () => {
  const { deckTraffic, referenceCut } = mod.exports
  const { deckStage } = await import('../apps/film/deckStage.mjs')
  const shots = deckTraffic.shots
  assert.equal(deckTraffic.length, 182 * 24)
  assert.equal(new Set(shots.map(s => s.id)).size, 105)
  assert.deepEqual([...shots.slice(0,29), ...shots.slice(51)].map(s => s.id), referenceCut.shots.map(s => s.id))
  for (const s of shots.slice(29,39)) {
    assert.equal(s.space, 'deck')
    assert.equal(s.shake, 0)
    for (const t of [s.start, s.end]) {
      const y = mod.exports.key(s.eye, t)[1]
      assert.ok(y > 20 && y <= 21.7)
    }
  }
  const lift = { value: 2, max: 10.52 }
  let riders
  const stage = deckStage({
    machinery: { parts: { lift_port_aft: lift }, set(id, y) { assert.equal(id, 'lift_port_aft'); lift.value = y } },
    tractors: { ride() {} }, overrides() { riders = -lift.value },
  })
  const s = shots[29]
  for (const k of [1, .5, 0, .5, 1]) {
    stage(s, s.start + k * s.platform)
    assert.ok(Math.abs(riders + lift.max * (1 - k)) < 1e-6)
  }
  stage(shots[30], 0)
  assert.ok(lift.value > 4 && lift.value < 4.3)
  stage(shots[30], shots[30].end)
  assert.equal(lift.value, 0)
  stage(shots[32], -6)
  assert.equal(lift.value, 2)
  stage(s, s.start)
  stage(null)
  assert.equal(lift.value, 2)
})

test('Two deflectors rise in one take, seek backwards and restore independent angles', async () => {
  const { deckStage } = await import('../apps/film/deckStage.mjs')
  const parts = { deflector_3: { value: 14, duration: 3.2, max: 50 }, deflector_4: { value: 2, duration: 3.2, max: 50 } }
  const stage = deckStage({ machinery: { parts, set(id, angle) { parts[id].value = angle } } })
  const shot = { ...mod.exports.deckTraffic.shots[31], waist: null }
  const values = () => Object.values(parts).map(p => p.value)
  assert.equal(shot.id, 'twinJBD')
  stage(shot, shot.end - 1/24)
  assert.deepEqual(values(), [50,50])
  stage(shot, shot.start + 1.8)
  const [left, right] = values()
  assert.ok(left > right && right > 0 && left < 50)
  stage(shot, shot.start)
  assert.deepEqual(values(), [0,0])
  stage(null)
  assert.deepEqual(values(), [14,2])
})

test('Waist doubles hold the launch pose, stagger their checks and clear on cut', async () => {
  const { deckStage } = await import('../apps/film/deckStage.mjs')
  const shot = { ...mod.exports.deckTraffic.shots[31], shields: null }
  const jets = [], parts = { shuttle_3: { value: 3 }, shuttle_4: { value: 6 } }
  const people = shot.waist.flatMap(c => c.posts.map(([key]) => ({ key })))
  const points = people.map(() => ({ x: 0, z: 0, clone() { return { ...this } }, copy(v) { Object.assign(this, v) } }))
  const vector = () => ({ set(...xyz) { this.xyz = xyz } })
  const stage = deckStage({
    jet: { double() {
      const jet = { root: { position: vector(), rotation: vector() }, number(n) { this.id = n }, pose(p) { this.p = p } }
      jets.push(jet)
      return jet
    } },
    machinery: { parts, set(k, v) { parts[k].value = v } },
    flight: {
      catapults: { 3: { p: { x: 127, y: 0, z: -20 }, a: 0 }, 4: { p: { x: 109, y: 0, z: -32 }, a: 0 } },
      solve: () => ({ x: -.02, th: -.01 }),
      sample: (run, key) => run[key] ?? 0,
      controls: () => ({ launch_bar: 1, nose_compress: 1, pitch: -.6 })
    },
    people: { state: () => ({ people }), places: () => points }, shadows: { redraw() {} }
  })
  stage(shot, shot.start + 1)
  assert.deepEqual(jets.map(j => j.id), ['207', '211'])
  assert.ok(jets.every(j => j.p.launch_bar === 1 && j.p.nose_compress === 1))
  assert.deepEqual(jets.map(j => j.root.position.xyz[0]), [126.98,108.98])
  assert.notEqual(jets[0].p.rudder, jets[1].p.rudder)
  assert.ok(points.length === 4 && points.every(p => p.x > 0))
  assert.deepEqual(Object.values(parts).map(p => p.value), [0,0])
  stage(shot, shot.start)
  assert.ok(jets.every(j => j.p.rudder === 0))
  stage(null)
  assert.equal(jets.length, 2)
  assert.ok(jets.every(j => !j.root.visible))
  assert.ok(points.every(p => !p.x && !p.z))
  assert.deepEqual(Object.values(parts).map(p => p.value), [3,6])
})

test('Moving deck: two turns, rotor departure and Hawkeye stay seekable across cuts', async () => {
  const { deckStage } = await import('../apps/film/deckStage.mjs')
  const jets = []
  const stage = deckStage({ jet: { double() {
    const jet = { root: new T.Group(), number() {}, pose(p) { this.travel = p.roll_m } }
    jets.push(jet)
    return jet
  } }, shadows: { redraw() {} } })
  const shots = mod.exports.deckTraffic.shots.slice(39, 51)
  const world = new T.Group(), subject = new T.Group()
  const place = places({ model: world, root: () => subject, people: () => [] })
  const cam = new T.PerspectiveCamera()
  let prev, count = 0
  for (const s of shots) {
    assert.equal(s.from, 1997 + count)
    assert.equal(s.mode, count < 576 ? 'helo' : 'hawk')
    assert.equal(s.shake, 0)
    for (let k = 0; k < s.frames; k++, count++) {
      const t = s.start + k * s.rate / 24
      stage(s, t)
      assert.ok(aim(cam, s, t, place) > 0)
      const [lead, trail] = jets
      assert.ok(lead.root.position.distanceTo(trail.root.position) >= 29.99)
      if (prev) {
        assert.ok(lead.travel > prev.travel)
        assert.ok(lead.root.position.distanceTo(prev.p) < .16)
      }
      prev = { travel: lead.travel, p: lead.root.position.clone() }
    }
  }
  assert.equal(count, 864)
  stage(shots[0], shots[0].start)
  assert.equal(jets[0].root.position.x, 82)
  stage(null)
  assert.ok(jets.every(j => !j.root.visible))
})
