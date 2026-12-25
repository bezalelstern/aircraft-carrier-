// Poses the people of the living deck. apps/deck/people.js plans where everybody walks and
// when, here that becomes steps, turns and signals. Every pose is a function of the second of
// the plan, so the clock may run, stand still or jump.
import { planWalk } from '../../Crew/Web/gait.js'
import { CALM, LAUNCH } from './posts.js'

const { sin, cos, hypot, atan2, abs, min, max, floor, PI } = Math
const wrap = (a) => atan2(sin(a), cos(a)),
  smooth = (k) => (k <= 0 ? 0 : k >= 1 ? 1 : k * k * (3 - 2 * k)),
  BLEND = (clip) => (CALM.includes(clip) ? 1 : 0.55)

// A way through these points with round corners: { length, at(u) -> {x, z, heading} }.
export function curve(points) {
  const line = [points[0]],
    p = points.filter((q, i) => !i || hypot(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) > 0.01)
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]],
      la = hypot(b[0] - a[0], b[1] - a[1]),
      lc = hypot(c[0] - b[0], c[1] - b[1]),
      r = min(1.3, la * 0.49, lc * 0.49),
      from = [b[0] + ((a[0] - b[0]) * r) / la, b[1] + ((a[1] - b[1]) * r) / la],
      to = [b[0] + ((c[0] - b[0]) * r) / lc, b[1] + ((c[1] - b[1]) * r) / lc]
    for (let k = 0; k <= 6; k++) {
      const u = k / 6,
        [x, y, z] = [(1 - u) * (1 - u), 2 * u * (1 - u), u * u]
      line.push([x * from[0] + y * b[0] + z * to[0], x * from[1] + y * b[1] + z * to[1]])
    }
  }
  line.push(p.at(-1))
  const rows = [] // distance, x, z, heading of the piece that begins here
  let length = 0
  for (let i = 1; i < line.length; i++) {
    const dx = line[i][0] - line[i - 1][0],
      dz = line[i][1] - line[i - 1][1],
      d = hypot(dx, dz)
    if (d < 1e-6) continue
    const h = atan2(dx, dz)
    rows.push({ s: length, d, x: line[i - 1][0], z: line[i - 1][1], dx: dx / d, dz: dz / d, h: rows.length ? rows.at(-1).h + wrap(h - rows.at(-1).h) : h })
    length += d
  }
  const heading = (s) => {
    let i = rows.findLastIndex((r) => r.s <= s)
    if (i < 0) i = 0
    return rows[i].h
  }
  return {
    length,
    at(u) {
      const s = max(0, min(1, u)) * length,
        r = rows.findLast((q) => q.s <= s) || rows[0],
        k = s - r.s
      // The mean of the heading over half a metre before and behind, so that it never jumps.
      let h = 0
      for (let i = -3; i <= 3; i++) h += heading(max(0, min(length - 1e-3, s + (i / 3) * 0.5))) / 7
      return { x: r.x + r.dx * k, z: r.z + r.dz * k, heading: h }
    },
  }
}

export function createFollowers({ rig, catapults, clips }) {
  const place = (T, u, v) => ({ x: T.p.x + cos(T.a) * u - sin(T.a) * v, z: T.p.z - sin(T.a) * u - cos(T.a) * v }),
    face = (p, q) => atan2(q.x - p.x, q.z - p.z)

  // ---------------------------------------------------------------- from the plan to pieces
  // Standing: {t0, x, z, heading, clip, rest | row}. Walking: {t0, t1, walk}.
  function extend(p, legs, acts) {
    const list = p.pieces,
      all = [...legs.map((leg) => ({ t0: leg.t0, leg })), ...acts.map((act) => ({ t0: act.t0, act }))].sort((a, b) => a.t0 - b.t0)
    for (const { leg, act } of all) {
      const was = list.at(-1)
      if (leg) {
        const end = leg.points.at(-1),
          stand = { t0: leg.t1, x: end[0], z: end[1], heading: leg.heading, clip: leg.clip, rest: true }
        list.push({ t0: leg.t0, t1: leg.t1, walk: { from: was, to: stand, points: leg.points, gait: leg.gait } }, stand)
        continue
      }
      const r = LAUNCH.find((q) => q.id === act.role),
        T = catapults[act.cat],
        nose = place(T, 4.5, 0),
        facing = (q) => (r.face === 0 ? atan2(sin(T.a) * act.side, cos(T.a) * act.side) : face(q, nose)),
        meet = act.what === 'meet',
        base = meet ? act.arrive : act.script,
        rows = meet ? r.meet.rows : r.script({ t0: act.zero }).filter((row, i, a) => (!i || row[0] > a[i - 1][0]) && row[0] >= (r.from ?? -100)),
        ways = rows.filter((row) => row[2]?.to).length
      let at = { x: act.at[0], z: act.at[1] },
        n = 0
      const heading = facing(at),
        begin = { x: at.x, z: at.z, heading, side: act.side }
      // The first row that is not over yet. A launch that has its own beginning waits for it.
      let i = max(0, rows.findLastIndex((row) => base + row[0] <= act.t0))
      if (base + rows[i][0] > act.t0) list.push({ ...begin, t0: act.t0, clip: r.rest, rest: true })
      turn(p, list, { ...begin, t0: max(act.t0, base + rows[i][0]), clip: rows[i][1], row: rows[i][2] || {} })
      for (n = rows.slice(0, i + 1).filter((row) => row[2]?.to).length, i++; i < rows.length; i++) {
        const [s, clip, row = {}] = rows[i],
          t0 = base + s
        if (t0 >= act.t1) break
        if (!row.to) {
          list.push({ t0, x: at.x, z: at.z, heading: facing(at), clip, row, side: act.side })
          continue
        }
        const to = ++n === ways ? { x: act.end[0], z: act.end[1] } : place(T, row.to[0] + act.stop, row.to[1] * act.side),
          was = list.at(-1),
          still = { clip: 'wait', time: 0 },
          // Nobody runs faster than this, so the next row may begin later.
          least = planWalk(rig, { from: was, to: { ...to, heading: facing(to) }, gait: clip, size: p.body, before: still, after: still }).T / 1.2
        while (i + 2 < rows.length && base + rows[i + 2][0] <= t0 + least) i++
        const next = rows[i + 1],
          t1 = min(act.t1, max(t0 + least, next ? base + next[0] : act.t1)),
          stand = { t0: t1, x: to.x, z: to.z, heading: facing(to), clip: next ? next[1] : r.rest, row: next?.[2] || {}, side: act.side }
        list.push({ t0, t1, walk: { from: was, to: stand, points: [[at.x, at.z], [to.x, to.z]], gait: clip, free: true } }, stand)
        at = to
        i++
      }
      const last = list.at(-1)
      list.push({ t0: act.t1, x: last.x, z: last.z, heading: last.heading, clip: r.rest, rest: true })
    }
  }
  // Stand like this from now on, after a turn on the spot if it takes one.
  function turn(p, list, stand) {
    const was = list.at(-1)
    if (abs(wrap(stand.heading - was.heading)) > 0.25) {
      const t1 = stand.t0 + 1.6
      list.push({ t0: stand.t0, t1, walk: { from: was, to: { ...stand, t0: t1 }, points: null, gait: 'walk' } })
      stand.t0 = t1
    }
    list.push(stand)
  }

  // ---------------------------------------------------------------- one person
  // body: from crew.add(). first, legs, acts: as people.js gives them.
  function follower(track, body, chance) {
    const p = { key: track.key, body, chance, pieces: [{ t0: 0, ...track.first, rest: true }], legs: 0, acts: 0, i: 0, plan: null, planned: null, moving: false }
    grow(p, track)
    return p
  }
  function grow(p, track) {
    extend(p, track.legs.slice(p.legs), track.acts.slice(p.acts))
    p.legs = track.legs.length
    p.acts = track.acts.length
  }

  const loop = (p, t) => t * p.body.pace + p.body.phase,
    timeOf = (p, s, t) => (s.rest || s.row?.loop ? loop(p, t) : (s.row?.from || 0) + max(0, t - s.t0) * (s.row?.rate || 1))
  // Which motion a standing person shows: {clip, before, k}. Standing people change it now and
  // then, but not just before they leave.
  function standing(p, i, t) {
    const s = p.pieces[i],
      out = { clip: s.clip, before: null, k: 1 }
    if (!s.rest || !CALM.includes(s.clip)) return out
    const long = 13 + 11 * p.chance(p.key + 'long'),
      stay = (p.pieces[i + 1]?.t0 ?? Infinity) - s.t0,
      n = max(0, min(floor((t - s.t0) / long), floor((stay - 2) / long))),
      pick = (m) => (m % 2 ? CALM[floor(p.chance(p.key + 'rest' + (m % 14)) * (CALM.length - 1))] : s.clip)
    out.clip = pick(n)
    if (n && pick(n - 1) !== out.clip) {
      out.before = pick(n - 1)
      out.k = (t - s.t0 - n * long) / 1.3
    }
    return out
  }
  // signal(clip, side): the clip for the other hand, or with lit wands.
  function pose(p, t, signal = (c) => c) {
    const list = p.pieces,
      b = p.body
    if (!(list[p.i]?.t0 <= t && (list[p.i + 1]?.t0 ?? Infinity) > t)) p.i = max(0, list.findLastIndex((q) => q.t0 <= t))
    const i = p.i,
      s = list[i]
    b.clipB = b.over = b.steps = null
    b.mix = b.overMix = 0
    p.moving = false
    if (s.walk) {
      const w = s.walk,
        long = s.t1 - s.t0
      if (p.planned !== s) {
        const from = { x: w.from.x, z: w.from.z, heading: w.from.heading },
          to = { x: w.to.x, z: w.to.z, heading: w.to.heading },
          j = i - 1,
          before = { clip: list[j] && !list[j].walk ? standing(p, j, s.t0).clip : w.from.clip, time: timeOf(p, w.from, s.t0) },
          after = { clip: w.to.clip, time: timeOf(p, w.to, s.t1) },
          o = { from, to, gait: w.gait, size: b, before, after }
        if (w.points && w.points.length > 2) o.path = curve(w.points)
        let plan = planWalk(rig, o)
        // A way of the plan takes its time, a way of the script at most its time.
        if (w.points && abs(plan.T - long) > 0.05 && (!w.free || plan.T > long)) plan = planWalk(rig, { ...o, seconds: long })
        p.plan = plan
        p.planned = s
        p.before = before
        p.rate = w.free && plan.T <= long ? 1 : plan.T / long
      }
      p.moving = p.plan.pose(b, (t - s.t0) * p.rate, timeOf(p, { ...w.from, clip: p.before.clip }, t), timeOf(p, w.to, t))
      b.clip = signal(b.clip, s.side)
      if (b.clipB) b.clipB = signal(b.clipB, w.to.side)
      return
    }
    b.at.set(s.x, 0, s.z)
    b.heading = s.heading
    const now = standing(p, i, t)
    b.clip = signal(now.clip, s.side)
    b.time = timeOf(p, s, t)
    // Out of the motion before.
    const was = list[i - 1],
      k = now.before ? now.k : was && !was.walk ? (t - s.t0) / BLEND(s.clip) : 1
    if (k >= 1) return
    const old = now.before || standing(p, i - 1, s.t0).clip
    if (old === now.clip && (now.before || s.rest || s.row?.loop)) return
    b.clipB = b.clip
    b.timeB = b.time
    b.clip = signal(old, now.before ? s.side : was.side)
    b.time = now.before ? b.time : timeOf(p, was, t)
    b.mix = smooth(k)
  }
  return { follower, grow, pose }
}
