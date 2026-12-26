// The people of the living deck, from the outside: nobody inside an aircraft or a tractor, all on
// the deck, clear of the catapults that fire and of the landing area, and nobody jumps. Looks at
// the poses that are drawn (apps/experience/follow.js), not at the plan.
import fs from 'node:fs'
import test from 'node:test'
import assert from 'node:assert/strict'
import { deck } from '../tools/deck-bundle.mjs'

const root = new URL('../', import.meta.url),
  D = await deck(),
  { map } = D,
  info = JSON.parse(fs.readFileSync(new URL('Crew/Web/Crew-Motion.json', root))),
  bin = fs.readFileSync(new URL('Crew/Web/Crew-Motion.bin', root)),
  { deck: ground } = D.createLive(map),
  DT = 0.25

// What the page gets: {tracks, people, flights, zero}. windows: seconds from the first launch.
export function look(day, windows) {
  const rig = D.createRig(info, bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength), 80),
    crew = D.createFollowers({ rig, catapults: map.catapults }),
    body = () => ({ at: { x: 0, y: 0, z: 0, set(x, y, z) { Object.assign(this, { x, y, z }) } }, heading: 0, wide: 1, tall: 1, pace: 1, phase: 3 }),
    all = day.people.map((p) => crew.follower(p, body(), D.chance)),
    first = new Map([...map.aircraft.map((r) => [r.label.split(' ').pop(), r]), ...map.tractors.map((t) => [t.id, t])]),
    movers = new Map([...first].map(([id, r]) => [id, { id, kind: r.kind, first: r, parts: [] }])),
    found = { inside: new Map(), off: new Map(), strip: new Map(), jumps: [], fastest: 0, spin: 0, seen: 0 },
    count = (m, k, t) => m.set(k, [(m.get(k)?.[0] || 0) + DT, m.get(k)?.[1] ?? Math.round(t - day.zero)])
  for (const t of day.tracks) movers.has(t.id) ? movers.get(t.id).parts.push(...t.parts) : movers.set(t.id, { ...t, first: t.first })
  const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
    where = (a, t) => {
      const i = a.parts.findLastIndex((q) => q.t0 <= t)
      if (i < 0) return { x: a.first.x, z: a.first.z, heading: a.first.heading, y: 0, fold: 1, gone: a.first.gone }
      const q = a.parts[i],
        n = q.rows.length - 1,
        u = t >= q.t1 ? n : ((t - q.t0) / (q.t1 - q.t0)) * n,
        k = Math.min(n - 1, Math.floor(u)),
        [b, c, f] = [q.rows[k], q.rows[k + 1], u - k]
      return { x: b[0] + (c[0] - b[0]) * f, z: b[1] + (c[1] - b[1]) * f, heading: b[2] + wrap(c[2] - b[2]) * f, y: b[3] + (c[3] - b[3]) * f, fold: b[4] + (c[4] - b[4]) * f, state: q.state }
    },
    inside = (b, x, z, r) => ((dx, dz) => Math.abs(dx * b.c + dz * b.s) < b.a + r && Math.abs(dz * b.c - dx * b.s) < b.b + r)(x - b.x, z - b.z)
  for (const [from, to] of windows) {
    const was = new Map()
    for (let t = day.zero + from; t < day.zero + to; t += DT) {
      const hulls = []
      for (const a of movers.values()) {
        const p = where(a, t)
        if (p.gone || p.y > 4 || p.y < -1 || p.state === 'away') continue
        if (!a.kind) hulls.push([a.id, [D.box(p.x, p.z, p.heading, -1.9, 1.95, 0.95)]])
        else {
          const type = a.kind.startsWith('MH60') ? a.kind.replace(/folded|spread/, p.fold < 0.5 ? 'spread' : 'folded') : `${a.kind.split('_')[0]}_${p.fold < 0.5 ? 'spread' : 'folded'}`
          hulls.push([a.id, D.outline(type, 'high', p.x, p.z, p.heading, 0)])
        }
      }
      const fires = day.flights.filter((f) => f.cat && t > f.at + 8.5 && t < f.at + 12.5),
        lands = day.flights.some((f) => !f.cat && t > f.td - 5 && t < f.td + 3),
        within = (T, a, b, w, x, z) => inside(D.box(T.p.x, T.p.z, T.a, a, b, w), x, z, 0)
      for (const p of all) {
        crew.pose(p, t)
        const { x, z } = p.body.at,
          old = was.get(p)
        found.seen++
        for (const [id, boxes] of hulls) if (boxes.some((b) => inside(b, x, z, 0.05))) count(found.inside, `${p.key} in ${id}`, t)
        if (!ground.supported(x, z)) count(found.off, p.key, t)
        if (lands && within(map.recovery, -60, 120, 9, x, z)) count(found.strip, `${p.key} in the landing area`, t)
        for (const f of fires) if (within(map.catapults[f.cat], -8, 110, 6.8, x, z)) count(found.strip, `${p.key} on catapult ${f.cat}`, t)
        if (old) {
          const v = Math.hypot(x - old[0], z - old[1]) / DT
          found.fastest = Math.max(found.fastest, v)
          if (v > 4.5) found.jumps.push(`${p.key} ${v.toFixed(1)} m/s at ${Math.round(t - day.zero)}`)
          const w = Math.abs(wrap(p.body.heading - old[2])) / DT
          found.spin = Math.max(found.spin, w)
          if (w > 5) found.jumps.push(`${p.key} turns ${w.toFixed(1)} rad/s at ${(t - day.zero).toFixed(1)}`)
        }
        was.set(p, [x, z, p.body.heading])
      }
    }
  }
  return found
}
const none = (f) => {
  assert.deepEqual([...f.inside], [], 'inside an aircraft')
  assert.deepEqual([...f.off], [], 'off the deck')
  assert.deepEqual([...f.strip], [], 'in the way of a launch or a landing')
  assert.deepEqual(f.jumps, [])
}

test('the recorded day', () => {
  const day = JSON.parse(fs.readFileSync(new URL('apps/deck/Day.json', root)))
  assert.ok(day.people.length >= 70)
  none(look(day, [[-880, -640], [-60, 560], [3560, 3760], [4480, 5400], [5600, 6100]]))
  // Every launch has its people, and they walk between the catapults.
  for (const f of day.flights.filter((q) => q.cat)) {
    const there = day.people.filter((p) => p.acts.some((a) => a.what === 'launch' && a.cat === f.cat && Math.abs(a.script - f.at) < 1)).length
    assert.ok(there >= 10, `${there} people at the launch of ${f.jet}`)
  }
})

test('planned while the handler still decides', async () => {
  const day = { tracks: [], people: [], flights: [] }
  let late = 0
  await new Promise((done) =>
    D.runHandler(map, { waves: [6], exchange: 1 }, 1, (n) => {
      for (const t of n.tracks) {
        const known = day.tracks.find((q) => q.id === t.id)
        known ? known.parts.push(...t.parts) : day.tracks.push(t)
      }
      for (const p of n.people) {
        const known = day.people.find((q) => q.key === p.key)
        for (const x of [...p.legs, ...p.acts]) if (x.t0 < (day.sure ?? -1)) late++
        known ? (known.legs.push(...p.legs), known.acts.push(...p.acts)) : day.people.push(p)
      }
      day.flights.push(...n.flights)
      day.zero = n.zero
      day.sure = n.sure
      if (n.done) done()
    }),
  )
  assert.equal(late, 0, 'a way that begins before the second that was told to be sure')
  none(look(day, [[-300, 320], [3560, 4200]]))
})
