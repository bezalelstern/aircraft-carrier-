import test from 'node:test'
import assert from 'node:assert/strict'
import { flow } from '../apps/dashboard/flow.js'

const review = (id, at, more = {}) => ({ id, title: id.toUpperCase(), branch: 'f/' + id, commit: 'c-' + id, at, status: 'open', ...more })
const has = (...ids) => ids.map((i) => ({ branch: 'f/' + i, commit: 'c-' + i }))
const hits = (...ids) => ids.map((i) => ({ with: i === 'main' ? i : 'f/' + i, files: ['x.js'] }))
const ok = (id, more) => ({ id: 'd-' + id, review: id, commit: 'c-' + id, action: 'approve', at: 1, ...more })
const names = (l) => l.map((r) => r.id)
// 24 December 2026: four rounds on top of each other, and a ship round beside them.
const night = (more = {}) => ({
  reviews: [review('i14', 1), review('i15', 2, { contains: has('i14') }), review('i16', 3, { contains: has('i14', 'i15'), conflicts: hits('f03') }), review('i17', 4, { contains: has('i14', 'i15', 'i16'), conflicts: hits('f03') }), review('f03', 5, { conflicts: hits('i16', 'i17') })],
  decisions: [], merges: [], ...more,
})

test('a chain is one card, and its approval names every round', () => {
  const f = flow(night())
  assert.deepEqual(names(f.pending()), ['i17', 'f03'])
  assert.deepEqual(names(f.chain(night().reviews[3]).covers), ['i14', 'i15', 'i16'])
})
test('the rounds of an approved chain do not come back, those of a returned one do', () => {
  assert.deepEqual(names(flow(night({ decisions: [ok('i17')] })).pending()), ['f03'])
  assert.deepEqual(names(flow(night({ decisions: [ok('i17', { action: 'return' })] })).pending()), ['i16', 'f03'])
})
test('a conflict warns first, waits while the other one merges, then asks for an update', () => {
  let s = night(), f = flow(s)
  assert.equal(f.blocker(s.reviews[4]), null)
  assert.deepEqual(names(f.after(s.reviews[4])), ['i17'])
  assert.deepEqual(names(f.after(s.reviews[3])), ['f03'])
  s = night({ decisions: [ok('i17')] })
  assert.match(flow(s).blocker(s.reviews[4]).why, /Wait for I17/)
  s = night({ decisions: [ok('i17')], merges: [{ id: 'd-i17', step: 'stopped' }] })
  assert.equal(flow(s).blocker(s.reviews[4]), null)
  s = night()
  for (const r of s.reviews.slice(0, 4)) r.status = 'merged'
  assert.equal(flow(s).blocker(s.reviews[4]).update, true)
})
test('an older version inside, main, and a failed check block', () => {
  const s = night()
  s.reviews[1].commit = 'newer'
  assert.match(flow(s).blocker(s.reviews[3]).why, /older version of: I15/)
  const m = { reviews: [review('a', 1, { conflicts: hits('main') }), review('b', 2, { checks: [{ state: 'failed' }] })], decisions: [], merges: [] }
  assert.equal(flow(m).blocker(m.reviews[0]).update, true)
  assert.match(flow(m).blocker(m.reviews[1]).why, /check failed/)
})
test('a round waits for the approved one below it, whatever commit that has by now', () => {
  const s = night({ decisions: [ok('i14')] })
  s.reviews[1].contains = [{ branch: 'f/i14', commit: 'with-main' }]
  assert.match(flow(s).blocker(s.reviews[1]).why, /Wait for I14, which this stands on/)
  assert.deepEqual(names(flow(s).chain(s.reviews[3]).covers), ['i15', 'i16'])
  // A merge that stopped goes along with the next approval.
  assert.deepEqual(names(flow({ ...s, merges: [{ id: 'd-i14', step: 'stopped' }] }).chain(s.reviews[3]).covers), ['i14', 'i15', 'i16'])
  s.reviews[0].status = 'merged'
  assert.equal(flow(s).blocker(s.reviews[1]), null)
})
test('an agent waits for open work on its files', () => {
  const agent = { areas: ['apps/experience/crew.js', 'Crew/'] }
  assert.equal(flow(night()).busy(agent), null)
  const s = night()
  s.reviews[2].paths = ['Crew/Web/crew.glb']
  assert.match(flow(s).busy(agent).why, /Waits for I17/)
  s.reviews.forEach((r) => (r.status = 'merged'))
  assert.equal(flow(s).busy(agent), null)
  assert.match(flow({ ...s, tasks: [{ id: 't', title: 'T', state: 'running', writes: ['Crew'] }] }).busy(agent).why, /task T/)
  assert.equal(flow({ ...s, tasks: [{ id: 't', title: 'T', state: 'done', writes: ['Crew'] }] }).busy(agent), null)
})
