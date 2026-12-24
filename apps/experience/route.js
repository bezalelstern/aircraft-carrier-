// Finds a drivable route for a tow tractor: a search over position and heading
// with the tractor's own turning circle, forward and in reverse (hybrid A*).
// Distances are metres, x and z are ship coordinates.
const CELL = 0.25,
  X0 = -20,
  Z0 = -60,
  NX = 1520,
  NZ = 480,
  STEP = 1,
  TURNS = 36,
  COARSE = 1,
  CX = 380,
  CZ = 120

// boxes: rectangles from obstacles.js. supported(x, z): can a wheel stand there?
export function createMap(boxes, supported) {
  const cells = new Uint8Array(NX * NZ)
  for (let j = 0; j < NZ; j++)
    for (let i = 0; i < NX; i++)
      if (!supported(X0 + (i + 0.5) * CELL, Z0 + (j + 0.5) * CELL))
        cells[j * NX + i] = 1
  for (const b of boxes) {
    const w = b.a * Math.abs(b.c) + b.b * Math.abs(b.s) + CELL,
      h = b.a * Math.abs(b.s) + b.b * Math.abs(b.c) + CELL
    for (let j = Math.max(0, ((b.z - h - Z0) / CELL) | 0); j < Math.min(NZ, (b.z + h - Z0) / CELL); j++)
      for (let i = Math.max(0, ((b.x - w - X0) / CELL) | 0); i < Math.min(NX, (b.x + w - X0) / CELL); i++) {
        const dx = X0 + (i + 0.5) * CELL - b.x,
          dz = Z0 + (j + 0.5) * CELL - b.z
        if (Math.abs(dx * b.c + dz * b.s) < b.a && Math.abs(dz * b.c - dx * b.s) < b.b)
          cells[j * NX + i] = 1
      }
  }
  return (x, z) => {
    const i = Math.floor((x - X0) / CELL),
      j = Math.floor((z - Z0) / CELL)
    return i < 0 || j < 0 || i >= NX || j >= NZ || cells[j * NX + i] === 1
  }
}

// A binary heap of node numbers ordered by cost.
function heap() {
  const ids = [],
    keys = []
  return {
    get size() {
      return ids.length
    },
    push(id, key) {
      let i = ids.length
      while (i) {
        const up = (i - 1) >> 1
        if (keys[up] <= key) break
        ids[i] = ids[up]
        keys[i] = keys[up]
        i = up
      }
      ids[i] = id
      keys[i] = key
    },
    pop() {
      const top = ids[0],
        id = ids.pop(),
        key = keys.pop(),
        n = ids.length
      if (n) {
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
      }
      return top
    },
  }
}

// vehicle: {rear, axles, back, front, half, lock}. Returns [{x,z,heading,dir,steer}]
// one metre apart, or null.
export function findRoute(from, to, blocked, vehicle, limit = 120000) {
  const { rear, axles, back, front, half, lock } = vehicle,
    edge = [
      [back, 0],
      [front, 0],
    ],
    n = Math.ceil((front - back) / 0.55)
  for (let i = 0; i <= n; i++)
    for (const v of [-half, half]) edge.push([back + ((front - back) * i) / n, v])
  const free = (x, z, h) => {
    const c = Math.cos(h),
      s = Math.sin(h)
    return !edge.some(([u, v]) => blocked(x + c * u - s * v, z - s * u - c * v))
  }
  if (!free(to.x, to.z, to.heading)) return null

  // Distance to the goal around the obstacles. Squeezing past one counts as longer.
  const tight = new Uint8Array(CX * CZ)
  for (let j = 0; j < CZ; j++)
    for (let i = 0; i < CX; i++) {
      const x = X0 + (i + 0.5) * COARSE,
        z = Z0 + (j + 0.5) * COARSE
      tight[j * CX + i] = blocked(x, z)
        ? 2
        : +(blocked(x + 1, z) || blocked(x - 1, z) || blocked(x, z + 1) || blocked(x, z - 1))
    }
  const far = new Float32Array(CX * CZ).fill(Infinity),
    at = (x, z) => Math.floor((z - Z0) / COARSE) * CX + Math.floor((x - X0) / COARSE),
    near = heap(),
    first = at(to.x, to.z)
  far[first] = 0
  near.push(first, 0)
  while (near.size) {
    const n = near.pop(),
      i = n % CX,
      j = (n / CX) | 0
    for (let q = -1; q <= 1; q++)
      for (let p = -1; p <= 1; p++) {
        const a = i + p,
          b = j + q
        if ((!p && !q) || a < 0 || b < 0 || a >= CX || b >= CZ) continue
        const k = b * CX + a,
          d = far[n] + Math.hypot(p, q) * COARSE * (tight[k] ? 3 : 1)
        if (tight[k] === 2 || d >= far[k]) continue
        far[k] = d
        near.push(k, d)
      }
  }
  const guess = (x, z) => far[at(x, z)]

  const nodes = [{ x: from.x, z: from.z, h: from.heading, g: 0, up: -1, dir: 0, steer: 0 }],
    best = new Map(),
    open = heap()
  const turn = (h) => ((Math.round((h * TURNS) / (2 * Math.PI)) % TURNS) + TURNS) % TURNS
  const key = (n) =>
    (Math.floor((n.z - Z0) / 0.75) * 512 + Math.floor((n.x - X0) / 0.75)) * TURNS + turn(n.h)
  const start = guess(from.x, from.z)
  open.push(0, Number.isFinite(start) ? start : 0)
  while (open.size && nodes.length < limit) {
    const id = open.pop(),
      n = nodes[id]
    if (n.done) continue
    n.done = true
    const miss = Math.hypot(n.x - to.x, n.z - to.z),
      off = Math.abs(Math.atan2(Math.sin(n.h - to.heading), Math.cos(n.h - to.heading)))
    if (miss < 0.7 && off < 0.16) {
      const path = []
      for (let i = id; i >= 0; i = nodes[i].up) path.unshift(nodes[i])
      return finish(path, to)
    }
    for (const dir of [1, -1])
      for (const steer of [-lock, 0, lock]) {
        const h = n.h + ((dir * STEP) / axles) * Math.tan(steer),
          m = (n.h + h) / 2,
          x = n.x - Math.cos(n.h) * rear + Math.cos(m) * dir * STEP + Math.cos(h) * rear,
          z = n.z + Math.sin(n.h) * rear - Math.sin(m) * dir * STEP - Math.sin(h) * rear
        // The start may touch something, so a parked tractor can get out.
        if (!free(x, z, h) && (n.g > 4 || free(n.x, n.z, n.h))) continue
        const togo = guess(x, z)
        if (!Number.isFinite(togo) && n.g > 4) continue
        const g =
            n.g +
            STEP * (dir > 0 ? 1 : 1.6) +
            (n.dir && n.dir !== dir ? 3 : 0) +
            Math.abs(steer - n.steer) * 0.6,
          next = { x, z, h, g, up: id, dir, steer },
          k = key(next)
        if (best.has(k) && best.get(k) <= g) continue
        best.set(k, g)
        nodes.push(next)
        // Leaning on the guess finds a good route soon, not always the best one.
        open.push(nodes.length - 1, g + (Number.isFinite(togo) ? 1.7 * togo : 0))
      }
  }
  return null
}

// Spread the small miss at the goal over the last metres.
function finish(path, to) {
  const last = path.at(-1),
    dx = to.x - last.x,
    dz = to.z - last.z,
    dh = Math.atan2(Math.sin(to.heading - last.h), Math.cos(to.heading - last.h)),
    n = path.length,
    span = Math.min(n - 1, 8) || 1
  return path.map((p, i) => {
    const k = Math.max(0, 1 - (n - 1 - i) / span),
      e = k * k * (3 - 2 * k)
    return {
      x: p.x + dx * e,
      z: p.z + dz * e,
      heading: p.h + dh * e,
      dir: p.dir,
      steer: p.steer,
    }
  })
}
