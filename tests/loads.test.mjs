// Who carries what: Ocean/loads.js against the recorded day.
import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { armed, errands, FIRST, load, SECOND, share, still, waves } from '../Ocean/loads.js'

const day = JSON.parse(readFileSync(new URL('../apps/deck/Day.json', import.meta.url))),
  plan = waves(day.flights),
  at = (id, t) => load(id, t, { flights: day.flights, rides: day.rides, plan })

test('the deck that stands still is the one before the first wave', () => {
  assert.deepEqual(plan.map((w) => [...w.jets].sort()), [FIRST, SECOND])
  for (const id of [...FIRST, ...SECOND]) assert.equal(still(id), at(id, day.zero - 20).kind, id)
})
test('eight aircraft: four, two and two, neighbours alike', () => {
  assert.deepEqual([...share(['8', '7', '6', '5', '4', '3', '2', '1']).values()], ['gbu12', 'gbu12', 'gbu12', 'gbu12', 'gbu38', 'gbu38', 'air', 'air'])
  for (const n of [1, 2, 3, 4, 5, 10, 16]) assert.equal(share(Array.from({ length: n }, (_, i) => String(200 + i))).size, n)
})
test('everybody launches armed, bombs do not come back, nothing goes below deck armed', () => {
  for (const f of day.flights) {
    if (f.key === 'launch') for (const s of [-1200, 0, 60]) assert.ok(armed(at(f.jet, f.at + s).kind), f.jet)
    if (f.key === 'landing') assert.ok(['spent', 'air'].includes(at(f.jet, f.at).kind), f.jet)
  }
  for (const r of day.rides) assert.equal(at(r.down, r.t0).kind, 'bare')
})
test('carts wait beside aircraft of the next wave with the same bombs, and leave before the engines start', () => {
  const [, second] = plan
  for (const e of errands(day.zero, plan)) {
    assert.equal(second.loads.get(e.to), e.kind)
    assert.equal(at(e.to, day.zero).kind, 'clean')
  }
  assert.equal(new Set(errands(day.zero, plan).map((e) => e.to)).size, 3)
  assert.ok(errands(second.from - 1300, plan).every((e) => !e.to && !e.full))
  assert.ok(errands(second.last + 3600, plan).every((e) => !e.to && e.full))
})
