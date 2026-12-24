// node --test tests/promote.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const script = fileURLToPath(new URL('../tools/promote.mjs', import.meta.url))
const start = `{
  "experience": "I02",
  "ship": "E02", "equipment": "Q01", "aircraft": "G06", "airwing": "W01",
  "standaloneSimulation": {"ship":"D18","aircraft":"G05"}
}
`
function glb(extra = 0) {
  const b = Buffer.alloc(20 + extra)
  b.write('glTF')
  b.writeUInt32LE(2, 4)
  b.writeUInt32LE(b.length, 8)
  return b
}
function repo(files) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'promote-'))
  const put = (p, data) => {
    fs.mkdirSync(path.dirname(path.join(root, p)), { recursive: true })
    fs.writeFileSync(path.join(root, p), data)
  }
  put('tools/promote.mjs', fs.readFileSync(script))
  put('config/versions.json', start)
  for (const d of ['Web', 'Aircraft/F18F/Web', 'Aircraft/AirWing/Web']) fs.mkdirSync(path.join(root, d), { recursive: true })
  for (const [p, data] of Object.entries(files)) put(p, data)
  return {
    run: (...args) => execFileSync('node', [path.join(root, 'tools/promote.mjs'), ...args], { stdio: 'pipe' }).toString(),
    config: () => fs.readFileSync(path.join(root, 'config/versions.json'), 'utf8'),
  }
}

test('takes the newest whole export and keeps the rest of the file', () => {
  const r = repo({ 'Web/Ford-E03-web.glb': glb(), 'Web/Ford-F01-web.glb': glb(), 'Web/Ford-D18-web.glb': glb() })
  r.run()
  assert.equal(r.config(), start.replace('"ship": "E02"', '"ship": "F01"'))
})

test('needs both aircraft files and skips a broken export', () => {
  const r = repo({
    'Aircraft/F18F/Web/F18F-G07-web.glb': glb(),
    'Web/Ford-E03-web.glb': 'version https://git-lfs.github.com/spec/v1',
    'Web/Ford-Equipment-Q02-web.glb': glb(8).subarray(0, 22),
  })
  r.run()
  assert.equal(r.config(), start)
})

test('--check does not write', () => {
  const r = repo({ 'Aircraft/AirWing/Web/AirWing-W02-web.glb': glb(),
    'Aircraft/AirWing/Web/E2D-W02-Geometry-web.glb': glb(),
    'Aircraft/AirWing/Web/MH60R-W02-Geometry-web.glb': glb(),
    'Aircraft/AirWing/Web/MH60S-W02-Geometry-web.glb': glb(),
  })
  assert.match(r.run('--check'), /airwing W01 -> W02/)
  assert.equal(r.config(), start)
})
