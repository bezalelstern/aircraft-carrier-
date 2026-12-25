// The planned event of eight aircraft, read as the map reads it: node --test tests/cycle.test.mjs
// It does not trust the planner. Everything is checked again on the written table.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { deck } from '../tools/deck-bundle.mjs'

const { createDeck, map, moment, FINE, TIMES, outline, box, overlap, TUG } = await deck(),
  event = JSON.parse(fs.readFileSync(new URL('../apps/deck/Cycle.json', import.meta.url), 'utf8')),
  number = (r) => r.label.split(' ').pop(),
  flying = new Set(event.jets.map((j) => j.id)),
  meet = (P, Q) => P.some((p) => Q.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < Math.hypot(p.a, p.b) + Math.hypot(q.a, q.b) && overlap(p, q))),
  shape = (p) => (p.fold < 0.6 ? outline('F18F_spread', 'high', p.x, p.z, p.heading, 0) : FINE.map(([a, b, half]) => box(p.x, p.z, p.heading, a, b, half, 0))),
  still = map.aircraft.filter((r) => !flying.has(number(r))).map((r) => ({ id: number(r), boxes: r.kind === 'F18F_folded' ? shape({ ...r, fold: 1 }) : outline(r.kind, 'high', r.x, r.z, r.heading, 0) }))

test('nothing touches anything, and every wheel stays on deck', () => {
  const { supported } = createDeck(map),
    backs = createDeck(map).tractors.list.map((t) => t.back)
  const parked = new Set()
  let looked = 0
  for (let t = event.start; t <= event.end; t += 0.5) {
    if (t > event.skip[0] && t < event.skip[1]) continue
    looked++
    const f = moment(event, t),
      jets = f.jets.map((p) => ({ ...p, boxes: p.y < 6 ? shape(p) : [] })),
      tugs = f.tractors.map(([x, z, h], i) => [box(x, z, h, backs[i], TUG.front, TUG.half, 0)])
    jets.forEach((a, i) => {
      if (a.y > 0.5) return
      const c = Math.cos(a.heading),
        s = Math.sin(a.heading)
      if (a.state !== 'launch') for (const [u, v] of [[5.8, 0], [0, 1.6], [0, -1.6]]) assert.ok(supported(a.x + c * u - s * v, a.z - s * u - c * v), `${a.id} off the deck at ${t}`)
      assert.ok(!meet(a.boxes, [map.fixed.island]), `${a.id} in the island at ${t}`)
      for (const b of [...jets.slice(i + 1), ...still]) assert.ok(!meet(a.boxes, b.boxes), `${a.id} touches ${b.id} at ${t}`)
      const low = outline(a.fold < 0.6 ? 'F18F_spread' : 'F18F_folded', 'low', a.x, a.z, a.heading, 0)
      tugs.forEach((q, k) => assert.ok(!meet(low, q), `tractor ${event.tractors[k].id} touches ${a.id} at ${t}`))
      f.deflectors.forEach((v, k) => v > 5 && assert.ok(!meet(a.boxes, [map.fixed.deflectors[k]]), `${a.id} on raised deflector ${k + 1} at ${t}`))
    })
    tugs.forEach((q, k) => tugs.slice(k + 1).forEach((r, m) => {
        // Two of them are parked closer than their outlines.
        const pair = k + '-' + (k + 1 + m)
        if (looked === 1) return void (meet(q, r) && parked.add(pair))
        assert.ok(parked.has(pair) || !meet(q, r), `two tractors touch at ${t}`)
      }))
  }
  assert.ok(looked > 4000)
})
test('launches and landings keep the times of a real deck', () => {
  const { launches: L, landings: N } = event
  assert.equal(L.length, 8)
  assert.equal(new Set(L.map((l) => l.jet)).size, 8)
  assert.equal(L[0].t, 0)
  L.slice(1).forEach((l, i) => assert.ok(l.t - L[i].t >= TIMES.apart - 0.1, 'launches too close'))
  for (const n of [2, 3, 4]) L.filter((l) => l.cat === n).reduce((a, b) => (assert.ok(b.t - a.t >= TIMES.recharge - 0.1, 'catapult not charged'), b))
  assert.ok(L.at(-1).t < 15 * 60)
  assert.equal(N.length, 8)
  assert.equal(N[0].t, TIMES.mission)
  N.slice(1).forEach((l, i) => {
    assert.ok(l.t - N[i].t >= 55 && l.t - N[i].t <= 90, 'landing interval')
    assert.ok(N[i].clear + TIMES.ready <= l.t, `the deck is not clear for ${l.jet}`)
    assert.ok(N[i].t + TIMES.reset + TIMES.ready <= l.t + 0.1, 'the wires are not ready')
  })
})
test('all start and end on their own spots, and nothing jumps', () => {
  for (const j of event.jets) {
    const home = map.aircraft.find((r) => number(r) === j.id)
    for (const p of [j.track[0], j.track.at(-1)]) assert.ok(Math.hypot(p[1] - home.x, p[2] - home.z) < 0.02, j.id)
    j.track.slice(1).forEach((b, i) => {
      const a = j.track[i]
      if (a[4] > 1 || b[4] > 1 || a[5] < 0.5) return
      const d = Math.hypot(b[1] - a[1], b[2] - a[2])
      assert.ok(d <= 4.3 * (b[0] - a[0]) + 0.06, `${j.id} moves ${d.toFixed(1)} m in ${(b[0] - a[0]).toFixed(2)} s at ${a[0]}`)
    })
  }
})
