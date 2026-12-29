// Finds a way over the deck, from any place to any place, at the moment it is asked for.
// Nothing is prepared before: it sees what stands there now. A search forward (hybrid A*)
// whose steps are pieces of road that a wheel can roll, with the steering turning
// gradually. Three ways to move:
//   taxi   an F/A-18F on its own wheels, forwards only
//   tow    an F/A-18F with a tractor in front, pulled forwards or pushed backwards
//   drive  a tractor alone
// Metres, radians, ship coordinates as in path.js. No renderer.
import { trace } from '../experience/path.js'
import { haul, LENGTH } from '../experience/haul.js'
import { outline, box, overlap, TUG } from '../experience/shapes.js'
import { candidates } from './turns.js'

const D = Math.PI / 180,
  ease = (t) => t * t * (3 - 2 * t),
  REAR = 0.965, // as in tractors.js
  AXLES = 1.885,
  WHEELS = 1.6,
  CELL = 0.5,
  X0 = -20,
  Z0 = -60,
  NX = 760,
  NZ = 240,
  TURNS = 72
// The folded F/A-18F in slices of half a metre, measured on the model.
// [from, to, half width] along the aircraft, from between its main wheels.
export const FINE = [[-7, -5.5, 3.6], [-5.5, -5, 3.45], [-5, -4.5, 3], [-4.5, -4, 2.5], [-4, -3.5, 2.1], [-3.5, -3, 1.9], [-3, -2.5, 1.7], [-2.5, 1, 4.85], [1, 2, 4.5], [2, 3, 3.8], [3, 4, 1.8], [4, 4.5, 1.65], [4.5, 5, 1.5], [5, 5.5, 1.35], [5.5, 6, 1.15], [6, 6.5, 0.95], [6.5, 7, 0.7], [7, 9, 0.55], [9, 10.5, 0.45], [10.5, 11, 0.3], [11, 11.5, 0.2]]
export const fine = (p, grow = 0) => FINE.map(([a, b, half]) => box(p.x, p.z, p.heading, a, b, half, grow))

// step: metres of one piece. radius: tightest turn. The steering goes from straight to
// its limit over two pieces, for a tow as fast as the tractor can follow. keep: metres to everything else.
const MODES = {
  taxi: { step: 2, radius: 4.5, ramp: 3.5, keep: 0.12, back: false },
  tow: { step: 5, radius: 10, ramp: 10, keep: 0.12, back: true },
  drive: { step: 1, radius: 3.6, ramp: 2, keep: 0.08, back: true },
}
// What differs from type to type. axle: from the main wheels to the nose wheel. wheels: from
// the middle to a main wheel. The turning circles of the E-2D are estimates.
export const BODIES = {
  F18F: { axle: 5.8, wheels: WHEELS, far: 13.5, folded: (x, z, h, g) => fine({ x, z, heading: h }, g), spread: (x, z, h, g) => outline('F18F_spread', 'high', x, z, h, g) },
  E2D: { axle: 7.14, wheels: 2.97, far: 17, folded: (x, z, h, g) => outline('E2D_folded', 'high', x, z, h, g), spread: (x, z, h, g) => outline('E2D_spread', 'high', x, z, h, g), taxi: { radius: 7, ramp: 5, step: 2.5 }, tow: { radius: 12, ramp: 10 } },
}
const reach = (b) => (b.r ??= Math.sqrt(b.a * b.a + b.b * b.b))
export function meet(P, Q) {
  for (const p of P)
    for (const q of Q) {
      const dx = p.x - q.x,
        dz = p.z - q.z,
        far = reach(p) + reach(q)
      if (dx * dx + dz * dz < far * far && overlap(p, q)) return true
    }
  return false
}
// All pieces of road from each steering angle (-2..2) to its neighbours, seen from their
// start. Half of the piece is kept too, for a look in between.
const pieces = new Map()
const modeOf = (mode, body) => ({ ...MODES[mode], ...body[mode] })
function road(mode, body) {
  const key = mode === 'drive' ? mode : mode + body.axle
  if (pieces.has(key)) return pieces.get(key)
  const { step, radius, back } = modeOf(mode, body),
    top = 1 / radius / 2,
    list = []
  for (let from = -2; from <= 2; from++) {
    list[from + 2] = []
    for (const dir of back ? [1, -1] : [1])
      for (let to = Math.max(-2, from - 1); to <= Math.min(2, from + 1); to++) {
        const n = 20,
          d = (dir * step) / n
        let x = 0,
          y = 0,
          h = 0,
          half = null
        for (let i = 0; i < n; i++) {
          const k = (u) => (from + (to - from) * ease(u)) * top,
            mid = h + (d / 2) * k((i + 0.25) / n)
          x += Math.cos(mid) * d
          y += Math.sin(mid) * d
          h += d * k((i + 0.5) / n)
          if (i === n / 2 - 1) half = [x, y, h]
        }
        list[from + 2].push({ dir, from, to, x, y, h, half })
      }
  }
  pieces.set(key, list)
  return list
}
// Straight for a moment and back into the same turn: no driver does it, and the tractor
// cannot steer that fast.
const wobble = (last, next) => last && last.to === 0 && next.to && last.from === next.to
// A binary heap of numbers ordered by cost.
class Heap {
  ids = new Int32Array(4096)
  keys = new Float64Array(4096)
  size = 0
  push(id, key) {
    if (this.size === this.ids.length) {
      const a = new Int32Array(2 * this.size),
        b = new Float64Array(2 * this.size)
      a.set(this.ids)
      b.set(this.keys)
      this.ids = a
      this.keys = b
    }
    let i = this.size++
    while (i) {
      const up = (i - 1) >> 1
      if (this.keys[up] <= key) break
      this.ids[i] = this.ids[up]
      this.keys[i] = this.keys[up]
      i = up
    }
    this.ids[i] = id
    this.keys[i] = key
  }
  pop() {
    const { ids, keys } = this,
      top = ids[0],
      n = --this.size,
      id = ids[n],
      key = keys[n]
    let i = 0
    for (;;) {
      let k = 2 * i + 1
      if (k >= n) break
      if (k + 1 < n && keys[k + 1] < keys[k]) k++
      if (keys[k] >= key) break
      ids[i] = ids[k]
      keys[i] = keys[k]
      i = k
    }
    ids[i] = id
    keys[i] = key
    return top
  }
}
// Distance from every cell to the nearest set one, in metres, never too far.
function distances(cells) {
  const d = new Float32Array(NX * NZ),
    S = CELL,
    T = CELL * Math.SQRT2
  for (let i = 0; i < d.length; i++) d[i] = cells[i] ? 0 : 99
  for (let j = 1; j < NZ - 1; j++)
    for (let i = 1; i < NX - 1; i++) {
      const n = j * NX + i
      d[n] = Math.min(d[n], d[n - 1] + S, d[n - NX] + S, d[n - NX - 1] + T, d[n - NX + 1] + T)
    }
  for (let j = NZ - 2; j > 0; j--)
    for (let i = NX - 2; i > 0; i--) {
      const n = j * NX + i
      d[n] = Math.min(d[n], d[n + 1] + S, d[n + NX] + S, d[n + NX + 1] + T, d[n + NX - 1] + T)
    }
  // Steps along the grid are longer than the straight line, by eight per cent at most.
  for (let i = 0; i < d.length; i++) d[i] *= 0.92
  return d
}
const cell = (x, z) => Math.floor((z - Z0) / CELL) * NX + Math.floor((x - X0) / CELL)

// The deck at one moment. things: [{id, high: boxes, low: boxes}], low is what a tractor
// can hit, the nose of an aircraft is above it. supported(x, z): can a wheel stand there?
// axle: from the main wheels to the nose wheel. tug: {back, hook} of the tractor.
export function createWays({ supported, axle, tug }) {
  BODIES.F18F.axle = axle
  // The type that is asked about. Every question sets it, see the end.
  let B = BODIES.F18F
  // Where wheels can stand does not change with the traffic, only with the lifts.
  let deck = null
  function surface() {
    deck = new Uint8Array(NX * NZ)
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) deck[j * NX + i] = supported(X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL) ? 1 : 0
  }
  surface()
  const stands = (x, z) => {
    // Near the edge the exact answer counts, inside the grid is enough.
    const n = cell(x, z)
    return deck[n] && deck[n - 1] && deck[n + 1] && deck[n - NX] && deck[n + NX] ? true : supported(x, z)
  }
  // The same list of things asked again is not drawn again.
  const seen = new WeakMap()
  function look(things) {
    if (!seen.has(things)) seen.set(things, look_(things))
    return seen.get(things)
  }
  function look_(things) {
    const all = things.map((t) => {
        const whole = [...t.high, ...t.low]
        let x = 0,
          z = 0,
          r = 0
        for (const b of whole) (x += b.x / whole.length), (z += b.z / whole.length)
        for (const b of whole) r = Math.max(r, Math.hypot(b.x - x, b.z - z) + reach(b))
        return { ...t, x, z, r }
      }),
      paint = (key, edge) => {
        const cells = new Uint8Array(NX * NZ)
        if (edge) for (let i = 0; i < cells.length; i++) cells[i] = 1 - deck[i]
        for (const t of all)
          for (const b of t[key]) {
            const w = b.a * Math.abs(b.c) + b.b * Math.abs(b.s) + CELL,
              h = b.a * Math.abs(b.s) + b.b * Math.abs(b.c) + CELL
            for (let j = Math.max(0, Math.floor((b.z - h - Z0) / CELL)); j < Math.min(NZ, (b.z + h - Z0) / CELL); j++)
              for (let i = Math.max(0, Math.floor((b.x - w - X0) / CELL)); i < Math.min(NX, (b.x + w - X0) / CELL); i++) {
                const dx = X0 + (i + 0.5) * CELL - b.x,
                  dz = Z0 + (j + 0.5) * CELL - b.z
                if (Math.abs(dx * b.c + dz * b.s) < b.a + 0.2 && Math.abs(dz * b.c - dx * b.s) < b.b + 0.2) cells[j * NX + i] = 1
              }
          }
        return distances(cells)
      }
    return { all, high: paint('high', false), low: paint('low', true) }
  }

  // Circles that cover a shape. When all of them are clear, no closer look is needed.
  const cover = (rows) => rows.map(([a, b, half]) => [(a + b) / 2, Math.hypot((b - a) / 2, half)]),
    ROUND = {
      F18F: {
        folded: cover([[-7, -4.5, 3.6], [-4.5, -2.5, 2.5], [-2.5, 0.2, 4.85], [0.2, 3, 4.85], [3, 4, 3.9], [4, 5, 1.8], [5, 7, 1.35], [7, 9.2, 0.55], [9.2, 11.5, 0.45]]),
        spread: cover([[-7, -3, 3.7], [-3, -0.5, 6.75], [-0.5, 2, 6.75], [2, 4, 4.5], [4, 6, 1.8], [6, 11.5, 0.95]]),
      },
      E2D: {
        folded: cover([[-10, -7, 4.65], [-7, -4, 4.65], [-4, -1, 4.65], [-1, 3, 4.65], [3, 5, 5.25], [5, 7, 1.1], [7, 9, 1.1]]),
        spread: cover([[-10, -6, 4.65], [-6, -2.5, 4.65], [-2.5, 1.6, 12.4], [1.6, 5, 5.25], [5, 9, 1.1]]),
      },
      tug: cover([[tug.back, -0.4, TUG.half], [-0.4, TUG.front, TUG.half]]),
    }
  function away(field, rounds, x, z, h, keep) {
    const c = Math.cos(h),
      s = -Math.sin(h)
    for (const [u, r] of rounds) if (!(field[cell(x + c * u, z + s * u)] > r + keep + 0.45)) return false
    return true
  }
  const kind = () => (B === BODIES.E2D ? 'E2D' : 'F18F')
  const touch = (list, key, boxes, x, z, r) => {
    for (const t of list) {
      const dx = t.x - x,
        dz = t.z - z,
        far = t.r + r
      if (dx * dx + dz * dz < far * far && meet(boxes, t[key])) return true
    }
    return false
  }
  // The tractor in front of an aircraft whose nose wheels are turned by `turned`.
  function ahead(x, z, h, turned) {
    const b = h + turned,
      d = LENGTH - tug.hook
    return { x: x + Math.cos(h) * B.axle + Math.cos(b) * d, z: z - Math.sin(h) * B.axle - Math.sin(b) * d, heading: b }
  }
  // Is this place free? spread: with open wings.
  function free(now, mode, x, z, h, k, spread) {
    const { keep } = MODES[mode],
      c = Math.cos(h),
      s = Math.sin(h)
    if (mode === 'drive') return tugFree(now, x, z, h, keep)
    if (!stands(x + c * B.axle, z - s * B.axle) || !stands(x - s * B.wheels, z - c * B.wheels) || !stands(x + s * B.wheels, z + c * B.wheels)) return false
    if (!away(now.high, spread ? ROUND[kind()].spread : ROUND[kind()].folded, x, z, h, keep)) {
      // Only the slices that something is close to need the exact look.
      const near = (spread ? B.spread(x, z, h, 0.15) : B.folded(x, z, h, keep)).filter((b) => !(now.high[cell(b.x, b.z)] > reach(b) + 0.45))
      if (near.length && touch(now.all, 'high', near, x, z, B.far)) return false
    }
    if (mode !== 'tow') return true
    const t = ahead(x, z, h, Math.atan(B.axle * k))
    return tugFree(now, t.x, t.z, t.heading, keep)
  }
  function tugFree(now, x, z, h, keep) {
    if (away(now.low, ROUND.tug, x, z, h, keep)) return true
    const c = Math.cos(h),
      s = Math.sin(h)
    for (const u of [tug.back, 1.8]) for (const v of [-0.9, 0.9]) if (!stands(x + c * u - s * v, z - s * u - c * v)) return false
    return !touch(now.all, 'low', [box(x, z, h, tug.back, TUG.front, TUG.half, keep)], x, z, 3.2)
  }

  // Metres to the goal around everything, for the middle of the vehicle. The search leans on it.
  const CX = NX / 2,
    CZ = NZ / 2
  function flood(now, mode, goals) {
    const slim = mode === 'drive',
      field = slim ? now.low : now.high,
      far = new Float64Array(CX * CZ).fill(Infinity),
      cost = new Float32Array(CX * CZ),
      heap = new Heap()
    for (let j = 0; j < CZ; j++)
      for (let i = 0; i < CX; i++) {
        const n = 2 * j * NX + 2 * i,
          d = Math.max(field[n], field[n + 1], field[n + NX], field[n + NX + 1])
        // An aircraft that passes something keeps it off its wing tips, 4.85 m from its middle.
        // Closer is possible only at the start and the end, so such a gap counts as a detour.
        cost[j * CX + i] = !deck[n] && !deck[n + NX + 1] ? 0 : slim ? (d < 0.8 ? 0 : d < 1.6 ? 1.6 : 1) : d < 1.6 ? 0 : d < 4.2 ? 5 : d < 5.5 ? 1.6 : 1
      }
    const at = (x, z) => Math.floor(z - Z0) * CX + Math.floor(x - X0),
      begin = (g) => {
        const n = at(g.x, g.z)
        if (!(g.cost >= far[n])) heap.push(n, (far[n] = g.cost || 0))
      }
    goals.forEach(begin)
    while (heap.size) {
      const key = heap.keys[0],
        n = heap.pop()
      if (key > far[n]) continue
      const i = n % CX,
        j = (n / CX) | 0
      if (i < 1 || j < 1 || i > CX - 2 || j > CZ - 2) continue
      for (let q = -1; q <= 1; q++)
        for (let p = -1; p <= 1; p++) {
          const m = n + q * CX + p
          if (!cost[m]) continue
          const d = far[n] + (p && q ? Math.SQRT2 : 1) * cost[m]
          if (d < far[m]) {
            far[m] = d
            heap.push(m, d)
          }
        }
    }
    return (x, z) => far[at(x, z)]
  }

  // Look at a finished path, forwards from its start. For a tow with the tractor as it
  // really follows. spread: metres rolled with open wings.
  function pathFree(now, mode, path, spread = 0) {
    if (mode === 'tow' && (path.fold > 55 * D || path.hitch > 65 * D || path.lock > 30 * D)) return false
    const gap = mode === 'drive' ? 0.2 : 0.3,
      skip = Math.max(1, Math.round((gap / path.length) * (path.n - 1))),
      keep = MODES[mode].keep
    for (let i = 0; ; i = Math.min(path.n - 1, i + skip)) {
      if (!free(now, mode === 'tow' ? 'taxi' : mode, path.x[i], path.z[i], path.heading[i], 0, (i / path.n) * path.length < spread)) return false
      if (path.th && !tugFree(now, path.tx[i], path.tz[i], path.th[i], keep)) return false
      if (i === path.n - 1) return true
    }
  }
  const towed = (path) => haul(path, { base: B.axle, bar: LENGTH, hook: tug.hook, rear: REAR, axles: AXLES })

  // things: what stands on deck, without the one that moves (and its tractor).
  // Returns {legs: [{dir, path}], length, looked, ms} or null. A leg with dir -1 is
  // driven from the end of its path to the start. spread: metres rolled with open wings.
  // to: a place, or several in the order they are liked, or each with its cost in metres. One
  // search looks for all of them. tail: metres straight ahead at the end.
  function find(mode, from, to, things, options = {}) {
    const began = performance.now(),
      now = look(things),
      done = (r) => r && { ...r, length: r.legs.reduce((s, l) => s + l.path.length, 0), ms: performance.now() - began }
    const all = [to].flat().filter((p) => free(now, mode, p.x, p.z, p.heading, 0, false)).map((p, i) => ({ ...p, cost: p.cost ?? 4 * i }))
    if (!all.length) return null
    if (mode === 'taxi' && options.quick) {
      if (!open_(now, from, false) && !all.some((p) => Math.hypot(p.x - from.x, p.z - from.z) < 30)) return null
      const some = all.filter((p) => open_(now, p, true) || Math.hypot(p.x - from.x, p.z - from.z) < 30)
      if (!some.length) return null
      all.splice(0, Infinity, ...some)
    }
    if (mode === 'taxi') return done(search(now, mode, from, all, options) || (options.quick ? null : search(now, mode, from, all, { ...options, lean: 1.1, limit: 120000 })))
    // Pushed backwards into the goal, which is searched from there: out of the narrow
    // spot in every way, and then forwards from the start to the best of these places.
    const places = all.flatMap((p) => outOf(now, mode, p).map((q) => ((q.cost += p.cost), q))).filter((q) => arrivable(now, mode, q) && pathFree(now, mode, q.path())),
      ends = [...all, ...places],
      total = (r) => r.legs.reduce((s, l) => s + l.path.length, 0) + (r.goal ? r.goal.cost : 0)
    // Leaning hard on the goal is quick, leaning less finds shorter ways. The better one counts.
    let met = null
    for (const [lean, limit] of [[2.2, 12000], [1.4, 12000], [1.7, 40000]]) {
      if (met ? limit > 12000 || options.quick : options.quick && limit > 12000) break
      // A second look for a shorter way only when the first one was a long detour.
      if (options.quick && lean < 2 && !met) break
      const other = search(now, mode, from, ends, { ...options, only: 1, lean, limit })
      if (other && (!met || total(other) < total(met))) met = other
    }
    if (met) {
      if (met.goal) met.legs.push({ dir: -1, path: met.goal.path() })
      return done(met)
    }
    if (options.quick) return null
    // The last way out for a narrow place: look much longer before giving up.
    if (options.patient) {
      const slow = search(now, mode, from, ends, { ...options, only: 1, lean: 1.2, limit: 200000, most: 20000 })
      if (slow) {
        if (slow.goal) slow.legs.push({ dir: -1, path: slow.goal.path() })
        return done(slow)
      }
    }
    // Or any mixture of both.
    const found = search(now, mode, all[0], [{ ...from, cost: 0 }], options)
    if (found) found.legs = found.legs.reverse().map((l) => ({ ...l, dir: -l.dir }))
    return done(found)
  }
  // Can an aircraft roll 24 m away from here (back false), or have come here over 24 m (back
  // true)? It runs for the open first, so a yes is quick, and a no means a closed place. That
  // answers most of the questions that have no way at all.
  function open_(now, p, back) {
    const M = modeOf('taxi', B),
      prims = road('taxi', B),
      turned = back ? Math.PI : 0,
      stack = [[p.x, p.z, p.heading + turned, 0]],
      shut = new Set()
    for (let n = 0; stack.length && n < 1500; n++) {
      // Of the last few the one that came farthest.
      let best = stack.length - 1,
        far = -1
      for (let i = stack.length - 1; i >= 0 && i > stack.length - 7; i--) {
        const d = Math.hypot(stack[i][0] - p.x, stack[i][1] - p.z)
        if (d > far) (far = d), (best = i)
      }
      if (far > 24) return true
      const [x0, z0, h0, k0] = stack.splice(best, 1)[0],
        id = Math.floor(x0) + ',' + Math.floor(z0) + ',' + Math.round((h0 * 18) / Math.PI) + ',' + k0
      if (shut.has(id)) continue
      shut.add(id)
      const c = Math.cos(h0),
        s = Math.sin(h0)
      for (const q of prims[k0 + 2]) {
        const x = x0 + c * q.x - s * q.y,
          z = z0 - s * q.x - c * q.y,
          h = h0 + q.h
        if (free(now, 'taxi', x, z, h - turned, 0, false)) stack.push([x, z, h, q.to])
      }
    }
    return stack.length > 0
  }
  // Could a vehicle have come here forwards? Look back along three curves.
  function arrivable(now, mode, p) {
    const { radius } = modeOf(mode, B),
      far = mode === 'drive' ? 6 : 36
    return [0, 1, -1].some((side) => {
      for (let s = far / 6; s <= far; s += far / 6) {
        const a = (side * s) / (radius * 1.3),
          u = side ? Math.sin(Math.abs(a)) * radius * 1.3 : s,
          v = side ? side * (1 - Math.cos(a)) * radius * 1.3 : 0,
          c = Math.cos(p.heading),
          q = Math.sin(p.heading)
        // Backwards by u, and v to port.
        if (!free(now, mode === 'tow' ? 'taxi' : mode, p.x - c * u - q * v, p.z + q * u - c * v, p.heading - a, 0, false)) return false
      }
      return true
    })
  }
  // Places with straight wheels that can be reached forwards from a spot.
  function outOf(now, mode, spot, far = 60) {
    const M = modeOf(mode, B),
      prims = road(mode, B),
      rows = [{ ...spot, h: spot.heading, k: 0, g: 0, up: null, way: null }],
      open = new Heap(),
      shut = new Set(),
      kept = new Map(),
      list = []
    open.push(0, 0)
    while (open.size && rows.length < 9000) {
      const a = rows[open.pop()],
        id = Math.floor(a.x) + ',' + Math.floor(a.z) + ',' + Math.round((a.h * 36) / Math.PI) + ',' + a.k
      if (shut.has(id)) continue
      shut.add(id)
      if (a.k === 0 && a.g >= M.step) {
        // One for each three metres and fifteen degrees is enough.
        const near = Math.floor(a.x / 3) + ',' + Math.floor(a.z / 3) + ',' + Math.round((a.h * 12) / Math.PI)
        if (!kept.has(near)) {
          kept.set(near, a)
          list.push(a)
        }
      }
      if (a.g >= far) continue
      const c = Math.cos(a.h),
        s = Math.sin(a.h)
      for (const p of prims[a.k + 2]) {
        if (p.dir < 0 || wobble(a.way, p)) continue
        const x = a.x + c * p.x - s * p.y,
          z = a.z - s * p.x - c * p.y,
          h = a.h + p.h,
          k = p.to / M.radius / 2
        if (!free(now, mode, x, z, h, k, false) || !free(now, mode, a.x + c * p.half[0] - s * p.half[1], a.z - s * p.half[0] - c * p.half[1], a.h + p.half[2], k, false)) continue
        rows.push({ x, z, h, k: p.to, g: a.g + M.step * (1 + 0.1 * Math.abs(p.to)), up: a, way: p })
        open.push(rows.length - 1, rows.at(-1).g)
      }
    }
    return list.map((a) => ({
      x: a.x,
      z: a.z,
      heading: a.h,
      cost: 1.4 * a.g + 6,
      path() {
        const ways = []
        for (let b = a; b.up; b = b.up) ways.unshift(b.way)
        this.made ??= ((q) => (mode === 'tow' ? towed(q) : q))(assemble(mode, spot, ways, null)[0].path)
        return this.made
      },
    }))
  }
  // goals: places to end at, each with what it costs to go on from there.
  function search(now, mode, from, goals, { spread = 0, limit = 60000, lean = 1.6, only = 0, tail = 0.5, quick = false, most = quick ? 900 : 1500 } = {}) {
    const M = modeOf(mode, B),
      prims = road(mode, B),
      { ramp } = M
    const guess = flood(now, mode, goals)
    // One row for each place that was reached.
    const X = [from.x],
      Z = [from.z],
      H = [from.heading],
      K = [0],
      G = [0],
      R = [0], // metres rolled
      UP = [-1],
      WAY = [null],
      DIR = [0],
      best = new Map(),
      open = new Heap(),
      shut = new Set()
    const key = (x, z, h, k, dir) => {
      const t = ((Math.round((h * TURNS) / (2 * Math.PI)) % TURNS) + TURNS) % TURNS
      return ((Math.floor(z - Z0) * 400 + Math.floor(x - X0)) * TURNS + t) * 10 + (k + 2) * 2 + (dir < 0 ? 1 : 0)
    }
    const start = guess(from.x, from.z)
    if (!Number.isFinite(start)) return null
    open.push(0, start)
    let looked = 0,
      tries = 0
    const finish = (id, last) => {
      const steps = []
      for (let i = id; UP[i] >= 0; i = UP[i]) steps.unshift(i)
      const legs = assemble(mode, from, steps.map((i) => WAY[i]), last)
      if (mode === 'tow')
        for (const l of legs) {
          l.path = towed(l.path)
          if (!pathFree(now, mode, l.path)) return null
        }
      else if (mode === 'taxi' && !legs.every((l) => pathFree(now, mode, l.path, spread))) return null
      return { legs, looked }
    }
    // Smooth and exact from here to a goal, if that way is free.
    function straightTo(id) {
      const here = { x: X[id], z: Z[id], heading: H[id] },
        room = 60 + 1.6 * guess(here.x, here.z),
        some = goals.length < 7 ? goals : [...goals].sort((a, b) => a.cost - b.cost + Math.hypot(a.x - here.x, a.z - here.z) - Math.hypot(b.x - here.x, b.z - here.z)).slice(0, 5)
      let best_ = null
      for (const goal of some)
        for (const radius of [M.radius * 1.5, M.radius])
          for (const dir of M.back ? [1, -1] : [1]) {
            if (only && dir !== only) continue
            const a = dir > 0 ? here : goal,
              b = dir > 0 ? goal : here
            for (const c of candidates(a, b, { radius, ramp, lead: mode === 'tow' ? 3.5 : 0.3, tail: mode === 'tow' ? 3 : tail, longest: room, most: 1.25 * Math.PI, rows: 90 }).slice(0, 3)) {
              const cost = c.length + (goal.cost || 0)
              if (best_ && best_.cost <= cost) continue
              let path = trace(c, 0.25)
              // The aircraft alone first, that is quick. Then with its tractor.
              if (!pathFree(now, mode === 'tow' ? 'taxi' : mode, path, Math.max(0, spread - R[id]))) continue
              if (mode === 'tow' && !pathFree(now, mode, (path = towed(path)))) continue
              const done = finish(id, { dir, path })
              if (done) best_ = { ...done, goal: goal.path && goal, cost }
            }
          }
      return best_
    }
    while (open.size && X.length < limit && tries < most) {
      const id = open.pop(),
        here = key(X[id], Z[id], H[id], K[id], DIR[id])
      if (shut.has(here)) continue
      shut.add(here)
      looked++
      const togo = guess(X[id], Z[id])
      // Often when close, now and then from far away.
      if (K[id] === 0 && looked % Math.max(1, Math.round(togo / 12)) === 0) {
        tries++
        const done = straightTo(id)
        if (done) return done
      }
      const c = Math.cos(H[id]),
        s = Math.sin(H[id])
      for (const p of prims[K[id] + 2]) {
        // Stop and straighten the wheels before going the other way.
        if (only && p.dir !== only) continue
        if (wobble(WAY[id], p)) continue
        if (DIR[id] && p.dir !== DIR[id] && (K[id] || p.to)) continue
        const x = X[id] + c * p.x - s * p.y,
          z = Z[id] - s * p.x - c * p.y,
          h = H[id] + p.h,
          x1 = X[id] + c * p.half[0] - s * p.half[1],
          z1 = Z[id] - s * p.half[0] - c * p.half[1],
          rolled = R[id] + M.step,
          wings = rolled < spread
        if (!Number.isFinite(guess(x, z))) continue
        const g =
            G[id] +
            M.step * (p.dir > 0 ? 1 : mode === 'tow' ? 1.3 : 1.6) * (1 + 0.12 * Math.abs(p.to)) +
            (DIR[id] && p.dir !== DIR[id] ? 8 : 0) +
            Math.abs(p.to - p.from) * 0.3,
          n = key(x, z, h, p.to, p.dir)
        if (shut.has(n) || best.get(n) <= g) continue
        const k0 = p.to / M.radius / 2
        if (!free(now, mode, x, z, h, k0, wings) || !free(now, mode, x1, z1, H[id] + p.half[2], k0, wings)) continue
        best.set(n, g)
        X.push(x)
        Z.push(z)
        H.push(h)
        K.push(p.to)
        G.push(g)
        R.push(rolled)
        UP.push(id)
        WAY.push(p)
        DIR.push(p.dir)
        open.push(X.length - 1, g + lean * guess(x, z))
      }
    }
    return null
  }
  // The pieces as one smooth path for each direction, points 0.25 m apart.
  function assemble(mode, from, ways, last) {
    const { step, radius } = modeOf(mode, B),
      top = 1 / radius / 2,
      legs = []
    let x = from.x,
      z = from.z,
      h = from.heading,
      leg = null
    const n = step / 0.25
    for (const p of ways) {
      if (!leg || leg.dir !== p.dir) legs.push((leg = { dir: p.dir, rows: [[x, z, h, p.from * top]] }))
      for (let i = 1; i <= n; i++) {
        // Four small steps between two points, as exact as the pieces themselves.
        for (let j = 0; j < 4; j++) {
          const d = (p.dir * 0.25) / 4,
            k = (u) => (p.from + (p.to - p.from) * ease((i - 1 + (j + u) / 4) / n)) * top,
            mid = h + (d / 2) * k(0.25)
          x += Math.cos(mid) * d
          z -= Math.sin(mid) * d
          h += d * k(0.5)
        }
        leg.rows.push([x, z, h, (p.from + (p.to - p.from) * ease(i / n)) * top])
      }
    }
    if (!last) return legs.map(({ dir, rows }) => ({ dir, path: even(rows) }))
    const { path, dir } = last
    if (!leg || leg.dir !== dir) legs.push((leg = { dir, rows: [] }))
    const rows = []
    for (let i = 0; i < path.n; i++) rows.push([path.x[i], path.z[i], path.heading[i], path.k[i]])
    if (dir < 0) rows.reverse()
    if (leg.rows.length) rows.shift()
    leg.rows.push(...rows)
    return legs.map(({ dir, rows }) => ({ dir, path: even(dir < 0 ? rows.reverse() : rows) }))
  }
  // Can an aircraft leave this spot with a tractor, and get `far` metres away? Runs for the
  // open first and stops at the first place that will do.
  function leaves(spot, things, far = 14) {
    const now = look(things),
      M = modeOf('tow', B),
      prims = road('tow', B),
      rows = [{ x: spot.x, z: spot.z, h: spot.heading, k: 0, g: 0, up: null, way: null }],
      shut = new Set()
    let tried = 0
    for (let n = 0; rows.length && n < 2500 && tried < 60; n++) {
      let best = rows.length - 1,
        most = -Infinity
      for (let i = rows.length - 1; i >= 0 && i > rows.length - 9; i--) {
        const d = Math.hypot(rows[i].x - spot.x, rows[i].z - spot.z) - 3 * Math.abs(rows[i].k)
        if (d > most) (most = d), (best = i)
      }
      const a = rows.splice(best, 1)[0],
        id = Math.floor(a.x / 1.5) + ',' + Math.floor(a.z / 1.5) + ',' + Math.round((a.h * 24) / Math.PI) + ',' + a.k
      if (shut.has(id)) continue
      shut.add(id)
      if (a.k === 0 && Math.hypot(a.x - spot.x, a.z - spot.z) > far) {
        tried++
        const ways = []
        for (let b = a; b.up; b = b.up) ways.unshift(b.way)
        if (arrivable(now, 'tow', { x: a.x, z: a.z, heading: a.h }) && pathFree(now, 'tow', towed(assemble('tow', spot, ways, null)[0].path))) return 1
      }
      if (a.g > Math.max(45, 2 * far)) continue
      const c = Math.cos(a.h),
        s = Math.sin(a.h)
      for (const p of prims[a.k + 2]) {
        if (p.dir < 0 || wobble(a.way, p)) continue
        const x = a.x + c * p.x - s * p.y,
          z = a.z - s * p.x - c * p.y,
          h = a.h + p.h,
          k = p.to / M.radius / 2
        if (!free(now, 'tow', x, z, h, k, false) || !free(now, 'tow', a.x + c * p.half[0] - s * p.half[1], a.z - s * p.half[0] - c * p.half[1], a.h + p.half[2], k, false)) continue
        rows.push({ x, z, h, k: p.to, g: a.g + M.step, up: a, way: p })
      }
    }
    return 0
  }
  // Is a way that was found before still free, with other things on deck?
  const still = (mode, way, things) => way.legs.every((l) => pathFree(look(things), mode, l.path))
  // Every question names the type of aircraft, or means the F/A-18F.
  const as = (type, ask) => {
    B = BODIES[type] || BODIES.F18F
    const r = ask()
    B = BODIES.F18F
    return r
  }
  return {
    find: (mode, from, to, things, options = {}) => as(options.type, () => find(mode, from, to, things, options)),
    leaves: (spot, things, far, type) => as(type, () => leaves(spot, things, far)),
    open: (p, things, type) => as(type, () => open_(look(things), p, false)),
    still: (mode, way, things, type) => as(type, () => still(mode, way, things)),
    free: (mode, p, things, spread = false, type) => as(type, () => free(look(things), mode, p.x, p.z, p.heading, 0, spread)),
    // Where a tractor stands with its bar on.
    berth: (p, type) => as(type, () => ahead(p.x, p.z, p.heading, 0)),
    surface,
  }
}
// Rows [x, z, heading, curvature] as a path of path.js, with the same distance between all points.
function even(rows) {
  const s = [0]
  for (let i = 1; i < rows.length; i++) {
    s.push(s[i - 1] + Math.hypot(rows[i][0] - rows[i - 1][0], rows[i][1] - rows[i - 1][1]))
    const turn = rows[i][2] - rows[i - 1][2]
    rows[i][2] -= 2 * Math.PI * Math.round(turn / (2 * Math.PI))
  }
  const length = s.at(-1),
    n = Math.max(3, Math.ceil(length / 0.25) + 1),
    out = { n, length, step: length / (n - 1), x: new Float64Array(n), z: new Float64Array(n), heading: new Float64Array(n), k: new Float64Array(n) }
  let j = 0
  for (let i = 0; i < n; i++) {
    const at = (length * i) / (n - 1)
    while (j < rows.length - 2 && s[j + 1] < at) j++
    const f = Math.min(1, Math.max(0, (at - s[j]) / (s[j + 1] - s[j] || 1))),
      [a, b] = [rows[j], rows[j + 1]]
    out.x[i] = a[0] + (b[0] - a[0]) * f
    out.z[i] = a[1] + (b[1] - a[1]) * f
    out.heading[i] = a[2] + (b[2] - a[2]) * f
    out.k[i] = a[3] + (b[3] - a[3]) * f
  }
  return out
}
