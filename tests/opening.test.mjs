// The clips of the opening match, played by the rig of the viewer without a browser: every row is there,
// boots and knees stay on their marks, nothing goes into the deck and no joint jumps.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { createRig } from '../Crew/Web/rig.js'

const at = (f) => new URL('../Crew/Web/' + f, import.meta.url), json = (f) => JSON.parse(readFileSync(at(f))), base = json('Crew-Motion.json'), more = json('Crew-Opening.json')
const bins = ['Crew-Motion.bin', 'Crew-Opening.bin'].map((f) => readFileSync(at(f))), all = Buffer.concat(bins)
// The two libraries in one, as a loader can do it: the new clips start after the last row of the old ones. A clip with
// `mirror` has no rows, they are made here from those of the other side. `whole` plays a loop with its way in and out.
const side = base.bones.map((b) => base.bones.indexOf(b.replace(/_[lr]$/, (s) => (s === '_l' ? '_r' : '_l')))), ROW = (base.bones.length + 1) * 4, clips = { ...base.clips }, chunks = [new Int16Array(all.buffer.slice(all.byteOffset, all.byteOffset + all.length))]
let rows = base.frames + more.frames
const span = (c) => (c.wayIn ? { start: c.wayIn.start, frames: c.wayIn.frames + c.frames + c.wayOut.frames, once: true } : { start: c.start, frames: c.frames })
for (const [n, c] of Object.entries(more.clips)) if (!c.mirror) { clips[n] = { ...c, start: c.start + base.frames }; if (c.wayIn) clips[n + ' whole'] = { ...span(c), start: span(c).start + base.frames } }
for (const [n, c] of Object.entries(more.clips)) if (c.mirror) {
  const from = more.clips[c.mirror], s = span(from), out = new Int16Array(s.frames * ROW)
  for (let f = 0; f < s.frames; f++) for (let b = 0; b <= side.length; b++) {
    const at_ = (base.frames + s.start + f) * ROW, a = at_ + (b < side.length ? side[b] : b) * 4, k = f * ROW + b * 4, sign = b < side.length ? [1, -1, -1, 1] : [-1, 1, 1, 1]
    for (let i = 0; i < 4; i++) out[k + i] = chunks[0][a + i] * sign[i]
  }
  const move = rows - s.start, { mirror, ...own } = c; clips[n] = { ...from, ...own, start: from.start + move, ...(from.path && { path: from.path.map(([x, z, a]) => [-x, z, -a]) }) }
  if (from.wayIn) clips[n + ' whole'] = { ...s, start: rows }
  chunks.push(out); rows += s.frames
}
const data = new Int16Array(rows * ROW); chunks.reduce((at_, c) => (data.set(c, at_), at_ + c.length), 0)
const info = { ...base, frames: rows, clips }
const rig = createRig(info, data.buffer, 1), far = (a, b) => Math.hypot(...a.map((x, i) => x - b[i]))

// The near mesh, read straight from the file.
const glb = readFileSync(at('Crew-C01-web.glb')), size = glb.readUInt32LE(12), doc = JSON.parse(glb.subarray(20, 20 + size)), part = doc.meshes.find((m) => m.name.startsWith('Crew_Near')).primitives[0].attributes
function read(i) {
  const a = doc.accessors[i], v = doc.bufferViews[a.bufferView], k = { VEC2: 2, VEC3: 3, VEC4: 4 }[a.type], A = { 5121: Uint8Array, 5123: Uint16Array, 5126: Float32Array }[a.componentType]
  const from = glb.byteOffset + 28 + size + (v.byteOffset ?? 0) + (a.byteOffset ?? 0), array = new A(glb.buffer.slice(from, from + a.count * k * A.BYTES_PER_ELEMENT)), get = (n, j) => array[n * k + j]
  return { count: a.count, getComponent: get, getX: (n) => get(n, 0), getY: (n) => get(n, 1), getZ: (n) => get(n, 2) }
}
const position = read(part.POSITION), joint = read(part.JOINTS_0), share = read(part.WEIGHTS_0), gear = read(part.TEXCOORD_1)
rig.bindSoles({ attributes: { position, joint, share, gear } })
const boots = [[], []], low = []
for (let v = 0; v < position.count; v++) if (gear.getX(v) < .5) { if (position.getY(v) < .169 && Math.abs(position.getX(v)) < .3) boots[Number(position.getX(v) < 0)].push(v); if (v % 3 === 0) low.push(v) }
function skin(v) {
  const p = [0, 0, 0], r = [position.getX(v), position.getY(v), position.getZ(v)]
  for (let i = 0; i < 4; i++) { const s = share.getComponent(v, i), o = joint.getComponent(v, i) * 12; if (s) for (let k = 0; k < 3; k++) p[k] += s * (rig.out[o + k * 4] * r[0] + rig.out[o + k * 4 + 1] * r[1] + rig.out[o + k * 4 + 2] * r[2] + rig.out[o + k * 4 + 3]) }
  return p
}
/** Where the scene has to put the person, in the seconds of the clip file. */
function place(c, t) {
  if (c.speed) return [0, c.speed * t, 0]
  if (!c.path) return [0, 0, 0]
  const f = Math.min(c.frames - 1, Math.max(0, t * info.fps)), i = Math.min(c.frames - 2, Math.floor(f)); return c.path[i].map((x, k) => x + (c.path[i + 1][k] - x) * (f - i))
}

test('the opening file has one row for every frame and the skeleton of the crew', () => {
  assert.equal(bins[1].length, more.frames * (info.bones.length + 1) * 8)
  assert.equal(Object.values(more.clips).reduce((s, c) => s + (c.mirror ? 0 : span(c).frames), 0), more.frames)
  for (const k of ['fps', 'bones', 'above', 'rest']) assert.deepEqual(more[k], base[k])
  for (const n of Object.keys(more.clips)) assert.ok(!(n in base.clips), n + ' exists already')
})

const row = (f, b) => [...data.subarray(f * ROW + b * 4, f * ROW + b * 4 + 4)].map((x) => x / 32767), angle = (f, g) => Math.max(...info.bones.map((_, b) => 2 * Math.acos(Math.min(1, Math.abs(row(f, b).reduce((s, x, k) => s + x * row(g, b)[k], 0)))))) * 180 / Math.PI
const own = Object.entries(clips).filter(([n]) => !(n in base.clips))

test('clips begin and end in a pose that everybody can be in', () => {
  const rest = { stand: clips.kneelDown.start, kneel: clips.kneelSweep.start, kneelR: clips.kneelSweepR.start }, wait = base.clips.wait.start
  for (const b of ['foot_l', 'foot_r']) { const p = [wait, rest.stand].map((f) => { rig.solve(0, { clip: f === wait ? 'wait' : 'kneelDown', time: 0, airborne: true }); return rig.joint(info.bones.indexOf(b)) }); assert.ok(Math.hypot(p[0][0] - p[1][0], p[0][2] - p[1][2]) < .03, b + ' stands elsewhere than in wait') }
  for (const [n, c] of own) if (!n.endsWith(' whole') && !c.overlay) {
    const a = c.wayIn && !n.endsWith('R') ? clips[n + ' whole'] : c.wayIn ? clips[n + ' whole'] : c
    if (rest[c.in] !== undefined) assert.ok(angle(a.start, rest[c.in]) < 1.5, `${n} does not begin in ${c.in}: ${angle(a.start, rest[c.in]).toFixed(1)} degrees`)
    if (rest[c.out] !== undefined) assert.ok(angle(a.start + a.frames - 1, rest[c.out]) < 1.5, `${n} does not end in ${c.out}: ${angle(a.start + a.frames - 1, rest[c.out]).toFixed(1)} degrees`)
  }
})

test('a hold can be repeated', () => {
  for (const [n, c] of own) if (c.hold) { const [a, b] = c.hold.map((s) => c.start + Math.round((s + c.zero) * info.fps)); assert.ok(b - a > 20 && angle(a, b) < 1.5, `${n}: ${angle(a, b).toFixed(1)} degrees between the ends of the hold`) }
})

// Its hold covers the whole shot. When the keys behind the start of the hold were lost once, the arm stood still and nothing else failed.
for (const [name, s] of [['kneelThumbSwing', 'r'], ['kneelThumbSwingR', 'l']]) test(name + ' drops the arm three times', () => {
  const c = clips[name]; let down = false, drops = 0, low = 0, high = -90
  for (let t = 0; t <= c.length + 1e-9; t += 1 / 60) {
    rig.solve(0, { clip: name, time: c.zero + t, airborne: true })
    const [a, h] = ['upperarm_', 'hand_'].map((b) => rig.joint(info.bones.indexOf(b + s)).slice()), level = Math.asin((h[1] - a[1]) / far(a, h)) * 180 / Math.PI
    low = Math.min(low, level); high = Math.max(high, level)
    if (!down && level < -30) { down = true; drops++ } else if (down && level > -10) down = false
  }
  assert.equal(drops, 3, `${drops} drops, between ${low.toFixed(0)} and ${high.toFixed(0)} degrees`)
})

for (const [name, c] of own) if (!c.overlay) test(name, () => {
  const T = c.frames / info.fps, H = 1 / 60, run = [[0, 0], [0, 0]], end = c.loop ? T : (c.frames - 1) / info.fps; let last, deepest = 0, slid = 0, before = []
  for (let t = 0; t <= end + 1e-9; t += H) {
    rig.solve(0, { clip: name, time: t, airborne: true })   // the clip has its own footing, so the rig must not add another
    const [x, z, turn] = place(c, t), w = Math.cos(turn * Math.PI / 180), s = Math.sin(turn * Math.PI / 180), world = (p) => [x + w * p[0] + s * p[2], p[1], z - s * p[0] + w * p[2]]
    if (Math.round(t / H) % 4 === 0) for (const v of low) deepest = Math.min(deepest, skin(v)[1])
    const now = boots.map((l) => l.map((v) => world(skin(v))))
    if (last) now.forEach((list, i) => {
      const a = Math.min(...last[i].map((p) => p[1])), b = Math.min(...list.map((p) => p[1]))
      if (a > .006 || b > .006) { run[i] = [0, 0]; return }
      const d = list.map((p, k) => [p, last[i][k]]).filter(([p, q]) => p[1] < b + .005 && q[1] < a + .005).map(([p, q]) => [p[0] - q[0], p[2] - q[2]])
      if (d.length < 3) return
      for (const k of [0, 1]) run[i][k] += d.map((q) => q[k]).sort((p, q) => p - q)[d.length >> 1]
      slid = Math.max(slid, Math.hypot(...run[i]))
    })
    last = now
    const joints = info.bones.map((_, b) => world(rig.joint(b)))
    if (before.length > 1) { const [p, q] = before; joints.forEach((j, b) => { const a = Math.hypot(...j.map((v, k) => v - 2 * q[b][k] + p[b][k])); assert.ok(a < (/^(hand|index|middle|ring|pinky|thumb)/.test(info.bones[b]) ? .06 : c.speed > 3 ? .075 : .05), `${info.bones[b]} jumps by ${(a * 1000).toFixed(0)} mm at ${t.toFixed(2)} s`) }) }
    before = [...before.slice(-1), joints]
  }
  assert.ok(deepest > -.01, `${(deepest * -1000).toFixed(1)} mm into the deck`)
  assert.ok(slid < .01, `a boot slid ${(slid * 1000).toFixed(1)} mm`)
  if (c.loop) info.bones.forEach((bone, b) => {
    const at_ = (f) => row(c.start + (f + c.frames) % c.frames, b), turn = (f) => 2 * Math.acos(Math.min(1, Math.abs(at_(f).reduce((s, x, k) => s + x * at_(f + 1)[k], 0))))
    assert.ok(turn(-1) < Math.max(.12, 1.5 * Math.max(turn(-2), turn(0))), bone + ' jumps where the loop closes')
  })
})

// An overlay turns only spine, neck and head of whatever clip runs below it, and never jumps.
for (const [name, c] of own) if (c.overlay) test(name + ' is an overlay', () => {
  let most = 0
  info.bones.forEach((bone, b) => { for (let f = c.start; f < c.start + c.frames; f++) { if (!/^(spine|neck|head)/.test(bone)) assert.ok(Math.abs(row(f, b)[3]) > .9999, bone); if (f > c.start) most = Math.max(most, 2 * Math.acos(Math.min(1, Math.abs(row(f, b).reduce((s, x, k) => s + x * row(f - 1, b)[k], 0))))) } })
  assert.ok(most > .003 && most < .2, `${(most * 57.3).toFixed(1)} degrees in one frame`)
})
