// The people of the living deck. The handler knows where every aircraft and tractor will be,
// so nobody has to jump aside: whoever stands in a way leaves some seconds before it is needed,
// walks around everything that stands or moves, and comes back when the place is free again.
// The launch crews of the bow and of the waist walk from catapult to catapult.
//
//   const people = createPeople(map, handler)
//   people.plan(until)      // up to this second, not beyond what the handler has decided
//   people.list             // [{key, jersey, label, first, legs, acts}], see tracks()
//
// Numbers only, no renderer. tests/people.test.mjs looks at the result from the outside.
import { box, outline, TUG } from '../experience/shapes.js'
import { AROUND, AWAY, LAUNCH, TEAMS } from '../experience/posts.js'
import { running } from './live.js'

const BODY = 0.35, // half width of a person
  ROOM = 0.8, // what they like to keep from an aircraft
  WALK = 1.4,
  JOG = 2.5,
  WARNED = 9, // seconds before an aircraft comes that somebody starts to leave
  CELL = 2,
  { hypot, cos, sin, abs, floor, ceil, max, min, atan2, PI, sign } = Math
const within = (b, x, z, r) => {
  const dx = x - b.x,
    dz = z - b.z
  return abs(dx * b.c + dz * b.s) < b.a + r && abs(dz * b.c - dx * b.s) < b.b + r
}
// A repeatable random number from a text.
export const chance = (key) => {
  let h = 2166136261
  for (const c of key) h = Math.imul(h ^ c.charCodeAt(0), 16777619)
  h = Math.imul(h ^ (h >>> 15), 2246822507)
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296
}

// h: the handler. from: the first second.
export function createPeople(map, h, { from = h.firstLaunch - 1000, crews = true } = {}) {
  const { live } = h,
    supported = live.deck.supported,
    line = map.recovery,
    along = (T, u, v) => ({ x: T.p.x + cos(T.a) * u - sin(T.a) * v, z: T.p.z - sin(T.a) * u - cos(T.a) * v })

  // ---------------------------------------------------------------- what is where, and when
  // A rectangle from second ta to tb. The margin before and after is part of that time: xa and
  // xb are the seconds without it, for somebody in a hurry.
  const cells = new Map(),
    put = (b, ta, tb, more = {}) => {
      const e = { b, ta, tb, xa: ta, xb: tb, ...more },
        w = abs(b.c) * b.a + abs(b.s) * b.b + 1.2,
        d = abs(b.s) * b.a + abs(b.c) * b.b + 1.2
      for (let i = floor((b.x - w) / CELL); i <= floor((b.x + w) / CELL); i++)
        for (let j = floor((b.z - d) / CELL); j <= floor((b.z + d) / CELL); j++) {
          const k = i * 1000 + j
          if (!cells.has(k)) cells.set(k, [])
          cells.get(k).push(e)
        }
      return e
    }
  // What is over does not matter any more.
  function forget(t) {
    for (const [k, l] of cells) {
      const rest = l.filter((e) => e.tb > t)
      if (rest.length < l.length) cells.set(k, rest)
    }
  }
  // 2: something is there. 1: closer than people like. 0: free. tight: without the margins.
  function level(x, z, ta, tb, pass, tight) {
    let worst = 0
    for (const e of cells.get(floor(x / CELL) * 1000 + floor(z / CELL)) || []) {
      if ((tight ? e.xa : e.ta) >= tb || (tight ? e.xb : e.tb) <= ta || (pass && e.for === pass)) continue
      if (within(e.b, x, z, BODY)) return 2
      if (!worst && within(e.b, x, z, ROOM)) worst = 1
    }
    return worst
  }
  // The first second from t on at which this place is not free, or Infinity.
  function until(x, z, t, pass, tight) {
    let first = Infinity
    for (const e of cells.get(floor(x / CELL) * 1000 + floor(z / CELL)) || [])
      if ((tight ? e.xb : e.tb) > t && (tight ? e.xa : e.ta) < first && !(pass && e.for === pass) && within(e.b, x, z, tight ? BODY : ROOM)) first = tight ? e.xa : e.ta
    return max(first, t)
  }
  const kindOf = (a, p) => (a.type === 'MH60' ? a.kind.replace('folded', p.fold < 0.95 ? 'spread' : 'folded').replace('spread', p.fold < 0.95 ? 'spread' : 'folded') : `${a.type}_${p.fold < 0.95 ? 'spread' : 'folded'}`)
  const gone = (p) => p.gone || p.y > 5 || p.y < -1
  function hull(a, p) {
    if (gone(p)) return []
    if (a.kind === 'tractor') return [box(p.x, p.z, p.heading, live.tug.back, TUG.front, TUG.half)]
    const list = outline(kindOf(a, p), 'high', p.x, p.z, p.heading, 0)
    // Nobody stands right behind a running engine, or next to a propeller.
    if (a.type === 'F18F' && running(p)) list.push(box(p.x, p.z, p.heading, -17, -7, 1.4))
    if (a.type === 'E2D' && running(p)) list.push(box(p.x, p.z, p.heading, 0, 8, 7.4))
    return list
  }
  const arrivals = [],
    known = new Map(), // actor -> {n: parts seen, rest: entries of the place where it stands}
    same = (p, q) => abs(p.x - q.x) + abs(p.z - q.z) < 0.02 && abs((p.fold ?? 1) - (q.fold ?? 1)) < 0.01
  const FAST = new Set(['launch', 'away', 'flight', 'final', 'landing', 'hover', 'guard', 'guard flight'])
  function stand(a, p, t) {
    return hull(a, p).map((b) => put(b, t, Infinity))
  }
  // Take in what happens up to this second.
  function learn(to) {
    for (const a of live.actors) {
      if (a.kind === 'closing') continue
      let k = known.get(a)
      if (!k) known.set(a, (k = { n: 0, rest: stand(a, a.first, -Infinity) }))
      for (; k.n < a.parts.length && a.parts[k.n].t0 < to; k.n++) {
        const q = a.parts[k.n]
        for (const e of k.rest) e.tb = e.xb = min(e.tb, q.t0 + 0.5)
        const p0 = q.at(0),
          s = q.t1 - q.t0
        if (s > 0 && !FAST.has(q.end.state)) {
          if (same(p0, q.end) && same(p0, q.at(s / 2))) for (const b of hull(a, p0)) put(b, q.t0 - 1, q.t1)
          else for (let t = 0; t < s; t += 0.5) for (const b of hull(a, q.at(t))) put(b, q.t0 + t - 3, q.t0 + t + 1.5, { xa: q.t0 + t - 0.8, xb: q.t0 + t + 0.8 })
        }
        k.rest = stand(a, q.end, q.t1)
        if (q.end.state === 'taxi')
          for (const n of [1, 2, 3, 4]) if (hypot(q.end.x - map.catapults[n].p.x, q.end.z - map.catapults[n].p.z) < 2) arrivals.push({ cat: n, jet: a.id, type: a.type, t: q.t1 })
      }
    }
    // Catapult tracks, deflectors, the landing area and lifts close for a while.
    for (; seen.l < h.launches.length && h.launches[seen.l].up < to; seen.l++) {
      const l = h.launches[seen.l],
        c = map.catapults[l.cat],
        wide = l.type === 'E2D' ? 13 : 7.2
      put(box(c.p.x, c.p.z, c.a, -9, c.end, wide), l.fire - l.run.sum.t0 - 2.5, l.fire + 5, { for: l.cat, xa: l.fire - 2 })
      put(map.fixed.deflectors[l.cat - 1], l.up - 6, l.fire + 14, { xa: l.up - 1 })
      put(box(c.p.x, c.p.z, c.a, -9, c.end, 2), l.fire - 30, l.fire + 6, { for: l.cat })
    }
    for (; seen.n < h.landings.length && h.landings[seen.n].td - 75 < to; seen.n++) {
      const n = h.landings[seen.n]
      put(box(line.p.x, line.p.z, line.a, -62, 150, n.type === 'E2D' ? 13.5 : 11), n.td - 75, n.clear + 2, { xa: n.td - 25 })
    }
    for (; seen.r < h.rides.length && h.rides[seen.r].t0 < to; seen.r++) {
      const r = h.rides[seen.r],
        l = map.lifts.find((q) => q.id === r.lift)
      put(floorOf(l, 1), r.t0 - 10, r.t1 + 4, { xa: r.t0 - 1, xb: r.t1 })
    }
  }
  const seen = { l: 0, n: 0, r: 0 }
  const floorOf = (l, m) => ({ x: (l.min[0] + l.max[0]) / 2, z: (l.min[1] + l.max[1]) / 2, c: 1, s: 0, a: (l.max[0] - l.min[0]) / 2 + m, b: (l.max[1] - l.min[1]) / 2 + m })
  put(map.fixed.island, -Infinity, Infinity)
  put(map.fixed.wall, -Infinity, Infinity)

  // Places where one may walk but does not wait.
  const passing = [
    ...map.lifts.map((l) => floorOf(l, 0.8)),
    ...map.fixed.deflectors,
    box(line.p.x, line.p.z, line.a, -70, 150, 12),
    ...[1, 2, 3, 4].map((n) => ((c) => box(c.p.x, c.p.z, c.a, -12, c.end, 3))(map.catapults[n])),
  ]
  const ground = new Map()
  // Enough deck around the feet?
  function firm(x, z) {
    const k = floor(x * 2) * 10000 + floor(z * 2)
    if (!ground.has(k)) {
      const X = (floor(x * 2) + 0.5) / 2,
        Z = (floor(z * 2) + 0.5) / 2
      ground.set(k, [[0, 0], [0.9, 0], [-0.9, 0], [0, 0.9], [0, -0.9]].every(([a, b]) => supported(X + a, Z + b)))
    }
    return ground.get(k)
  }

  // ---------------------------------------------------------------- a way on foot
  // A* on a one metre grid, with the second of arrival in every cell.
  const NX = 360,
    NZ = 180,
    SIZE = NX * NZ,
    G = new Float32Array(SIZE),
    S = new Float32Array(SIZE),
    UP = new Int32Array(SIZE),
    SEEN = new Int32Array(SIZE),
    DONE = new Int32Array(SIZE)
  let search = 0
  const heapF = [],
    heapN = []
  function push(f, n) {
    let i = heapF.length
    heapF.push(f)
    heapN.push(n)
    while (i) {
      const u = (i - 1) >> 1
      if (heapF[u] <= f) break
      heapF[i] = heapF[u]
      heapN[i] = heapN[u]
      i = u
    }
    heapF[i] = f
    heapN[i] = n
  }
  function pop() {
    const top = heapN[0],
      f = heapF.pop(),
      n = heapN.pop(),
      m = heapF.length
    if (m) {
      let i = 0
      for (;;) {
        let c = 2 * i + 1
        if (c >= m) break
        if (c + 1 < m && heapF[c + 1] < heapF[c]) c++
        if (heapF[c] >= f) break
        heapF[i] = heapF[c]
        heapN[i] = heapN[c]
        i = c
      }
      heapF[i] = f
      heapN[i] = n
    }
    return top
  }
  const START = 1.1 // seconds to set off, and to stop
  // From a to b, leaving at second t. Returns {points, seconds, gait} or null. The deck is looked
  // at as it will be when the person comes by.
  function way(a, b, t, { speed = WALK, pass, tight, most = 5000 } = {}) {
    if (hypot(b.x - a.x, b.z - a.z) < 0.05) return null
    const early = tight ? 0.6 : 1.2,
      late = tight ? 0.8 : 1.6,
      cost = (x, z, s) => (firm(x, z) ? level(x, z, t + START + s - early, t + START + s + late, pass, tight) : 2)
    // Somebody may start from a place that is not free any more, and only there.
    const loose = cost(a.x, a.z, 0) === 2 ? 1.2 : 0
    // The worst place on a straight line, or -1 if it is worse than the limit.
    const straight = (px, pz, qx, qz, s, limit) => {
      const d = hypot(qx - px, qz - pz),
        n = ceil(d / 0.5)
      let worst = 0
      for (let i = 1; i <= n; i++) {
        const x = px + ((qx - px) * i) / n,
          z = pz + ((qz - pz) * i) / n
        if (hypot(x - a.x, z - a.z) < loose) continue
        const c = cost(x, z, s + (d * i) / n / speed)
        if (c > limit) return -1
        worst = max(worst, c)
      }
      return worst
    }
    const finish = (points) => {
      let length = 0
      for (let i = 1; i < points.length; i++) length += hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1])
      return { points, length, seconds: length / speed + 2 * START, gait: speed > 2 ? 'jog' : 'walk' }
    }
    if (straight(a.x, a.z, b.x, b.z, 0, 0) === 0) return finish([[a.x, a.z], [b.x, b.z]])
    if (cost(b.x, b.z, hypot(b.x - a.x, b.z - a.z) / speed) === 2) return null
    search++
    heapF.length = heapN.length = 0
    const first = (Math.round(a.z) + 90) * NX + Math.round(a.x)
    G[first] = S[first] = 0
    UP[first] = -1
    SEEN[first] = search
    push(0, first)
    for (let n = 0; heapF.length && n < most; ) {
      const q = pop()
      if (DONE[q] === search) continue
      DONE[q] = search
      n++
      const qi = q % NX,
        qj = floor(q / NX) - 90,
        dx = b.x - (q === first ? a.x : qi),
        dz = b.z - (q === first ? a.z : qj)
      if (hypot(dx, dz) < 1.6) {
        const points = [[b.x, b.z]]
        for (let p = q; UP[p] >= 0; p = UP[p]) points.unshift([p % NX, floor(p / NX) - 90])
        points.unshift([a.x, a.z])
        // Straight where nothing is in between. A shorter way arrives earlier at all that
        // follows, so the rest is looked at again.
        const rest = (m, s) => {
          for (let i = m + 1; i < points.length; i++) {
            if (straight(...points[i - 1], ...points[i], s, 1) < 0) return false
            s += hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]) / speed
          }
          return true
        }
        const out = [points[0]]
        let s = 0
        for (let k = 0; k < points.length - 1; ) {
          let m = points.length - 1,
            d
          for (; ; m--) {
            d = hypot(points[m][0] - points[k][0], points[m][1] - points[k][1]) / speed
            if (m === k + 1) break
            if (straight(...points[k], ...points[m], s, m < k + 5 ? 1 : 0) >= 0 && rest(m, s + d)) break
          }
          s += d
          out.push(points[m])
          k = m
        }
        // The steps of the grid cut corners, so look at the whole way once more.
        for (let k = 1, s = 0; k < out.length; k++) {
          if (straight(...out[k - 1], ...out[k], s, 1) < 0) return null
          s += hypot(out[k][0] - out[k - 1][0], out[k][1] - out[k - 1][1]) / speed
        }
        return finish(out)
      }
      for (let di = -1; di <= 1; di++)
        for (let dj = -1; dj <= 1; dj++) {
          if (!di && !dj) continue
          const i = qi + di,
            j = qj + dj
          if (i < 0 || i >= NX || j < -90 || j >= NZ - 90) continue
          const k = (j + 90) * NX + i
          if (DONE[k] === search) continue
          const d = di && dj ? Math.SQRT2 : 1,
            s = S[q] + d / speed,
            c = hypot(i - a.x, j - a.z) < loose ? 0 : cost(i, j, s)
          if (c === 2) continue
          const g = G[q] + d * (c ? 5 : 1)
          if (SEEN[k] === search && G[k] <= g) continue
          G[k] = g
          S[k] = s
          UP[k] = q
          SEEN[k] = search
          push(g + hypot(b.x - i, b.z - j), k)
        }
    }
    return null
  }

  // ---------------------------------------------------------------- places to stand
  const list = []
  const taken = (p, me) => list.some((q) => q !== me && hypot(q.at.x - p.x, q.at.z - p.z) < 1)
  // Good places around a point, the closest first: free from `when` for at least `long` seconds.
  // any: also where one should not wait, for somebody with no other place.
  function places(c, when, long, me, { far = 16, near = 0, pass, tight, any, ok = () => true } = {}) {
    const out = []
    for (let r = near; r <= far; r += r < 6 ? 0.8 : 1.6)
      for (let i = 0, n = r ? ceil((2 * PI * r) / 1.6) : 1; i < n; i++) {
        const a = (i / n) * 2 * PI + r,
          p = { x: c.x + cos(a) * r, z: c.z + sin(a) * r }
        if (!firm(p.x, p.z) || (!any && passing.some((b) => within(b, p.x, p.z, 0.4))) || !ok(p)) continue
        const free = until(p.x, p.z, when(r), pass, tight) - when(r)
        if (free < long || taken(p, me)) continue
        out.push({ ...p, r, score: r + max(0, 240 - free) / 12 })
      }
    return out.sort((p, q) => p.score - q.score)
  }

  // ---------------------------------------------------------------- who there is
  const face = (p, q) => atan2(q.x - p.x, q.z - p.z)
  function add(key, p, { jersey, label = '', clip = 'wait', heading = 0, ...more }) {
    const me = { key, jersey, label, first: { x: p.x, z: p.z, heading, clip }, home: { x: p.x, z: p.z, heading, clip }, at: { x: p.x, z: p.z }, free: from, legs: [], acts: [], ...more }
    list.push(me)
    return me
  }
  const AHEAD = 420
  learn(from + AHEAD)
  const nearest = (c, me, far = 14) => places(c, () => from, 30, me, { far })[0]
  if (crews)
    for (const [group, cats] of [['', [1, 2]], [' waist', [3, 4]]]) {
      const c = map.catapults[cats[1]]
      // Two aircraft can arrive at the waist at the same time, so there everybody who works at
      // the aircraft itself has one catapult.
      const team = LAUNCH.flatMap((r) => (r.meet && group ? cats.map((n) => [r, `launch ${r.id}${group}${n === 4 ? ' 4' : ''}`, [n]]) : [[r, `launch ${r.id}${group}`, cats]]))
      team.forEach(([r, key, work], i) => {
        // Between two waves they wait clear of the landing area and of the parked aircraft.
        const c0 = group ? { x: 160 + (i % 4) * 1.4, z: floor(i / 4) * 1.4 } : { x: 196 + (i % 4) * 1.4, z: -14 - floor(i / 4) * 1.4 },
          p = nearest(c0, null, 40)
        if (p) add(key, p, { jersey: r.jersey, label: r.label, clip: r.rest, heading: face(p, along(c, 0, 0)), role: r, group: work, jobs: [] })
      })
    }
  {
    const jets = map.aircraft.filter((r) => /^F18F/.test(r.kind)).sort((a, b) => chance(a.label) - chance(b.label)),
      local = (r, u, v) => ({ x: r.x + cos(r.heading) * u - sin(r.heading) * v, z: r.z - sin(r.heading) * u - cos(r.heading) * v }),
      atJets = (name, first, each) => {
        const [n, jerseys, labels] = TEAMS[name]
        let k = 0
        for (let j = 0; j < jets.length && k < n; j++) {
          const r = jets[(first + j) % jets.length],
            start = floor(chance(name + r.label) * AROUND.length)
          for (let i = 0, m = 0; i < AROUND.length && m < each && k < n; i++) {
            const [u, v, clip] = AROUND[(start + i * 3) % AROUND.length],
              p = local(r, u, v)
            if (!firm(p.x, p.z) || level(p.x, p.z, from, from + 30) || taken(p) || passing.some((b) => within(b, p.x, p.z, 0.4))) continue
            add(`${name} ${k}`, p, { jersey: jerseys[k % jerseys.length], label: labels[k % labels.length], clip, heading: face(p, local(r, u > 10 ? 0 : max(-6, min(6, u)), 0)) })
            m++
            k++
          }
        }
      },
      CALM = ['wait', 'wait2', 'shift', 'arms', 'hips', 'talk'],
      crowd = (name, where, look, far = 14) => {
        const [n, jerseys, labels] = TEAMS[name]
        for (let k = 0; k < n; k++) {
          const w = where(k),
            p = w && nearest(w, null, far)
          if (!p) continue
          const l = look(k, p)
          add(`${name} ${k}`, p, { jersey: jerseys[k % jerseys.length], label: labels[k % labels.length], clip: CALM[floor(chance(name + k) * CALM.length)], heading: l ? face(p, l) : chance(name + k + 'h') * 2 * PI })
        }
      }
    atJets('aircraft', 0, 2)
    atJets('weapons', 5, 3)
    atJets('fuel', 9, 2)
    const strip = (u, v) => along(line, u, v),
      gear = [[28, -17.4], [44, -17.2], [47, -18.4], [-26, 17.5], [-24, 18.3], [-28, 18.2], [-22, 17.4], [92, -17.2]],
      isle = map.fixed.island
    crowd('landing', (k) => strip(...gear[k]), (k, p) => (k > 2 && k < 7 ? strip(-160, 0) : strip(gear[k][0] - 20, 0)))
    crowd('crash', (k) => ({ x: isle.x + isle.a + 3 + (k % 2) * 1.5, z: isle.z - isle.b * 0.4 + (k >> 1) * 1.6 }), () => ({ x: isle.x + isle.a + 9, z: isle.z - 6 }))
    crowd('lifts', (k) => ((b) => ({ x: b.x - b.a * 0.7, z: b.z + (b.z > 0 ? -1 : 1) * (b.b + 1.6) }))(floorOf(map.lifts[k], 0)), (k) => floorOf(map.lifts[k], 0))
    crowd('tow', (k) => ((t) => ({ x: t.x + sin(t.heading) * 2.1 * (k % 2 ? 1 : -1), z: t.z + cos(t.heading) * 2.1 * (k % 2 ? 1 : -1) }))(map.tractors[floor((k * map.tractors.length) / 7)]), (k) => map.tractors[floor((k * map.tractors.length) / 7)])
    crowd('spare', (k) => [{ x: 118, z: -6 }, { x: 172, z: 14 }, { x: 246, z: 9 }][k], () => null, 20)
  }

  // ---------------------------------------------------------------- the launch crews
  // What each crew has to do, as jobs with a place and a time. Somebody meets an aircraft when
  // it rolls onto the catapult. Everybody is there for the launch, maybe many minutes later.
  let given = 0
  const calm = (me, p, when, long) => places(p, () => when, long, me, { far: 12, any: true })[0]
  function team(n, jet, type, t0, t1) {
    const c = map.catapults[n],
      stop = type === 'E2D' ? -1.5 : 0,
      at = (u, v) => along(c, u + stop, v),
      // The side with more room at that time.
      room = (r, s) => ((q) => firm(q.x, q.z) && !level(q.x, q.z, t0, t1, n))(at(r.u, s * (r.id === 'holdback' ? r.v : 9.8))),
      better = (roles, s) => (roles.filter((r) => room(r, s)).length >= roles.filter((r) => room(r, -s)).length ? s : -s),
      // At the waist both rather work inboard: on the other side there is only the edge.
      side = better(LAUNCH.slice(0, 2), n > 2 ? -1 : 1),
      back = better(LAUNCH.filter((r) => r.id === 'holdback'), n > 2 ? 1 : side)
    return list
      .filter((p) => p.role && p.group.includes(n))
      .map((me) => ((s) => ({ me, r: me.role, spot: ([u, v]) => at(u, v * s), base: { cat: n, side: s, stop, exact: !!me.role.meet, pass: n } }))(me.role.id === 'holdback' ? back : side))
  }
  function jobs(to) {
    for (const q of arrivals.splice(0)) {
      for (const { me, r, spot, base } of team(q.cat, q.jet, q.type, q.t - 9, q.t + 6))
        if (r.meet) me.jobs.push({ ...base, what: 'meet', arrive: q.t, script: 0, zero: 0, at: spot([r.u, r.v]), end: (r.id === 'holdback' && calm(me, spot(r.meet.end), q.t + 5, 16)) || spot(r.meet.end), from: q.t - r.meet.before, to: q.t + r.meet.after })
    }
    for (; given < h.launches.length && h.launches[given].fire < to; given++) {
      const l = h.launches[given],
        s0 = l.fire - l.run.sum.t0, // second 0 of the launch script
        crew = team(l.cat, l.jet, l.type, s0 - 2.5, l.fire + 8),
        wide = l.type === 'E2D' ? 14.2 : AWAY,
        // Outside the wing tips the exact place does not matter.
        out = (v) => (abs(v) > 6 ? sign(v) * max(abs(v), wide) : v),
        given_ = []
      for (const { me, r, spot, base } of crew) {
        const want = r.at || [r.u, r.v]
        let at = spot([want[0], out(want[1])]),
          end = r.end ? spot([r.end[0], out(r.end[1])]) : null
        // The director steps back to a place that stays free.
        if (r.id === 'director') end = calm(me, end, l.fire - 5, 14) || calm(me, end, l.fire - 5, 9) || end
        if (r.id === 'holdback') at = end = calm(me, at, s0 - 4.5, l.fire + 9 - (s0 - 4.5)) || calm(me, at, s0 - 2.5, l.fire + 7 - (s0 - 2.5)) || at
        if (!base.exact) {
          // Rather where nobody comes by right after this launch, if need be on the other side.
          const free = (p, long, far) => places(p, () => s0 - 4.5, long, me, { far, any: true, ok: (p) => !given_.some((q) => hypot(q.x - p.x, q.z - p.z) < 1) })[0]
          at = free(at, 60, 8) || free(spot([want[0], -out(want[1])]), 60, 10) || free(at, 21, 12) || free(spot([want[0], -out(want[1])]), 21, 16)
        }
        if (!at) continue
        given_.push(at)
        me.jobs.push({ ...base, what: 'launch', arrive: 0, script: s0, zero: l.run.sum.t0, at: { x: at.x, z: at.z }, end: { x: (end || at).x, z: (end || at).z }, from: s0 + (base.exact ? 0.3 : -4.5), to: l.fire + 6 })
      }
    }
    for (const p of list) p.jobs?.sort((a, b) => a.from - b.from)
  }

  // ---------------------------------------------------------------- one person at a time
  function go(me, to, t, w, more = {}) {
    const leg = { t0: t, t1: t + w.seconds, points: w.points, gait: w.gait, heading: to.heading ?? face(to, { x: to.x + (to.x - me.at.x), z: to.z + (to.z - me.at.z) }), clip: to.clip || me.home.clip, ...more }
    me.legs.push(leg)
    me.at = { x: to.x, z: to.z }
    me.free = leg.t1
    return true
  }
  const trouble = [],
    missed = []
  // Away from here, soon.
  function evade(me, t) {
    for (const [speed, long, any, tight] of [[WALK, 20], [WALK, 15, true], [JOG, 12], [JOG, 5, true], [JOG, 5, true, true]]) {
      const options = places(me.at, (r) => t + r / speed + 1.5, long, me, { far: speed === WALK ? 18 : 26, near: 1, any, tight })
      // Rather towards the next task.
      const next = me.jobs?.[0]
      if (next && next.from < t + 120) for (const p of options) p.score += 0.6 * hypot(p.x - next.at.x, p.z - next.at.z)
      options.sort((p, q) => p.score - q.score)
      for (const p of options.slice(0, 12)) {
        const w = way(me.at, p, t, { speed, tight, most: 900 })
        if (w) return go(me, { ...p, heading: face(p, me.at), clip: me.home.clip === 'kneel' ? 'wait' : me.home.clip }, t, w)
      }
    }
    trouble.push(`${me.key} has no place to go at ${(t - h.firstLaunch).toFixed(0)}`)
    me.free = t + 1.5
    return false
  }
  function act(me, j, t0) {
    // Somebody else comes right behind this aircraft: be gone a little earlier.
    const next = until(j.end.x, j.end.z, max(t0, j.to - 4), j.pass),
      t1 = next < j.to + 4 ? max(j.to - 3.5, next - 5) : j.to
    me.acts.push({ t0, t1, what: j.what, role: me.role.id, cat: j.cat, side: j.side, stop: j.stop, arrive: j.arrive, script: j.script, zero: j.zero, at: [j.at.x, j.at.z], end: [j.end.x, j.end.z] })
    me.at = { x: j.end.x, z: j.end.z }
    me.free = t1
  }
  // The launch officer looks across the track, all others at the nose of the aircraft.
  const toward = (me, j) => ((c) => (me.role.face === 0 ? atan2(sin(c.a) * j.side, cos(c.a) * j.side) : face(j.at, along(c, 4.5, 0))))(map.catapults[j.cat])
  function think(me, t) {
    // The next job of a launch crew.
    while (me.jobs?.length) {
      const j = me.jobs[0]
      // Too late to be of use. Next to the aircraft nobody comes late.
      if (t > (j.exact ? j.from + 1 : j.to - 7)) {
        missed.push(`${me.key} ${j.what} ${j.cat} at ${(j.from - h.firstLaunch).toFixed(0)} ${j.why || 'far'}`)
        me.jobs.shift()
        continue
      }
      const d = hypot(j.at.x - me.at.x, j.at.z - me.at.z),
        rough = (d * 1.6) / WALK + 12
      if (t < j.from - rough - 12) break
      // At the place already?
      if (d < 0.05) {
        if (t < j.from) {
          // Wait there, unless something comes by first.
          if (until(me.at.x, me.at.z, t, j.pass) > min(j.from, t + WARNED)) return true
          break
        }
        me.jobs.shift()
        act(me, j, j.from)
        return true
      }
      let w = way(me.at, j.at, t, { pass: j.pass })
      const late = !w || t + w.seconds > j.from
      if (late) w = way(me.at, j.at, t, { pass: j.pass, speed: JOG }) || w
      j.why = w ? `slow ${(t + w.seconds - j.from).toFixed(1)}` : `no way, place ${level(j.at.x, j.at.z, j.from, j.from + 2, j.pass)}`
      if (w && t + w.seconds < (j.exact ? j.from + 1.5 : j.to - 7)) {
        // Not earlier than needed, and only to a place that is free from then on.
        if (t + w.seconds < j.from - 6) break
        const arrive = max(t + w.seconds, j.from)
        if (until(j.at.x, j.at.z, t + w.seconds, j.pass) < arrive) {
          j.why = 'taken'
          break
        }
        go(me, { ...j.at, heading: toward(me, j), clip: me.role.rest }, t, w)
        me.jobs.shift()
        act(me, j, arrive)
        return true
      }
      break
    }
    // Somebody comes: leave in time.
    const by = until(me.at.x, me.at.z, t)
    if (by < t + WARNED) return evade(me, t)
    // It will not stay free for long, and there is time to go somewhere better.
    if (by < t + 80 && (me.jobs?.[0]?.from ?? Infinity) > t + 130 && t > (me.asked ?? -1e9) + 15) {
      me.asked = t
      for (const p of places(me.at, (r) => t + r / WALK + 1.5, 150, me, { far: 34, near: 1 }).slice(0, 5)) {
        const w = way(me.at, p, t, { most: 2500 })
        if (w) return go(me, { ...p, heading: face(p, me.at), clip: me.home.clip === 'kneel' ? 'wait' : me.home.clip }, t, w)
      }
    }
    // Home again, when it is free for a while.
    const h_ = me.home,
      off = hypot(h_.x - me.at.x, h_.z - me.at.z),
      since = t - (me.legs.at(-1)?.t1 ?? me.acts.at(-1)?.t1 ?? -1e9)
    if (off > 0.05 && since > (me.role ? 4 : 14)) {
      const soon = me.jobs?.[0]?.from ?? Infinity
      if (soon - t > off / WALK + 150 && until(h_.x, h_.z, t + off / WALK) > t + off / WALK + 100 && !taken(h_, me)) {
        const w = way(me.at, h_, t)
        if (w) return go(me, h_, t, w)
      }
      // The home is under a parked aircraft now: another one near it.
      if (since > 60 && until(h_.x, h_.z, t) <= t && soon - t > 90) {
        const p = places(h_, () => t + 20, 240, me, { far: 14 })[0]
        if (p) me.home = { ...h_, x: p.x, z: p.z }
      }
    }
    // An errand now and then.
    if (!me.role && off < 0.05 && since > 40 && chance(me.key + floor(t / 20)) < 0.035) {
      const a = chance(me.key + t) * 2 * PI,
        r = 9 + chance(me.key + t + 'r') * 16,
        p = places({ x: me.at.x + cos(a) * r, z: me.at.z + sin(a) * r }, () => t + r / WALK + 2, 50, me, { far: 5 })[0]
      if (p) {
        const w = way(me.at, p, t, { most: 2500 })
        if (w) return go(me, { ...p, clip: me.home.clip === 'kneel' ? 'shift' : me.home.clip }, t, w)
      }
    }
    return false
  }

  let clock = from
  // Plan everybody up to this second.
  function plan(to) {
    for (let n = 0; clock < to; clock++, n++) {
      if (n % 60 === 0) {
        learn(clock + AHEAD)
        jobs(clock + AHEAD)
        forget(clock - 5)
      }
      for (const me of list) if (me.free <= clock) think(me, clock)
    }
    return clock
  }
  return {
    list,
    plan,
    trouble,
    missed,
    level,
    get until() {
      return clock
    },
    // Plain rows for a viewer. known: key -> [legs, acts] that it has already.
    tracks(known = new Map()) {
      return list.map((p) => {
        const [l, a] = known.get(p.key) || [0, 0]
        known.set(p.key, [p.legs.length, p.acts.length])
        return { key: p.key, jersey: p.jersey, label: p.label, role: p.role?.id || null, first: p.first, legs: p.legs.slice(l), acts: p.acts.slice(a) }
      })
    },
  }
}
// Where a person is at second t, and what for. Without the small steps of a launch script.
export function whereabouts(p, t) {
  const act = p.acts.findLast((a) => a.t0 <= t)
  if (act && t < act.t1) {
    // The director steps back before the launch, the holdback man leaves the nose gear.
    const s = act.what === 'launch' ? (t - act.script - 5.7) / 2.3 : (t - act.arrive - 5.9) / 4,
      k = act.at[0] === act.end[0] && act.at[1] === act.end[1] ? 0 : max(0, min(1, s))
    return { x: act.at[0] + (act.end[0] - act.at[0]) * k, z: act.at[1] + (act.end[1] - act.at[1]) * k, act }
  }
  const leg = p.legs.findLast((l) => l.t0 <= t)
  if (act && (!leg || leg.t0 < act.t0)) return { x: act.end[0], z: act.end[1], act: null, after: act }
  if (!leg) return { x: p.first.x, z: p.first.z }
  const pts = leg.points
  if (t >= leg.t1) return { x: pts.at(-1)[0], z: pts.at(-1)[1], leg }
  let left = progress((t - leg.t0) / (leg.t1 - leg.t0), leg.t1 - leg.t0) * pts.slice(1).reduce((s, q, i) => s + hypot(q[0] - pts[i][0], q[1] - pts[i][1]), 0)
  for (let i = 1; i < pts.length; i++) {
    const d = hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])
    if (left <= d || i === pts.length - 1) return { x: pts[i - 1][0] + ((pts[i][0] - pts[i - 1][0]) * min(left, d)) / (d || 1), z: pts[i - 1][1] + ((pts[i][1] - pts[i - 1][1]) * min(left, d)) / (d || 1), leg, moving: true }
    left -= d
  }
}
// Share of the way at share u of the time: about a second to set off and to stop.
const progress = (u, T) => {
  const e = min(0.45, 1.1 / T),
    s = (x) => (x < e ? 0 : x > 1 - e ? 1 : (x - e) / (1 - 2 * e))
  return s(u)
}
