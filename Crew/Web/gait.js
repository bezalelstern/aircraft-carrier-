// Walking from one place to another, foot by foot. Every footprint is fixed before the
// person leaves, so a foot on the deck never slides, whether they start, turn or stop.
// A plan is a function of time: rewinding shows the same picture.
const { min, max, sin, cos, floor, hypot, ceil, round, abs, sign, PI } = Math
const wrap = (a) => Math.atan2(sin(a), cos(a))
const smooth = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t))
// Way covered at time t of T with a soft start and end of length a: 0 to 1.
const travel = (t, T, a) => {
  const v = 1 / (T - a), // speed in the middle
    up = (x) => v * a * (x * x * x - (x * x * x * x) / 2) // integral of the smooth start, x from 0 to 1
  if (t <= 0) return 0
  if (t >= T) return 1
  if (t < a) return up(t / a)
  if (t > T - a) return 1 - up((T - t) / a)
  return v * (a / 2 + (t - a))
}

/**
 * from, to: { x, z, heading }. size: { wide, tall, pace } of the person.
 * before, after: { clip, time } of the standing motion when they leave and when they arrive.
 * via: heading on the way. By default the direction of the way itself.
 * path: { length, at(u) } for a way that is not straight, u from 0 to 1, at(u) = { x, z, heading }
 * with a heading that does not jump.
 * seconds: how long it takes. The pace follows from it.
 */
export function planWalk(rig, o) {
  if (!o.seconds) return plan(rig, o)
  // The time goes down with the pace, so close in on the pace that takes this long.
  let lo = 0.4,
    hi = 2.2,
    best = plan(rig, { ...o, hurry: 1 })
  for (let i = 0; i < 9 && abs(best.T - o.seconds) > 0.05; i++) {
    const hurry = (lo + hi) / 2
    best = plan(rig, { ...o, hurry })
    if (best.T > o.seconds) lo = hurry
    else hi = hurry
  }
  return best
}
function plan(rig, { from, to, gait = 'walk', size, before, after, via, path, hurry = 1 }) {
  const c = rig.curve(gait),
    dx = to.x - from.x,
    dz = to.z - from.z,
    d = path ? path.length : hypot(dx, dz),
    way = path ? path.at(0).heading : d > 0.25 ? (via ?? Math.atan2(dx, dz)) : null,
    out = path ? path.at(1).heading : way, // heading at the end of the way
    first = wrap((way ?? to.heading) - from.heading),
    last = way == null ? 0 : wrap(to.heading - out),
    cadence = (size.pace * hurry * (gait === 'jog' ? 1 : 0.98)) / c.T, // cycles per second
    step = 0.5 / cadence,
    speed = c.speed * size.pace * hurry * size.wide,
    turnSteps = (a) => ceil(max(0, abs(a) - 0.12) / 0.95),
    n1 = turnSteps(first),
    n2 = turnSteps(last),
    soft = gait === 'jog' ? 0.75 : 0.9,
    // They set off while the turn is still going on, and begin the last turn before they stand.
    lead = max(0, n1 - 1) * step * 0.8,
    trail = max(0, n2 - 1) * step * 0.8,
    walk = d > 0.02 ? max(d / speed + soft, 2 * step) : 0,
    count = way == null ? max(2, n1 + 1) : max(2, ceil((lead + walk + trail) / step - 0.25)),
    pre = 0.6 * step, // the weight shifts and the first heel lifts
    T = pre + (count + 0.4) * step,
    go = way == null ? 0 : T - pre - 0.2 * step - lead - trail, // seconds on the move
    left = first >= 0 ? 0 : 1 // turning left starts with the left foot
  /** Where the body is. */
  function root(t, o = {}) {
    const s = go ? travel(t - pre * 0.6 - lead, go, min(soft, go * 0.45)) : 0,
      a = way == null ? smooth(t / T) : smooth(t / max(step * 1.6, n1 * step)),
      b = way == null ? 0 : smooth((t - (T - max(step * 1.6, n2 * step))) / max(step * 1.6, n2 * step))
    if (path) {
      const p = path.at(s)
      o.x = p.x
      o.z = p.z
      o.heading = from.heading + first * a + (p.heading - way) + last * b
      return o
    }
    o.x = from.x + dx * (way == null ? smooth(t / T) : s)
    o.z = from.z + dz * (way == null ? smooth(t / T) : s)
    o.heading = from.heading + first * a + last * b
    return o
  }
  const turned = (h, q) => {
    const s = sin(h / 2), w = cos(h / 2)
    return Float32Array.of(w * q[0] + s * q[2], w * q[1] + s * q[3], w * q[2] - s * q[0], w * q[3] - s * q[1])
  }
  // A footprint in the world: the foot of a standing person, or of someone walking by.
  const print = (r, f) => {
    const s = sin(r.heading), w = cos(r.heading), x = f.x * size.wide, z = f.z * size.wide
    return { x: r.x + w * x + s * z, z: r.z - s * x + w * z, y: f.y * size.tall, heading: r.heading, q: f.q }
  }
  const FLAT = Float32Array.of(0, 0, 0, 1),
    start = rig.feet(before.clip, before.time),
    end = rig.feet(after.clip, after.time),
    A = root(0),
    B = root(T),
    now = [print(A, start[0]), print(A, start[1])],
    steps = [[], []]
  for (let j = 0; j < count; j++) {
    const i = (j + left) % 2,
      l = c.legs[i],
      at = pre + j * step,
      land = at + l.swing * 2 * step,
      to = j >= count - 2 ? print(B, end[i]) : print(root(min(T, land + (1 - l.swing) * step)), { x: l.side, y: l.height, z: l.z, q: FLAT }),
      size_ = hypot(to.x - now[i].x, to.z - now[i].z),
      k = min(1.15, size_ / (c.stride * size.wide))
    steps[i].push({ at, from: now[i], to, k })
    now[i] = to
  }
  const feet = [{ ...rig.foot(), yaw: 0 }, { ...rig.foot(), yaw: 0 }],
    qa = new Float32Array(4),
    own = [rig.foot(), rig.foot()],
    late = {},
    later = {},
    SETTLE = 0.4
  /** Feet in the space of the person, for rig.solve. r: place of the body at t. */
  function stand(t, r) {
    for (let i = 0; i < 2; i++) {
      const l = c.legs[i],
        list = steps[i]
      let n = -1
      while (n + 1 < list.length && list[n + 1].at <= t) n++
      let x, z, y, heading, q, pitch = 0
      if (n < 0) {
        ;({ x, z, y, heading, q } = list[0].from)
        // The heel comes up just before the first step.
        const ahead = list[0].at - t
        if (ahead < pre) {
          const k = list[0].k * smooth(1 - ahead / pre), u = 1 - ahead / (2 * step)
          y += rig.read(l.table, u, 1) * k * size.tall
          x += (list[0].to.x - x) * (rig.read(l.table, u, 0) - 1) * smooth(1 - ahead / pre)
          z += (list[0].to.z - z) * (rig.read(l.table, u, 0) - 1) * smooth(1 - ahead / pre)
          pitch = rig.read(l.table, u, 2) * k
        }
      } else {
        const s = list[n],
          u = (t - s.at) / (2 * step),
          next = list[n + 1],
          p = rig.read(l.table, u, 0),
          swing = u < l.swing,
          late = u >= (1 + l.swing) / 2,
          // Landing on the heel fades out in the stance, the heel then lifts for the next step.
          k = late ? (next ? next.k : 0) : s.k,
          f = min(1, max(0, p)),
          way = late ? next : s,
          g = late ? p - 1 : p
        x = way ? way.from.x + (way.to.x - way.from.x) * g : s.to.x
        z = way ? way.from.z + (way.to.z - way.from.z) * g : s.to.z
        heading = s.from.heading + wrap(s.to.heading - s.from.heading) * f
        y = s.from.y + (s.to.y - s.from.y) * f + rig.read(l.table, u, 1) * k * size.tall
        if (swing) y += max(0, 0.055 - 0.09 * k) * 4 * f * (1 - f) // short steps are lifted too
        pitch = rig.read(l.table, u, 2) * k
        rig.slerp(qa, s.from.q, s.to.q, f)
        q = qa
      }
      const h = wrap(heading - r.heading),
        s = sin(r.heading), w = cos(r.heading), px = x - r.x, pz = z - r.z,
        o = feet[i]
      o.x = (w * px - s * pz) / size.wide
      o.z = (s * px + w * pz) / size.wide
      o.y = y / size.tall
      o.yaw = h
      const m = turned(h, q),
        a = sin(pitch / 2), b = cos(pitch / 2)
      // The roll is about the foot's own side.
      o.q[0] = m[3] * a + m[0] * b
      o.q[1] = m[1] * b + m[2] * a
      o.q[2] = m[2] * b - m[1] * a
      o.q[3] = m[3] * b - m[0] * a
    }
    return feet
  }
  const lift = c.legs[left].lift
  return {
    T, count, steps, root, stand, gait,
    /** Time in the walking clip. */
    clock: (t) => (lift + (t - pre) * cadence) * c.T,
    /** How much of the walk shows in the body: 0 standing, 1 walking. */
    share(t) {
      const e = 0.04, a = root(t - e), b = root(t + e),
        v = hypot(b.x - a.x, b.z - a.z) / (2 * e) / speed, w = abs(wrap(b.heading - a.heading)) / (2 * e)
      return min(1, max(0, v * 1.05 + min(0.3, w * 0.16)))
    },
    /** Pose the person p at t seconds after leaving. standA and standB: clip times of the standing motions. */
    pose(p, t, standA, standB) {
      const r = root(min(T, max(0, t)))
      p.at.x = r.x
      p.at.z = r.z
      p.heading = r.heading
      if (t <= 0 || t >= T) {
        p.clip = t <= 0 ? before.clip : after.clip
        p.time = t <= 0 ? standA : standB
        p.clipB = p.over = p.steps = null
        p.mix = p.spin = 0
        return false
      }
      p.clip = before.clip
      p.time = standA
      p.clipB = after.clip
      p.timeB = standB
      p.mix = smooth((t / T - 0.4) / 0.6)
      p.over = gait
      p.overTime = this.clock(t)
      p.overMix = this.share(t)
      p.steps = stand(t, r)
      // How fast they turned a moment ago, for what trails behind them.
      p.spin = (root(max(0, t - .06), late).heading - root(max(0, t - .18), later).heading) / .12
      // Out of the standing motion and into the next one without a jump.
      const k = max(1 - smooth(t / SETTLE), 1 - smooth((T - t) / SETTLE))
      if (k > 0) {
        const f = t < T / 2 ? rig.feet(before.clip, standA, own) : rig.feet(after.clip, standB, own)
        for (let i = 0; i < 2; i++) {
          const o = p.steps[i], b = (t < T / 2 ? start : end)[i]
          o.x += (f[i].x - b.x) * k
          o.y += (f[i].y - b.y) * k
          o.z += (f[i].z - b.z) * k
        }
      }
      return true
    },
  }
}

/**
 * A few steps to the side or backwards without turning, for somebody whose arms are busy. A boot
 * goes up before it goes along, and both stand flat in between. from, to: { x, z }, one heading.
 * before, after: { clip, time } of the standing motions. first: 0 left, 1 right. Same t as above.
 */
export function planSteps(rig, { from, to, heading, seconds, size, before, after, first = 1, count = 3 }) {
  const s = sin(heading), w = cos(heading), long = seconds / count, LIFT = .075
  const root = (t) => { const u = smooth((t / seconds - .06) / .9); return { x: from.x + (to.x - from.x) * u, z: from.z + (to.z - from.z) * u } }
  const print = (r, f) => ({ x: r.x + size.wide * (w * f.x + s * f.z), z: r.z + size.wide * (w * f.z - s * f.x), y: f.y, q: f.q })
  const copy = (list) => list.map((f) => ({ ...f, q: Float32Array.from(f.q) }))
  const start = copy(rig.feet(before.clip, before.time)), end = copy(rig.feet(after.clip, after.time))
  const now = start.map((f) => print(from, f)), rows = [[], []]
  for (let j = 0; j < count; j++) {
    const i = (first + j) % 2, k = min(1, (j + 1) / (count - 1)), r = { x: from.x + (to.x - from.x) * k, z: from.z + (to.z - from.z) * k }
    const next = print(r, end[i])
    rows[i].push({ at: j * long, from: now[i], to: next })
    now[i] = next
  }
  const feet = [rig.foot(), rig.foot()]
  return {
    T: seconds, root,
    /** Both feet at t, in the space of the person at root(t). */
    stand(t) {
      const r = root(t)
      return feet.map((o, i) => {
        const row = rows[i].findLast((q) => q.at <= t) ?? { ...rows[i][0], at: Infinity }, u = min(1, max(0, (t - row.at) / (long * .96)))
        const go = smooth((u - .2) / .62), px = row.from.x + (row.to.x - row.from.x) * go - r.x, pz = row.from.z + (row.to.z - row.from.z) * go - r.z
        o.x = (w * px - s * pz) / size.wide
        o.z = (s * px + w * pz) / size.wide
        o.y = row.from.y + (row.to.y - row.from.y) * go + LIFT * smooth(u / .3) * smooth((1 - u) / .3)
        rig.slerp(o.q, row.from.q, row.to.q, go)
        return o
      })
    },
  }
}
