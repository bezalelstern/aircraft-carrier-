// Pass 3 of the First Light crew plan: the people beside the landing area watch one aircraft come
// home. Who does what is in WATCH of posts.js. Everything is a function of the second of the flight
// and of what the solver has said by then, so a jump, a rewind and a replay show the same picture.
// Nobody knows how the pass ends before it does: an event counts from the moment it happens.
import * as THREE from 'three'
import { planWalk } from '../../Crew/Web/gait.js'
import { WATCH } from './posts.js'
import { GLASSES, binoculars } from './props.js'

const { clamp, lerp } = THREE.MathUtils, V = (...a) => new THREE.Vector3(...a), UP = V(0, 1, 0)
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 - 15 * x + 6 * x * x))
const ramp = (s, a, b) => ease((s - a) / (b - a))
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))
// Up to the limit as it is, and softly into it.
const soft = (x, most, edge = .25) => { const a = Math.abs(x), from = most - edge; return a <= from ? x : Math.sign(x) * (from + edge * (1 - Math.exp(-(a - from) / edge))) }

/**
 * What the crew can know at second t about a pass with this outcome S, in seconds since it
 * happened, or null: the wire is caught, the aircraft stands, or it leaves again (missed or waved off).
 */
export function news(S, t) {
  const since = (at) => (at != null && t >= at ? t - at : null)
  return { caught: since(S.hit), stopped: since(S.stop), gone: S.hit != null ? null : since(S.wave ?? (Number.isFinite(S.td) ? S.td : null)) }
}
const after = (x, a, b) => (x == null ? 0 : ramp(x, a, b))
const nodAt = (x, at) => after(x, at, at + .18) * (1 - after(x, at + .24, at + .50))

export function createWatch({ rig, flight, prop, DECK }) {
  // When the aircraft passes a place on its way up the deck. Known from its path, whatever happens to the hook.
  const passed = new WeakMap()
  function passes(S, x) {
    const known = passed.get(S) ?? passed.set(S, new Map()).get(S)
    if (!known.has(x)) {
      let lo = 0, hi = flight.duration()
      if (flight.path(hi).x < x) lo = hi = Infinity
      while (hi - lo > 1e-4) { const m = (lo + hi) / 2; if (flight.path(m).x < x) lo = m; else hi = m }
      known.set(x, hi)
    }
    return known.get(x)
  }
  // Towards a point: the angle on deck as heading counts it, near ref, and how far down.
  const toward = (b, p, ref) => { const x = p.x - b.at.x, z = p.z - b.at.z; return [ref + wrap(Math.atan2(x, z) - ref), -Math.atan2(p.y - 1.6 * b.tall, Math.hypot(x, z))] }
  // The aircraft as it was a moment ago, evened out over a quarter of a second.
  function jet(b, t, lag, ref) {
    const d = V()
    for (let i = 0; i < 5; i++) { const p = flight.path(t - lag - i * .05); d.add(V(p.x - b.at.x, p.y - DECK + 1.8 - 1.6 * b.tall, p.z - b.at.z).normalize()) }
    return [ref + wrap(Math.atan2(d.x, d.z) - ref), -Math.atan2(d.y, Math.hypot(d.x, d.z))]
  }
  const blend = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)]

  // Turns on the spot, planned once for each person, foot by foot.
  const turns = new Map()
  function pivot(key, b, x, z, home, away, clip) {
    let w = turns.get(key)
    if (!w || w.body !== b || w.x !== x || w.z !== z) {
      const stand = { clip, time: 1.3 }, plan = (a, c) => planWalk(rig, { from: { x, z, heading: a }, to: { x, z, heading: c }, size: b, before: stand, after: stand })
      turns.set(key, (w = { body: b, x, z, go: plan(home, away), back: plan(away, home) }))
    }
    return w
  }

  // The glasses in the space of the person: at the eyes, or lowered to the chest.
  const M = new THREE.Matrix4(), EYES = V(...GLASSES.eyes), CHEST = V(...GLASSES.chest)
  const bone = (n, name) => { const o = (n * rig.bones + rig.id[name]) * 12, m = rig.out; return M.set(m[o], m[o + 1], m[o + 2], m[o + 3], m[o + 4], m[o + 5], m[o + 6], m[o + 7], m[o + 8], m[o + 9], m[o + 10], m[o + 11], 0, 0, 0, 1).clone() }
  const DOWN = new THREE.Quaternion().setFromAxisAngle(V(1, 0, 0), GLASSES.dip)
  function hold(b, told, up, settle) {
    // The body first, without the hands: they go where the head has the glasses.
    const n = rig.rows - 1
    rig.solve(n, { ...b, ...told, hands: null, touch: null, free: null })
    const head = bone(n, 'head'), chest = bone(n, 'spine_03'), q = new THREE.Quaternion().setFromRotationMatrix(chest).multiply(DOWN).slerp(new THREE.Quaternion().setFromRotationMatrix(head), up)
    const at = CHEST.clone().applyMatrix4(chest).lerp(EYES.clone().applyMatrix4(head), up)
    // On the way they pass in front of the chin.
    at.addScaledVector(V(0, 0, 1).applyQuaternion(q).setY(0).normalize(), .22 * up * (1 - up))
    const o = prop('glasses', binoculars), c = Math.cos(b.heading), s = Math.sin(b.heading), x = at.x * b.wide, z = at.z * b.wide
    o.position.set(b.at.x + c * x + s * z, DECK + at.y * b.tall, b.at.z - s * x + c * z)
    o.quaternion.setFromAxisAngle(V(0, 1, 0), b.heading).multiply(q)
    const own = (...p) => V(...p).applyQuaternion(q), out = lerp(.95, .42, settle)
    return ['l', 'r'].map((hand, i) => {
      const k = i ? -1 : 1, side = q.clone()
      return { hand, grip: 'glasses', at: own(k * GLASSES.half, GLASSES.low, GLASSES.along).add(at).toArray(), normal: own(-1 * k, .10, 0).toArray(), fingers: own(-.05 * k, .90, .43).toArray(), pole: V(k * lerp(.45, out, up), lerp(-.75, -.80, up), lerp(-.35, lerp(.05, -.40, settle), up)).applyAxisAngle(UP, told.turn + .7 * told.yaw * up).toArray(), go: 1, turn: 1, flat: 1, close: 1 }
    })
  }

  /** second: of the action, which a cue can set apart from the flight. Returns who does what. */
  function play(second, people) {
    const S = flight.outcome()
    if (!S) return null
    const acts = new Map(), t = flight.time(), now = news(S, t), line = flight.recovery.p
    // Where the wires lie, and the way along which the next one comes.
    const area = { x: line.x + 9, y: 0, z: line.z }, groove = { x: line.x - 190, y: 7, z: line.z + 30 }
    for (const { ref, home, away, team } of WATCH) for (const [key, q] of Object.entries(team)) acts.set(key, (b, p) => {
      const s = second, clip = q.clip ?? 'wait', time = 3.1 + b.phase + s * .8, h0 = q.home ?? home, h1 = 'away' in q ? q.away : away
      const at = passes(S, p.x)
      // Back to the watch: some seconds after it stands, or when it is far away again.
      const done = now.stopped != null ? now.stopped - 4.2 - (q.turn ?? 0) : now.gone != null ? Math.min(now.gone - 7.5, t - at - 6.5) - (q.turn ?? 0) : null
      // ---- where the boots are. They stay planted until the aircraft has gone past.
      b.over = b.clipB = b.steps = null
      b.mix = b.overMix = 0
      b.at.set(p.x, 0, p.z)
      Object.assign(b, { heading: h0, clip, time })
      if (h1 != null) {
        const w = pivot(key, b, p.x, p.z, h0, h1, clip), u = t - at - (q.turn ?? 0)
        if (done != null && done > 0 && u > w.go.T) w.back.pose(b, done, time, time)
        else w.go.pose(b, u, time, time)
      }
      // ---- what they look at
      const wires = toward(b, area, ref), home_ = toward(b, groove, ref)
      const scan = q.from === 'area' ? wires : q.from === 'lane' ? toward(b, { x: b.at.x - 5, y: 0, z: b.at.z + 14 }, ref) : q.from === 'wire' ? toward(b, { x: b.at.x - lerp(1.2, 3.2, ramp(s, -1.6, -.95)), y: 0, z: b.at.z - lerp(3.4, 2.4, ramp(s, -1.6, -.95)) }, ref) : home_
      const rise = q.stays ? after(now.gone, .25, 1.25) : ramp(s, ...(q.up ?? [-1.35, -.65]))
      const leave = after(done, 0, 1.4), check = q.caught === 'area' ? after(now.caught, .30, .80) : 0
      const see = (late) => {
        let to = blend(scan, jet(b, t, (q.lag ?? .1) + late, ref), q.stays ? rise : ramp(s - late, ...(q.up ?? [-1.35, -.65])))
        if (check) to = blend(to, wires, check)
        if (q.nod?.to && people) { const m = people.find((o) => o.key === q.nod.to)?.body; if (m) to = blend(to, toward(b, { x: m.at.x, y: 1.6 * m.tall, z: m.at.z }, ref), after(now.stopped, .20 + late, .62 + late) * (1 - after(done, -.6, .4))) }
        return blend(to, q.stays ? wires : home_, leave)
      }
      // The helmet leads, the chest follows a little later and a little less.
      const eyes = see(0), body = see(q.follow ?? .20)
      const turn = clamp((q.chest ?? .34) * (body[0] - b.heading), -.62, .62), relax = after(now.stopped, .35, 1.1)
      const told = {
        turn, yaw: soft(eyes[0] - b.heading - turn, 1.28), pitch: clamp(eyes[1], -.5, .45),
        lean: (q.stoop ?? 0) * (1 - ramp(s, ...(q.up ?? [-1.35, -.65]))), shrug: 0, hands: null,
      }
      if (q.nod) {
        const nod = nodAt(now.stopped, q.nod.at)
        told.pitch += .56 * nod
        told.lean += .11 * nod
      }
      if (q.radio) {
        // Up to the ear cup in front of the shoulder, and down again the same way.
        const press = ramp(s, -1.30, -.78) * (1 - ramp(t, at - 1.3, at - .6)), k = q.radio === 'l' ? 1 : -1
        if (press > 0) told.hands = [{ hand: q.radio, grip: 'cup', on: 'head', at: [k * (.146 + .22 * (1 - press)), 1.578, .040 + .62 * (1 - press)], normal: [-k, 0, 0], fingers: [0, 1, -.08], pole: [k * lerp(1, .62, press), lerp(-.15, -.78, press), lerp(-.45, .12, press)], go: press, turn: ease(press * 1.2), flat: ease(press * 1.25), close: ramp(press, .6, 1) }]
        told.lean += .03 * press
      }
      if (q.glasses) {
        const up = ramp(s, -1.22, -.48) * (1 - after(now.stopped, .28, .92)) * (1 - (now.gone == null ? 0 : ramp(done, -.9, -.1)))
        // Shoulders come up with the glasses, and drop when it is over.
        told.shrug = .10 * up - .05 * relax * (1 - leave)
        told.lean += .035 * up - .03 * relax * (1 - leave)
        told.hands = hold(b, told, up, ramp(s, -.62, -.10))
      }
      return told
    })
    return acts
  }
  return { play }
}
