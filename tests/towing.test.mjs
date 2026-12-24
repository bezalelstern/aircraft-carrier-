// Towing without the renderer: node --test tests/towing.test.mjs (after npm ci --prefix Ocean)
import test from 'node:test'
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { fileURLToPath } from 'node:url'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const root = fileURLToPath(new URL('../', import.meta.url)),
  modules = path.join(root, 'Ocean/node_modules'),
  { build } = createRequire(modules + '/')('esbuild'),
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tow-'))
await build({
  stdin: {
    contents: `export { createTow, LENGTH } from './apps/experience/tow.js'
export { createMap, findRoute } from './apps/experience/route.js'
export { box, overlap } from './apps/experience/obstacles.js'
export * as THREE from 'three'`,
    resolveDir: root,
  },
  bundle: true,
  platform: 'node',
  format: 'esm',
  loader: { '.glb': 'empty' },
  nodePaths: [modules],
  outfile: dir + '/tow.mjs',
})
const { createTow, LENGTH, createMap, findRoute, box, overlap, THREE } = await import(dir + '/tow.mjs')
test.after(() => fs.rmSync(dir, { recursive: true }))

const D = Math.PI / 180,
  REAR = 0.965,
  AXLES = 1.885,
  LOCK = 30 * D,
  NOSE = 5.815
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)) / D

// The same steps as manual() and advance() in tractors.js.
function rig(hook) {
  const links = { obstacles: { hits: () => new Set(), entered: () => '' } },
    tow = createTow({ model: new THREE.Group(), nose: new THREE.Vector3(NOSE, 0.25, 0), links, supported: () => true })
  tow.attach({ spot: 'x', kind: 'F18F_folded', x: 0, z: 0, heading: 0, dy: 0 })
  let t = { hook, steer: 0, v: 0 }
  Object.assign(t, tow.berth(tow.load(), t))
  tow.load().tractor = t
  return {
    tow,
    drive(gas, arrow, seconds) {
      const worst = { hitch: 0, nose: 0, bar: 0, why: '' },
        dt = 0.05
      for (let i = 0; i < seconds / dt; i++) {
        const want = gas * (gas > 0 ? 2 : 1.2)
        t.v += Math.max(-dt, Math.min(dt, want - t.v))
        const lock = tow.turns(t, arrow, t.v || gas, LOCK, AXLES, REAR)
        t.steer += Math.max(-1.5 * dt, Math.min(1.5 * dt, lock - t.steer))
        if (Math.abs(t.v) < 1e-3) continue
        const h = t.heading + ((t.v * dt) / AXLES) * Math.tan(t.steer),
          m = (h + t.heading) / 2,
          next = {
            ...t,
            heading: h,
            x: t.x - Math.cos(t.heading) * REAR + Math.cos(m) * t.v * dt + Math.cos(h) * REAR,
            z: t.z + Math.sin(t.heading) * REAR - Math.sin(m) * t.v * dt - Math.sin(h) * REAR,
          }
        worst.why ||= tow.follow(t, next, t.v)
        t = Object.assign(t, next)
        const a = tow.load(),
          nx = a.x + Math.cos(a.heading) * NOSE,
          nz = a.z - Math.sin(a.heading) * NOSE,
          hx = t.x + Math.cos(t.heading) * hook,
          hz = t.z - Math.sin(t.heading) * hook
        worst.hitch = Math.max(worst.hitch, Math.abs(wrap(t.heading - a.bar)))
        worst.nose = Math.max(worst.nose, Math.abs(tow.steer() / D))
        worst.bar = Math.max(worst.bar, Math.abs(Math.hypot(hx - nx, hz - nz) - LENGTH))
      }
      return { ...worst, heading: tow.load().heading / D, steer: tow.steer() / D }
    },
  }
}

for (const hook of [-1.56, -2.41])
  test(`tow bar holds with the hook at ${hook} m`, () => {
    const r = rig(hook)
    let last = 0
    for (const [gas, arrow, s] of [
      [1, 0, 6], [1, 1, 40], [1, 0, 12], [-1, 0, 20], [-1, 1, 30], [-1, 0, 20],
      [-1, -1, 30], [1, -1, 40], [-1, 0, 25], [1, 1, 5], [-1, -1, 25],
    ]) {
      const d = r.drive(gas, arrow, s)
      assert.equal(d.why, '')
      assert.ok(d.bar < 1e-3, `bar changes length by ${d.bar} m`)
      assert.ok(d.hitch < 72 && d.nose < 68, `folds: hitch ${d.hitch}, nose wheels ${d.nose}`)
      // Forward an arrow turns the nose to its side, in reverse the tail.
      if (arrow && s >= 25) assert.equal(Math.sign(d.heading - last), Math.sign(arrow * gas))
      // Without an arrow the aircraft ends up straight behind the bar.
      if (!arrow && s >= 12) assert.ok(Math.abs(d.steer) < 5, `not straight: ${d.steer}`)
      last = d.heading
    }
  })

test('a route goes around an obstacle and ends in place', () => {
  const wall = box(50, 0, Math.PI / 2, -15, 15, 2),
    blocked = createMap([wall], (x, z) => Math.abs(z) < 30 && x > 0 && x < 100),
    vehicle = { rear: REAR, axles: AXLES, back: -2, front: 1.95, half: 1.05, lock: 25 * D },
    to = { x: 70, z: 5, heading: Math.PI },
    path = findRoute({ x: 30, z: 0, heading: 0 }, to, blocked, vehicle)
  assert.ok(path)
  assert.ok(Math.hypot(path.at(-1).x - to.x, path.at(-1).z - to.z) < 1e-6)
  for (const p of path) assert.ok(!overlap(wall, box(p.x, p.z, p.heading, -1.85, 1.85, 0.9)))
  assert.equal(findRoute({ x: 30, z: 0, heading: 0 }, { ...to, x: 50, z: 0 }, blocked, vehicle), null)
})
