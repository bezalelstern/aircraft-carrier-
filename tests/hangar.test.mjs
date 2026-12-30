// The exchange of two aircraft below deck, from the outside: nothing touches the frame of the
// opening, a wall or another aircraft, everything stays on the hangar deck, and nobody jumps.
import test from 'node:test'
import assert from 'node:assert/strict'
import { deck } from '../tools/deck-bundle.mjs'

const D = await deck(),
  { map, HANGAR } = D,
  hangar = D.createHangar(map),
  DOWN = 20 // horn and ride

// Ship round F05: free width, ends, and the clear width of an opening.
const WALL = 13.7,
  ENDS = [40, 222],
  POST = 9.35
function look(rides, from, to) {
  const wrong = new Map(),
    say = (what, t) => wrong.has(what) || wrong.set(what, Math.round(t * 10) / 10),
    was = new Map()
  for (let t = from; t < to; t += 0.25) {
    const { jets, tugs } = hangar.scene(rides, t),
      solid = []
    for (const l of map.lifts) {
      const u = (l.min[0] + l.max[0]) / 2,
        s = Math.sign(l.min[1] + l.max[1])
      for (const e of [-1, 1]) solid.push({ id: 'the frame of ' + l.id, boxes: [{ x: u + e * (POST + 2), z: s * 16.4, c: 1, s: 0, a: 2, b: 4.1 }] })
    }
    const things = [
      ...jets.map((p) => ({ id: p.id, p, boxes: D.fine(p) })),
      ...tugs.map((p) => ({ id: 'tractor ' + p.id, p, load: p.load, boxes: [D.box(p.x, p.z, p.heading, -1.9, D.TUG.front, D.TUG.half)] })),
    ]
    assert.equal(new Set(things.map((q) => q.id)).size, things.length, 'one of each')
    things.forEach((q, i) => {
      for (const o of [...solid, ...things.slice(i + 1)]) if (o.load !== q.id && D.meet(q.boxes, o.boxes)) say(`${q.id} touches ${o.id}`, t)
      // Inside the walls, or in an opening, or on a platform.
      for (const b of q.boxes)
        for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
          const x = b.x + b.c * b.a * i + b.s * b.b * j,
            z = b.z - b.s * b.a * i + b.c * b.b * j,
            open = map.lifts.some((l) => Math.sign(l.min[1] + l.max[1]) === Math.sign(z) && Math.abs(x - (l.min[0] + l.max[0]) / 2) < 12)
          if ((Math.abs(z) > WALL && !open) || x < ENDS[0] || x > ENDS[1]) say(`${q.id} in a wall`, t)
        }
      const p = was.get(q.id)
      if (p) {
        if (Math.hypot(p.x - q.p.x, p.z - q.p.z) > 0.75) say(`${q.id} jumps`, t)
        if (Math.abs(Math.atan2(Math.sin(p.heading - q.p.heading), Math.cos(p.heading - q.p.heading))) > 0.22) say(`${q.id} turns in a snap`, t)
      }
      was.set(q.id, q.p)
    })
    // A tractor that tows holds the nose wheels: 2.2 m behind its middle, 5.8 m or so ahead of the main wheels.
    for (const p of jets.filter((q) => q.state === 'towed' || q.state === 'pushed')) {
      const q = tugs.find((o) => o.load === p.id),
        gap = Math.hypot(q.x - Math.cos(q.heading) * 2.2 - p.x, q.z + Math.sin(q.heading) * 2.2 - p.z)
      if (Math.abs(gap - 5.8) > 0.02) say('a nose wheel is loose', t)
    }
  }
  return [...wrong]
}

test('every place that the choreography knows', () => {
  const ride = (l, down, up, t0) => ({ lift: map.lifts[l].id, down, up, t0, t1: t0 + 5 + 15 + 300 + 5 + 15 })
  assert.deepEqual(look([ride(0, '205', '230', 0), ride(1, '223', '231', 40), ride(2, '210', '236', 100), ride(1, '207', '235', 700)], -10, 1500), [])
})
test('there is time for it while the lift is down', () => {
  assert.ok(HANGAR.chained < D.LIMITS.hangar.value, `${HANGAR.chained} s of ${D.LIMITS.hangar.value}`)
})
