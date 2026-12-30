import test from 'node:test'
import assert from 'node:assert/strict'
import { percentile, summary, software, drift, medians } from '../apps/experience/bench/stats.js'

const samples = (intervals) => ({ intervals, cpu: [4, 6], gpu: [], calls: [300, 300], triangles: [2e6, 2e6] })

test('percentiles lie between the nearest samples', () => {
  assert.equal(percentile([], 0.5), null)
  assert.equal(percentile([30, 10, 20], 0.5), 20)
  assert.equal(percentile([10, 20], 0.5), 15)
  assert.equal(percentile([10, 20, 30], 1), 30)
})

test('a scenario meets its target only with median and 95th percentile', () => {
  const fast = summary(samples(Array(100).fill(16.7)))
  assert.deepEqual([fast.fps, fast.ms.median, fast.over100, fast.meets, fast.gpu], [59.9, 16.7, 0, true, null])
  assert.equal(summary(samples(Array(100).fill(38))).meets, false)
  assert.equal(summary(samples(Array(100).fill(38)), 'film').meets, true)
  const jumpy = summary(samples([...Array(90).fill(16), ...Array(10).fill(120)]))
  assert.deepEqual([jumpy.meets, jumpy.over100], [false, 10])
  assert.equal(summary(samples([])).meets, false)
})

test('software drawing and drift are seen', () => {
  assert.ok(software('ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)'))
  assert.ok(software('Microsoft Basic Render Driver'))
  assert.ok(!software('ANGLE (Intel, Intel(R) UHD Graphics Direct3D11 vs_5_0 ps_5_0, D3D11)'))
  assert.equal(drift({ ms: { median: 20 } }, { ms: { median: 23 } }), 15)
  assert.equal(drift(undefined, undefined), null)
})

test('each part of the picture has its middle time', () => {
  assert.equal(medians([]), null)
  assert.deepEqual(medians([{ sea: 10, ship: 4 }, { sea: 12, ship: 5, lens: 1 }, { sea: 30, ship: 6 }]), { sea: 12, ship: 5, lens: 0 })
})
