// The handler runs waves by itself, by the rulebook. Everything is looked at again here,
// from the movements alone: contact, wheels on deck, raised deflectors, a clear deck for
// every landing, and the numbers of the rulebook.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deck } from '../tools/deck-bundle.mjs'

const D = await deck(),
  { map, meet, box, LIMITS, RULES } = D

function run(options) {
  const h = D.createHandler(map, options)
  let n = 0
  while (h.next()) assert.ok(n++ < 2000, 'the handler never ends')
  return h
}
function check(h, wanted) {
  const { launches: L, landings: N, live } = h,
    { limits } = h.world,
    r = h.report()
  assert.equal(r.fault, '')
  assert.deepEqual([r.launched, r.landed, r.askew], [wanted, wanted, []])
  // The numbers.
  L.slice(1).forEach((l, i) => assert.ok(l.fire - L[i].fire >= limits.apart - 0.1, 'launches too close'))
  for (const c of [1, 2, 3, 4]) L.filter((l) => l.cat === c).reduce((a, b) => (assert.ok(b.fire - a.fire >= limits.recharge - 0.1, 'catapult not charged'), b), { fire: -1e9 })
  assert.ok(N[0].td - L[0].fire >= limits.mission - 0.1)
  N.slice(1).forEach((l, i) => {
    assert.ok(l.td - N[i].td >= limits.land - 0.1, 'landings too close')
    assert.ok(l.td - Math.max(N[i].clear, N[i].td + limits.reset) >= limits.ready - 0.1, 'the deck is not ready')
  })
  // Every spot is taken again.
  for (const s of h.spots) assert.equal(live.actors.filter((a) => a.kind === 'F18F_folded' && Math.hypot(a.last().x - s.x, a.last().z - s.z) < 0.4).length, 1, 'spot ' + s.id)
  // The movements.
  const { p, a } = map.recovery,
    strip = [box(p.x, p.z, a, -55, 125, 10)],
    actors = live.actors.filter((q) => q.kind !== 'closing'),
    pairs = new Set() // tractors that are parked closer than their outlines
  for (const q of actors) for (const w of actors) if (q !== w && meet(q.shape(q.first, true), w.shape(w.first, true))) pairs.add(q.id + w.id)
  for (let t = 0; t < r.end; t += 0.5) {
    if (t > L.at(-1).fire + 60 && t < N[0].td - 60) continue
    const now = actors.map((q) => ({ q, p: q.at(t) })).filter((w) => !w.p.gone && !(w.p.y > 3)),
      say = `at ${(t - h.firstLaunch).toFixed(1)}`
    now.forEach(({ q, p }, i) => {
      if (q.kind === 'F18F_folded') {
        const shape = q.shape(p, false),
          c = Math.cos(p.heading),
          s = Math.sin(p.heading)
        assert.ok(!meet(shape, [map.fixed.island]), `${q.id} in the island ${say}`)
        if (p.state !== 'launch') for (const [u, v] of [[5.8, 0], [0, 1.6], [0, -1.6]]) assert.ok(live.deck.supported(p.x + c * u - s * v, p.z - s * u - c * v), `${q.id} off the deck ${say}`)
        for (const l of L) if (t > l.up + 3 && t < l.fire + 6) assert.ok(!meet(shape, [map.fixed.deflectors[l.cat - 1]]), `${q.id} on a raised deflector ${say}`)
        for (const l of N) if (l.jet !== q.id && t > l.td - 12 && t < l.td + 3) assert.ok(!meet(shape, strip), `${q.id} in the landing area ${say}`)
      }
      for (const { q: w, p: o } of now.slice(i + 1)) {
        if (Math.hypot(p.x - o.x, p.z - o.z) > 30 || pairs.has(q.id + w.id)) continue
        const low = q.kind === 'tractor' || w.kind === 'tractor'
        assert.ok(!meet(q.shape(p, false), w.shape(o, false)) || (low && !meet(q.shape(p, true), w.shape(o, true))), `${q.id} touches ${w.id} ${say}`)
      }
    })
  }
}

test('a wave of five: launch, land, park and back to the spots', () => check(run({ aircraft: 5 }), 5))

test('another rulebook gives another wave, and it is kept', () => {
  const h = run({ aircraft: 4, off: ['bow_and_waist', 'free_a_catapult'], limits: { apart: 70, land: 80 } })
  check(h, 4)
})

test('the rulebook is complete', () => {
  for (const r of RULES) {
    assert.ok(r.id && r.text && ['must', 'prefer'].includes(r.kind) && 'PME'.includes(r.grade), r.id)
    assert.ok(['catapult', 'launch', 'land', 'park', 'tow'].includes(r.on), r.id)
  }
  assert.equal(new Set(RULES.map((r) => r.id)).size, RULES.length)
  for (const [id, l] of Object.entries(LIMITS)) assert.ok(l.value > 0 && l.text && 'PME'.includes(l.grade), id)
})
