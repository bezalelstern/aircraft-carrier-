// The deck that takes orders: ways that touch nothing, for aircraft, tows and tractors, and
// traffic of many at once. Looked at again here with the real outlines, without the finder.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deck } from '../tools/deck-bundle.mjs'

const D = await deck(),
  { map, meet } = D
const random = (seed) => () => (seed = (seed * 48271) % 2147483647) / 2147483647
const number = (r) => r.label.split(' ').pop()

test('random ways join their ends and touch nothing', () => {
  const d = D.createDeck(map),
    tug = d.tractors.list[0],
    ways = D.createWays({ supported: d.supported, axle: map.axle.x, tug }),
    gone = new Set(['205', '207', '210', '211', '212', '217', '220', '221']),
    box = (x, z, h) => [D.box(x, z, h, tug.back, D.TUG.front, D.TUG.half)],
    things = [
      { id: 'island', high: [map.fixed.island], low: [map.fixed.island] },
      ...map.aircraft.filter((r) => !gone.has(number(r))).map((r) => ({ id: number(r), high: r.kind === 'F18F_folded' ? D.fine(r) : D.outline(r.kind, 'high', r.x, r.z, r.heading, 0), low: D.outline(r.kind, 'low', r.x, r.z, r.heading, 0) })),
      ...d.tractors.list.map((t) => ({ id: t.id, high: box(t.x, t.z, t.heading), low: box(t.x, t.z, t.heading) })),
    ],
    chance = random(11)
  for (const [mode, wanted] of [['taxi', 0.7], ['tow', 0.8], ['drive', 1]]) {
    const place = () => {
      for (;;) {
        const p = { x: 25 + chance() * 290, z: -38 + chance() * 72, heading: chance() * 6.28 }
        if (ways.free(mode, p, things)) return p
      }
    }
    let found = 0
    const N = 25
    for (let i = 0; i < N; i++) {
      const from = place(),
        to = place(),
        way = ways.find(mode, from, to, things)
      if (!way) continue
      found++
      let at = from
      for (const { dir, path } of way.legs) {
        const n = path.n - 1,
          [a, b] = dir > 0 ? [0, n] : [n, 0]
        assert.ok(Math.hypot(path.x[a] - at.x, path.z[a] - at.z) < 0.05, `${mode} ${i}: a gap between two legs`)
        at = { x: path.x[b], z: path.z[b] }
        for (let j = 0; j <= n; j++) {
          const shape = mode === 'drive' ? box(path.x[j], path.z[j], path.heading[j]) : D.fine({ x: path.x[j], z: path.z[j], heading: path.heading[j] }),
            hit = things.find((o) => meet(shape, mode === 'drive' ? o.low : o.high)) || (path.th && things.find((o) => meet(box(path.tx[j], path.tz[j], path.th[j]), o.low)))
          assert.ok(!hit, `${mode} ${i} touches ${hit?.id}`)
        }
      }
      assert.ok(Math.hypot(at.x - to.x, at.z - to.z) < 0.05, `${mode} ${i} ends elsewhere`)
    }
    assert.ok(found >= wanted * N, `${mode}: only ${found} of ${N} found`)
  }
})

test('many at once, sent at random, never touch', () => {
  const live = D.createLive(map),
    jets = live.actors.filter((a) => a.kind === 'F18F_folded'),
    chance = random(7919)
  let sent = 0
  for (let t = 0; t < 420; t++) {
    if (t % 12 === 0 && t < 300) {
      const jet = jets[Math.floor(chance() * jets.length)],
        to = { x: 60 + chance() * 240, z: -30 + chance() * 55 }
      if (jet.end() <= t && live.order(jet.id, to).how) sent++
    }
    const now = live.actors.map((a) => ({ a, p: a.at(t) }))
    for (let i = 0; i < now.length; i++)
      for (let k = i + 1; k < now.length; k++) {
        const [A, B] = [now[i], now[k]]
        if ((A.a.end() < t && B.a.end() < t) || Math.hypot(A.p.x - B.p.x, A.p.z - B.p.z) > 22) continue
        const touch = (low) => meet(A.a.shape(A.p, low), B.a.shape(B.p, low)),
          low = A.a.kind === 'tractor' || B.a.kind === 'tractor'
        assert.ok(!(touch(false) && (!low || touch(true))), `${t} s: ${A.a.id} touches ${B.a.id}`)
      }
    live.step(1)
  }
  assert.ok(sent >= 6, `only ${sent} sent`)
})

test('the page gets the same movements, and hears who is in the way', () => {
  const ask = D.createDesk(map),
    a = ask({ id: '207', to: { x: 200, z: -20 }, clock: 1 }),
    end = a.tracks.find((t) => t.id === '207').parts.at(-1).rows.at(-1)
  assert.equal(a.how, 'taxi')
  assert.ok(Math.hypot(end[0] - 200, end[1] + 20) < 0.1)
  const b = ask({ id: '224', to: { x: 120, z: -15 }, clock: 2 })
  assert.ok(b.why && b.blockers.includes('223'), JSON.stringify(b.blockers))
  assert.deepEqual(ask({ reset: true, clock: 0 }).tracks, [])
})
