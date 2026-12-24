// The skeleton of the crew, posed on the processor. Motions are stored as the turn of each
// bone against its parent, so a blend of two motions bends the joints and never shortens an
// arm. Feet that have a place on the deck stay there: the leg follows by inverse kinematics.
// Space of one person: metres, +Y up, facing +Z, the left hand is at +X, the deck is at y 0.

const { hypot, min, max, sin, cos, sqrt, floor, abs, PI } = Math
const ease = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * t * (10 - 15 * t + 6 * t * t))

/** info: Crew-Motion.json, buffer: Crew-Motion.bin, max: number of people. */
export function createRig(info, buffer, max_ = 64) {
  const src = new Int16Array(buffer),
    N = info.bones.length,
    ROW = N * 4 + 4,
    above = info.above,
    rest = new Float32Array(info.rest.flat()),
    off = new Float32Array(N * 3),
    id = Object.fromEntries(info.bones.map((b, i) => [b, i])),
    out = new Float32Array(max_ * N * 12)
  for (let b = 1; b < N; b++) for (let k = 0; k < 3; k++) off[b * 3 + k] = rest[b * 3 + k] - rest[above[b] * 3 + k]
  const LEG = ['l', 'r'].map((s) => ({ thigh: id['thigh_' + s], calf: id['calf_' + s], foot: id['foot_' + s], ball: id['ball_' + s] }))
  for (const g of LEG) {
    g.l1 = hypot(off[g.calf * 3], off[g.calf * 3 + 1], off[g.calf * 3 + 2])
    g.l2 = hypot(off[g.foot * 3], off[g.foot * 3 + 1], off[g.foot * 3 + 2])
  }
  const SPINE = id.spine_03,
    NECK = id.neck_01,
    HEAD = id.head,
    // Bones whose turn is not needed to know where the feet are
    CORE = [id.pelvis, ...LEG.flatMap((g) => [g.thigh, g.calf, g.foot, g.ball])]

  // ------------------------------------------------------------------ sampling
  const pose = () => ({ q: new Float32Array(N * 4), p: new Float32Array(3) })
  const row = (c, i) => (c.start + (c.once ? min(max(i, 0), c.frames - 1) : ((i % c.frames) + c.frames) % c.frames)) * ROW
  /** Pose of a clip at a time, on a curve through four stored frames. */
  function sample(name, t, o, bones) {
    const c = info.clips[name],
      f = t * info.fps,
      i = floor(f),
      u = f - i,
      r0 = row(c, i - 1),
      r1 = row(c, i),
      r2 = row(c, i + 1),
      r3 = row(c, i + 2),
      u2 = u * u,
      u3 = u2 * u,
      w0 = -0.5 * u3 + u2 - 0.5 * u,
      w1 = 1.5 * u3 - 2.5 * u2 + 1,
      w2 = -1.5 * u3 + 2 * u2 + 0.5 * u,
      w3 = 0.5 * u3 - 0.5 * u2,
      q = o.q,
      n = bones ? bones.length : N
    for (let j = 0; j < n; j++) {
      const b = (bones ? bones[j] : j) * 4,
        x = src[r1 + b],
        y = src[r1 + b + 1],
        z = src[r1 + b + 2],
        w = src[r1 + b + 3],
        side = (r) => (src[r + b] * x + src[r + b + 1] * y + src[r + b + 2] * z + src[r + b + 3] * w < 0 ? -1 : 1),
        a0 = w0 * side(r0),
        a2 = w2 * side(r2),
        a3 = w3 * side(r3),
        X = a0 * src[r0 + b] + w1 * x + a2 * src[r2 + b] + a3 * src[r3 + b],
        Y = a0 * src[r0 + b + 1] + w1 * y + a2 * src[r2 + b + 1] + a3 * src[r3 + b + 1],
        Z = a0 * src[r0 + b + 2] + w1 * z + a2 * src[r2 + b + 2] + a3 * src[r3 + b + 2],
        W = a0 * src[r0 + b + 3] + w1 * w + a2 * src[r2 + b + 3] + a3 * src[r3 + b + 3],
        l = 1 / sqrt(X * X + Y * Y + Z * Z + W * W)
      q[b] = X * l
      q[b + 1] = Y * l
      q[b + 2] = Z * l
      q[b + 3] = W * l
    }
    const e = N * 4
    for (let k = 0; k < 3; k++) o.p[k] = (w0 * src[r0 + e + k] + w1 * src[r1 + e + k] + w2 * src[r2 + e + k] + w3 * src[r3 + e + k]) / 8192
    return o
  }
  /** a becomes a mix of a and b. */
  function mix(a, b, k) {
    const p = a.q,
      q = b.q
    for (let i = 0; i < N * 4; i += 4) {
      const s = p[i] * q[i] + p[i + 1] * q[i + 1] + p[i + 2] * q[i + 2] + p[i + 3] * q[i + 3] < 0 ? -k : k,
        x = p[i] * (1 - k) + q[i] * s,
        y = p[i + 1] * (1 - k) + q[i + 1] * s,
        z = p[i + 2] * (1 - k) + q[i + 2] * s,
        w = p[i + 3] * (1 - k) + q[i + 3] * s,
        l = 1 / sqrt(x * x + y * y + z * z + w * w)
      p[i] = x * l
      p[i + 1] = y * l
      p[i + 2] = z * l
      p[i + 3] = w * l
    }
    for (let i = 0; i < 3; i++) a.p[i] += (b.p[i] - a.p[i]) * k
  }

  // ------------------------------------------------------------------ turns and places
  // D: turn of a bone since the rest pose, H: place of its joint.
  const D = new Float32Array(N * 4),
    H = new Float32Array(N * 3)
  const mul = (o, i, a, j, b, k) => {
    const ax = a[j], ay = a[j + 1], az = a[j + 2], aw = a[j + 3], bx = b[k], by = b[k + 1], bz = b[k + 2], bw = b[k + 3]
    o[i] = aw * bx + ax * bw + ay * bz - az * by
    o[i + 1] = aw * by - ax * bz + ay * bw + az * bx
    o[i + 2] = aw * bz + ax * by - ay * bx + az * bw
    o[i + 3] = aw * bw - ax * bx - ay * by - az * bz
  }
  // o[i..] = p[j..] + the vector v[k..] turned by q[n..]
  const reach = (o, i, p, j, q, n, v, k) => {
    const x = q[n], y = q[n + 1], z = q[n + 2], w = q[n + 3], vx = v[k], vy = v[k + 1], vz = v[k + 2],
      tx = 2 * (y * vz - z * vy), ty = 2 * (z * vx - x * vz), tz = 2 * (x * vy - y * vx)
    o[i] = p[j] + vx + w * tx + y * tz - z * ty
    o[i + 1] = p[j + 1] + vy + w * ty + z * tx - x * tz
    o[i + 2] = p[j + 2] + vz + w * tz + x * ty - y * tx
  }
  const extra = new Float32Array(4)
  // Turn everything from this bone on by yaw and pitch, in the space of the person.
  function twist(b, yaw, pitch) {
    const a = yaw / 2,
      c = pitch / 2
    extra[0] = cos(a) * sin(c)
    extra[1] = sin(a) * cos(c)
    extra[2] = -sin(a) * sin(c)
    extra[3] = cos(a) * cos(c)
    mul(D, b * 4, extra, 0, D, b * 4)
  }
  function place(o, b) {
    const a = above[b]
    if (a < 0) {
      D[0] = D[1] = D[2] = 0
      D[3] = 1
      H[0] = H[1] = H[2] = 0
      return
    }
    mul(D, b * 4, D, a * 4, o.q, b * 4)
    if (b === CORE[0]) for (let k = 0; k < 3; k++) H[b * 3 + k] = o.p[k]
    else reach(H, b * 3, H, a * 3, D, a * 4, off, b * 3)
  }

  // ------------------------------------------------------------------ feet
  const near = pose()
  const foot = () => ({ x: 0, y: 0, z: 0, q: new Float32Array(4) })
  /** Both feet of a clip at a time: place of the ankle and turn of the foot. */
  function feet(name, t, o = [foot(), foot()]) {
    sample(name, t, near, CORE)
    place(near, 0)
    for (const b of CORE) place(near, b)
    LEG.forEach((g, i) => read(g, o[i]))
    return o
  }
  function read(g, o) {
    const b = g.foot
    o.x = H[b * 3]
    o.y = H[b * 3 + 1]
    o.z = H[b * 3 + 2]
    for (let k = 0; k < 4; k++) o.q[k] = D[b * 4 + k]
  }
  const axis = new Float32Array(4)
  // Turn bone b so that the direction (ax ay az) becomes (bx by bz). Both have length 1.
  function swing(b, ax, ay, az, bx, by, bz) {
    let x = ay * bz - az * by,
      y = az * bx - ax * bz,
      z = ax * by - ay * bx,
      w = 1 + ax * bx + ay * by + az * bz
    const l = 1 / max(1e-9, hypot(x, y, z, w))
    axis[0] = x * l
    axis[1] = y * l
    axis[2] = z * l
    axis[3] = w * l
    mul(D, b * 4, axis, 0, D, b * 4)
  }
  /** Bring a foot to its place and let the knee keep the side it bends to. */
  function leg(g, t) {
    const h = g.thigh * 3,
      k = g.calf * 3,
      f = g.foot * 3
    let dx = t.x - H[h], dy = t.y - H[h + 1], dz = t.z - H[h + 2]
    const far = hypot(dx, dy, dz),
      full = (g.l1 + g.l2) * 0.9998,
      L = max(abs(g.l1 - g.l2) + 0.02, min(far, full))
    dx /= far
    dy /= far
    dz /= far
    // Knee direction: where it is now, seen from the line hip to ankle, turned halfway with the foot
    let ox = H[f] - H[h], oy = H[f + 1] - H[h + 1], oz = H[f + 2] - H[h + 2]
    const ol = hypot(ox, oy, oz)
    ox /= ol
    oy /= ol
    oz /= ol
    let kx = H[k] - H[h], ky = H[k + 1] - H[h + 1], kz = H[k + 2] - H[h + 2]
    const kd = kx * ox + ky * oy + kz * oz
    kx -= kd * ox
    ky -= kd * oy
    kz -= kd * oz
    const kl = hypot(kx, ky, kz),
      soft = max(0, 0.012 - kl) // a straight leg has no knee direction: use the front of the pelvis
    if (soft > 0) {
      const p = 4 * CORE[0]
      kx += soft * 2 * (D[p] * D[p + 2] + D[p + 3] * D[p + 1])
      ky += soft * 2 * (D[p + 1] * D[p + 2] - D[p + 3] * D[p])
      kz += soft * (1 - 2 * (D[p] * D[p] + D[p + 1] * D[p + 1]))
    }
    if (t.yaw) {
      const c = cos(t.yaw / 2), s = sin(t.yaw / 2), x = kx
      kx = c * x + s * kz
      kz = c * kz - s * x
    }
    const kn = kx * dx + ky * dy + kz * dz
    kx -= kn * dx
    ky -= kn * dy
    kz -= kn * dz
    const m = 1 / max(1e-6, hypot(kx, ky, kz)),
      along = (g.l1 * g.l1 + L * L - g.l2 * g.l2) / (2 * L),
      side = sqrt(max(0, g.l1 * g.l1 - along * along)) * m,
      nx = dx * along + kx * side,
      ny = dy * along + ky * side,
      nz = dz * along + kz * side
    swing(g.thigh, (H[k] - H[h]) / g.l1, (H[k + 1] - H[h + 1]) / g.l1, (H[k + 2] - H[h + 2]) / g.l1, nx / g.l1, ny / g.l1, nz / g.l1)
    swing(g.calf, (H[f] - H[k]) / g.l2, (H[f + 1] - H[k + 1]) / g.l2, (H[f + 2] - H[k + 2]) / g.l2, (dx * L - nx) / g.l2, (dy * L - ny) / g.l2, (dz * L - nz) / g.l2)
    H[k] = H[h] + nx
    H[k + 1] = H[h + 1] + ny
    H[k + 2] = H[h + 2] + nz
    H[f] = H[h] + dx * L
    H[f + 1] = H[h + 1] + dy * L
    H[f + 2] = H[h + 2] + dz * L
    for (let i = 0; i < 4; i++) D[g.foot * 4 + i] = t.q[i]
  }
  const slerp = (o, a, b, k) => {
    const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -k : k
    let l = 0
    for (let i = 0; i < 4; i++) l += (o[i] = a[i] * (1 - k) + b[i] * s) ** 2
    l = 1 / sqrt(l)
    for (let i = 0; i < 4; i++) o[i] *= l
  }

  // ------------------------------------------------------------------ one person
  const A = pose(),
    B = pose(),
    fa = [foot(), foot()],
    fb = [foot(), foot()],
    want = [foot(), foot()],
    REACH = 0.9965
  /**
   * n: row in the texture. p: { clip, time, clipB, timeB, mix, over, overTime, overMix, yaw, pitch, steps }.
   * steps, from gait.js: where both feet are, in the space of the person.
   */
  function solve(n, p) {
    const blend = p.clipB && p.mix > 0 ? min(1, p.mix) : 0
    sample(p.clip, p.time, A)
    let plant = null
    if (blend) {
      if (!p.steps) {
        feet(p.clip, p.time, fa)
        feet(p.clipB, p.timeB, fb)
        // Two standing motions with the feet in different places: one small step after the other.
        plant = want
        for (let i = 0; i < 2; i++) {
          const a = fa[i],
            b = fb[i],
            u = ease(blend * 1.9 - i * 0.9),
            d = hypot(b.x - a.x, b.z - a.z),
            o = want[i]
          o.x = a.x + (b.x - a.x) * u
          o.z = a.z + (b.z - a.z) * u
          o.y = a.y + (b.y - a.y) * u + min(0.06, d * 0.45) * 4 * u * (1 - u)
          o.yaw = 0
          slerp(o.q, a.q, b.q, u)
        }
      }
      sample(p.clipB, p.timeB, B)
      mix(A, B, blend)
    }
    // A walk on top of the standing motions
    if (p.over && p.overMix > 0) mix(A, sample(p.over, p.overTime, B), p.overMix)
    plant = p.steps || plant
    if (plant) {
      // The hips come down when a foot would be out of reach.
      place(A, 0)
      place(A, CORE[0])
      let drop = 0
      const e = 0.006 + 0.03 * (p.over ? p.overMix : 0)
      for (let i = 0; i < 2; i++) {
        const g = LEG[i],
          t = plant[i],
          h = g.thigh * 3
        place(A, g.thigh)
        place(A, g.calf)
        place(A, g.foot)
        // Someone who stands with a straight leg may keep it.
        const full = max((g.l1 + g.l2) * REACH, (1 - (p.over ? p.overMix : 0)) * min((g.l1 + g.l2) * 0.9997, hypot(H[g.foot * 3] - H[h], H[g.foot * 3 + 1] - H[h + 1], H[g.foot * 3 + 2] - H[h + 2]))),
          flat = min(full * 0.98, hypot(t.x - H[h], t.z - H[h + 2])),
          over = H[h + 1] - t.y - sqrt(full * full - flat * flat)
        // Rounded, so that the hips do not jerk when the limit is met.
        drop = max(drop, over > e ? over : over < -e ? 0 : (over + e) ** 2 / (4 * e))
      }
      A.p[1] -= drop
    }
    const yaw = p.yaw || 0,
      pitch = p.pitch || 0
    for (let b = 0; b < N; b++) {
      place(A, b)
      // Looking around starts in the chest and ends in the head.
      if (b === SPINE && yaw) twist(b, yaw * 0.14, 0)
      else if (b === NECK && (yaw || pitch)) twist(b, yaw * 0.32, pitch * 0.35)
      else if (b === HEAD && (yaw || pitch)) twist(b, yaw * 0.54, pitch * 0.65)
      if (plant)
        for (let i = 0; i < 2; i++)
          if (b === LEG[i].foot) leg(LEG[i], plant[i])
    }
    write(n)
  }
  // Rows of the matrix that takes a point of the rest pose to its place.
  function write(n) {
    let o = n * N * 12
    for (let b = 0; b < N; b++, o += 12) {
      const i = b * 4, x = D[i], y = D[i + 1], z = D[i + 2], w = D[i + 3], j = b * 3, rx = rest[j], ry = rest[j + 1], rz = rest[j + 2],
        a = 1 - 2 * (y * y + z * z), b1 = 2 * (x * y - w * z), c = 2 * (x * z + w * y),
        d = 2 * (x * y + w * z), e = 1 - 2 * (x * x + z * z), f = 2 * (y * z - w * x),
        g = 2 * (x * z - w * y), h = 2 * (y * z + w * x), k = 1 - 2 * (x * x + y * y)
      out[o] = a
      out[o + 1] = b1
      out[o + 2] = c
      out[o + 3] = H[j] - a * rx - b1 * ry - c * rz
      out[o + 4] = d
      out[o + 5] = e
      out[o + 6] = f
      out[o + 7] = H[j + 1] - d * rx - e * ry - f * rz
      out[o + 8] = g
      out[o + 9] = h
      out[o + 10] = k
      out[o + 11] = H[j + 2] - g * rx - h * ry - k * rz
    }
  }

  // ------------------------------------------------------------------ steps of a captured walk
  // For each half of the cycle: how far the foot is on its way, how high, and how it rolls.
  const curves = {}
  function curve(name) {
    if (curves[name]) return curves[name]
    const c = info.clips[name],
      T = c.frames / info.fps,
      M = 120,
      stride = c.speed * T,
      legs = LEG.map((_, i) => {
        const at = Array.from({ length: M }, (_, j) => {
            const [a, b] = feet(name, (j / M) * T), f = i ? b : a, q = f.q
            return { x: f.x, y: f.y, w: f.z + (stride * j) / M, pitch: 2 * Math.atan2(q[0], q[3]) }
          }),
          v = (j) => at[(j + 1) % M].w + (j + 1 >= M ? stride : 0) - at[j].w,
          moving = at.map((_, j) => v(j) > (0.3 * stride) / M),
          len = (j) => { let n = 0; while (n < M && moving[(j + n) % M]) n++; return n }
        // The longest stretch in which the foot travels is the swing.
        let lift = 0
        for (let j = 0; j < M; j++) if (moving[j] && !moving[(j + M - 1) % M] && len(j) > len(lift)) lift = j
        const swing = len(lift) / M,
          get = (j) => { const m = ((j % M) + M) % M, a = at[m]; return { ...a, w: a.w + stride * floor(j / M) } },
          mid = get(lift + round(M * (swing + 1) * 0.5)),
          K = 48
        const table = Array.from({ length: K + 1 }, (_, n) => {
          const x = lift + (n / K) * M, j = floor(x), u = x - j, a = get(j), b = get(j + 1), l = (k) => a[k] + (b[k] - a[k]) * u
          return [(l('w') - mid.w) / stride + 1, l('y') - mid.y, l('pitch') - mid.pitch]
        })
        return { lift: lift / M, swing, table, side: (i ? -1 : 1) * max(0.062, abs(mid.x)), height: mid.y, z: mid.w - (stride * (lift + round(M * (swing + 1) * 0.5))) / M }
      })
    return (curves[name] = { stride, T, speed: c.speed, legs })
  }
  const round = Math.round
  /** Value of a step table at c, 0 when the foot lifts, 1 when it lifts again. */
  const read3 = (table, c, k) => {
    const x = min(0.9999, max(0, c)) * (table.length - 1),
      i = floor(x)
    return table[i][k] + (table[i + 1][k] - table[i][k]) * (x - i)
  }
  return { solve, feet, curve, read: read3, slerp, out, bones: N, foot, id, joint: (b) => [H[b * 3], H[b * 3 + 1], H[b * 3 + 2]], ease, PI }
}
