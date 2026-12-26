// The handler runs flight plans by itself, by the rulebook. deckcheck.mjs looks at every
// finished run from the outside: contact, wheels on deck, raised deflectors, a clear deck
// for every landing, open lifts, the order of the waves and the numbers of the rulebook.
import fs from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { deck } from '../tools/deck-bundle.mjs'
import { inspect } from './deckcheck.mjs'
import { file, record } from '../tools/deck-day.mjs'

const D = await deck(),
  { map, LIMITS, RULES, PRESETS } = D

function run(options, launches) {
  const h = D.createHandler(map, options)
  let n = 0
  while (h.next()) assert.ok(n++ < 5000, 'the handler never ends')
  const r = h.report()
  assert.equal(r.fault, '')
  assert.deepEqual([r.launched, r.landed, r.askew], [launches, launches, []])
  assert.deepEqual(inspect(D, h).wrong, [])
  return h
}

test('one wave with an E-2D and the rescue helicopter', () => {
  const h = run({ waves: [{ F18F: 4, E2D: 1 }], rescue: true }, 5)
  assert.equal(h.report().rescue, 'done')
  assert.equal(h.launches.filter((l) => l.jet === '600').length, 1)
})

test('two waves: the second launches before the first lands, at night', () => {
  const h = run({ waves: [4, 4], preset: 'night' }, 8)
  assert.ok(h.world.limits.apart === PRESETS.night.limits.apart)
})

test('a broken aircraft goes down by lift and a ready one comes up', () => {
  const h = run({ waves: [4], exchange: 1 }, 4),
    [ride] = h.rides
  assert.equal(h.rides.length, 1)
  assert.equal(h.live.who(ride.down).where, 'hangar')
  assert.ok(h.onSpot(h.live.who(ride.up)))
  // The aircraft and the platform under it move as one, also between two rows of the recording.
  const rows = h.values().lifts[map.lifts.findIndex((l) => l.id === ride.lift)],
    depth = (t) => ((i) => rows[i][1] + ((rows[i + 1][1] - rows[i][1]) * (t - rows[i][0])) / (rows[i + 1][0] - rows[i][0]))(rows.findLastIndex((r, i) => r[0] <= t && i < rows.length - 1))
  for (const [id, from] of [[ride.down, ride.t0 + 5], [ride.up, ride.t1 - 15]])
    for (let s = 0; s < 15; s += 0.1) assert.ok(Math.abs(h.live.who(id).at(from + s).y + depth(from + s)) < 0.03, `${id} leaves the lift at ${s.toFixed(1)} s`)
})

test('another rulebook gives another wave, and it is kept', () => {
  const h = run({ aircraft: 4, off: ['bow_and_waist', 'free_a_catapult'], limits: { apart: 70, land: 80 } }, 4)
  h.launches.slice(1).forEach((l, i) => assert.ok(l.fire - h.launches[i].fire >= 69.9))
})

test('the same plan gives the same day, and the viewer plays it', async () => {
  assert.ok(fs.readFileSync(file, 'utf8') === (await record(D)), 'Day.json is old. Run node tools/deck-day.mjs')
})

test('the check itself finds what is wrong', () => {
  const h = D.createHandler(map, { waves: [4] })
  while (h.next());
  assert.deepEqual(inspect(D, h).wrong, [])
  // Somebody left an aircraft in the landing area, and two launches were too close.
  const a = h.live.who('200')
  Object.assign(a.first, { x: 120, z: -11 })
  h.launches[1].fire -= 30
  const { wrong } = inspect(D, h)
  assert.ok(wrong.some((w) => /200/.test(w)) && wrong.some((w) => /too close/.test(w)), wrong.join(' | '))
})

test('the rulebook is complete', () => {
  for (const r of RULES) {
    assert.ok(r.id && r.text && ['must', 'prefer', 'after'].includes(r.kind) && 'PME'.includes(r.grade), r.id)
    assert.ok(['start', 'catapult', 'onto', 'fire', 'launch', 'land', 'rescue', 'park', 'tow', 'drive', 'lift'].includes(r.on), r.id)
  }
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length)
  for (const [id, l] of Object.entries(LIMITS)) assert.ok(l.value > 0 && l.text && 'PME'.includes(l.grade), id)
  for (const [id, p] of Object.entries(PRESETS)) for (const k in p.limits) assert.ok(LIMITS[k], `${id}: ${k}`)
})
