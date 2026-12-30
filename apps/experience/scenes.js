// Pass 2 of the First Light crew plan: short scenes in which one person starts something and
// another one answers. A shot in apps/film names a scene in its "cue" and maps its clock to
// the seconds of the scene, so everybody in it, the props and the tractor share one timeline.
// Everything here is a function of that second. Outside of its shots the people go back to
// their ordinary work, the props are gone and the tractor stands parked on its chains.
import * as THREE from 'three'
import { planSteps } from '../../Crew/Web/gait.js'
import { wheelGrip } from '../../Crew/Web/team.js'
import { GEAR } from '../../Crew/Web/crew.js'
import { driverPose } from '../../Ocean/seated.js'
import { SCENES } from './posts.js'
import { DECK as deckLayer } from '../../Ocean/layers.js'
import { createWatch } from './watch.js'
import { HANDLE, HOSE, TAIL, WRENCH, coupling, hose, socket, torch, wrench } from './props.js'

const { clamp, lerp } = THREE.MathUtils, V = (...a) => new THREE.Vector3(...a)
const ease = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * x * (10 - 15 * x + 6 * x * x))
const ramp = (s, a, b) => ease((s - a) / (b - a))
const during = (s, a, b, c, d) => ramp(s, a, b) * (1 - ramp(s, c, d))
const turn = (a) => Math.atan2(Math.sin(a), Math.cos(a))
const mix = (a, b, k) => a.map((x, i) => lerp(x, b[i], k))

/** Speed up evenly to v, roll, and slow down evenly: metres after t seconds of T, with ramps of a. */
export function roll(t, T, a, v) {
  t = clamp(t, 0, T)
  const up = Math.min(t, a), down = Math.max(0, t - (T - a))
  return (v * up * up) / (2 * a) + v * Math.max(0, Math.min(t, T - a) - a) + v * down - (v * down * down) / (2 * a)
}

export function createScenes({ model, rig, links, tractors, beam, flight, DECK }) {
  const group = new THREE.Group()
  group.name = 'Film_Props'
  model.add(group)
  const made = {}
  const prop = (key, make) => {
    if (!made[key]) {
      made[key] = make()
      made[key].traverse((o) => o.layers.set(deckLayer))
      group.add(made[key])
    }
    made[key].visible = true
    return made[key]
  }

  // A parked aircraft: u ahead, y above the deck, w to its right.
  function aircraft(spot) {
    const r = links.obstacles.parked().find((q) => q.spot === spot)
    if (!r) return null
    const c = Math.cos(r.heading), s = Math.sin(r.heading)
    return { at: (u, y, w) => [r.x + c * u + s * w, y, r.z - s * u + c * w], dir: (u, y, w) => [c * u + s * w, y, c * w - s * u], face: (u, w) => Math.atan2(c * u + s * w, c * w - s * u) }
  }

  // ------------------------------------------------------------------ one person
  // Ship coordinates into the space of the person that rig.js works in.
  const into = (b, p) => { const c = Math.cos(b.heading), s = Math.sin(b.heading), x = p[0] - b.at.x, z = p[2] - b.at.z; return [(c * x - s * z) / b.wide, p[1] / b.tall, (s * x + c * z) / b.wide] }
  const facing = (b, d) => { const c = Math.cos(b.heading), s = Math.sin(b.heading); return [c * d[0] - s * d[2], d[1], s * d[0] + c * d[2]] }
  // k: how far the hand has arrived. It turns early and the fingers close last.
  const reach = (b, hand, { at, normal, fingers, grip = 'flat', pole }, k, close = k) => ({
    hand, grip, at: into(b, at), normal: facing(b, normal), fingers: facing(b, fingers), pole,
    go: ease(k), turn: ease(k * 1.25), flat: ease(k * 1.2), close: ease(clamp((close - .72) / .28, 0, 1)),
  })
  // A closed hand around a bar.
  const grasp = (b, hand, { bar, axis, normal, pole }, k, close = k) => ({
    hand, bar: into(b, bar), axis: facing(b, axis), normal: facing(b, normal), pole, go: ease(k), turn: ease(k * 1.25), close: ease(clamp((close - .55) / .45, 0, 1)),
  })
  // On something round: the palm lies on its side, so the bar runs through the closed hand.
  const around = (at, normal, r) => at.map((x, i) => x - normal[i] * r)
  // Turn of the head towards a point, as crew.js counts it.
  function gaze(b, p) {
    const x = p[0] - b.at.x, z = p[2] - b.at.z
    return [clamp(turn(Math.atan2(x, z) - b.heading), -1.25, 1.25), clamp(-Math.atan2(p[1] - 1.6 * b.tall, Math.hypot(x, z)), -.5, .62)]
  }
  function stand(b, x, z, heading, clip, time) {
    b.at.set(x, 0, z)
    b.heading = heading
    b.clip = clip
    b.time = time
    b.clipB = b.over = b.steps = null
    b.mix = b.overMix = 0
  }
  const out = (look, more = {}) => ({ yaw: look[0], pitch: look[1], lean: 0, hands: null, ...more })
  const head = (b) => [b.at.x, 1.6 * b.tall, b.at.z]

  // ------------------------------------------------------------------ the hose
  // 0 to 0.4 s: the last centimetres. To 1 s: it seats and locks, the partner takes the load.
  // To 1.5 s: one glove stays on the fitting, they look at each other.
  function hosing(q, s, body) {
    const A = aircraft(q.spot)
    if (!A) return null
    const [u, y, w] = q.socket, n = A.dir(0, 0, 1), side = A.dir(1, 0, 0)
    const gap = .062 * (1 - ramp(s, -.08, .40)), lock = -.42 * ramp(s, .46, .72), load = ramp(s, .56, 1.0)
    const place = (o, off) => { o.position.set(...A.at(u, y, w + off)); o.position.y += DECK; o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(V(...side), V(0, 1, 0), V(...side).cross(V(0, 1, 0)))) }
    // Both props point into the aircraft along their own +Z.
    const S = prop('socket', socket), C = prop('coupling', coupling), H = prop('hose', hose)
    const face = Math.atan2(-n[0], -n[2])
    place(S, .004)
    S.rotation.set(0, face, 0)
    place(C, .008 + gap)
    C.rotation.set(0, face, 0)
    C.updateMatrix()
    // Only the ring with the bars turns to lock. The elbow stays with the hose.
    const bars = C.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), lock))
    const spin = lock * .5
    C.quaternion.multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), spin))
    const own = (x, yy, z, quat = C.quaternion) => { const p = V(x, yy, z).applyQuaternion(quat).add(C.position); return [p.x, p.y - DECK, p.z] }
    const vec = (x, yy, z) => V(x, yy, z).applyQuaternion(C.quaternion).toArray()

    // The partner's hands: behind the bend, a little higher and further back under load.
    const P = q.partner, sag = -.015 * (1 - load) + .035 * load - .012 * ramp(s, 1.05, 1.4)
    const L = A.at(P.left[0], P.left[1] + sag, P.left[2] + .03 * load), R = A.at(P.right[0], P.right[1] + sag * .8, P.right[2] + .045 * load)
    const tail = own(...C.userData.tail.toArray()), t2 = V(...tail).add(V(...vec(...TAIL.toArray())).multiplyScalar(.13)), up = (p) => V(p[0], p[1] + DECK, p[2])
    const lay = q.deck.map(([a, b], i) => ({ p: A.at(a, HOSE + .004, b), i }))
    // Slack between coupling and hands hangs lower, and is taken up with the load.
    const belly = up(mix([t2.x, t2.y, t2.z], L, .5)).add(V(0, -.075 + .045 * load, 0))
    const points = [up(tail), up(t2.toArray()), belly, up(L), up(R), ...lay.map(({ p }) => up(p))]
    const bow = A.dir(...q.bow)
    const slack = (list, k) => list.map((p, i) => { const j = i - 5; return j === 1 || j === 2 ? p.clone().addScaledVector(V(...bow), k * (j === 1 ? 1 : .55)) : p })
    H.userData.set(points, q.length, slack, DECK + HOSE - .002)

    const acts = new Map()
    acts.set(q.cast.worker, (b) => {
      const [x, , z] = A.at(...q.worker.at)
      stand(b, x, z, A.face(...q.worker.face), 'wait2', 2.2 + s * .8)
      const grips = [-1, 1].map((k) => {
        // His left hand is on the bar at -X of the coupling's own frame when he faces the aircraft.
        const c = own(k * HANDLE.across, 0, -HANDLE.back, bars), inward = V(-k, 0, 0).applyQuaternion(bars).toArray()
        return { bar: c, normal: inward, axis: V(0, 1, 0).applyQuaternion(bars).toArray() }
      })
      const [right, left] = grips.sort((g, h) => into(b, g.bar)[0] - into(b, h.bar)[0])
      // After it is seated the right hand opens, settles again and then leaves. The left one stays.
      const adjust = during(s, .74, .84, .88, .98)
      const back = ramp(s, .96, 1.5)
      const look = gaze(b, own(0, 0, 0)), to = gaze(b, head(body(q.cast.partner) ?? b)), k = ramp(s, 1.0, 1.27)
      const nod = .13 * during(s, 1.28, 1.36, 1.38, 1.48)
      return out([lerp(look[0], to[0], k), lerp(look[1], to[1], k) + nod], {
        lean: .10 - .05 * ramp(s, .4, .8) + .035 * during(s, .1, .36, .42, .7),
        hands: [
          grasp(b, 'l', { ...left, pole: [.55, -.8, -.15] }, 1),
          grasp(b, 'r', { ...right, bar: right.bar.map((v, i) => v - right.normal[i] * .035 * adjust), pole: [-.6, -.75, -.2] }, 1 - back, 1 - Math.max(back * 1.6, adjust * .3)),
        ],
      })
    })
    acts.set(q.cast.partner, (b) => {
      const [x, , z] = A.at(...P.at)
      stand(b, x, z, A.face(...P.face), 'wait2', 5.1 + s * .7)
      b.clipB = 'brace'
      b.timeB = .6 + s * .5
      b.mix = .3
      const across = V(R[0] - L[0], R[1] - L[1], R[2] - L[2]).normalize(), ahead = V(Math.sin(b.heading), 0, Math.cos(b.heading))
      const under = V(0, 1, 0).addScaledVector(across, -across.y).normalize().addScaledVector(ahead, -.25).normalize().toArray()
      const hold = (p, hand, pole) => reach(b, hand, { at: around(p, under, HOSE), normal: under, fingers: ahead.toArray(), grip: 'hose', pole }, 1)
      const [first, second] = into(b, L)[0] > into(b, R)[0] ? [L, R] : [R, L]
      const watch = gaze(b, mix(L, own(0, 0, 0), .55)), to = gaze(b, head(body(q.cast.worker) ?? b)), k = ramp(s, 1.12, 1.36)
      return out([lerp(watch[0], to[0], k), lerp(watch[1], to[1], k)], {
        // The load pulls him forward for a moment, then the chest goes back against it.
        lean: .10 + .05 * during(s, .5, .62, .64, .82) - .15 * load + .05 * ramp(s, 1.08, 1.4),
        hands: [hold(first, 'l', [.7, -.7, -.25]), hold(second, 'r', [-.7, -.7, -.25])],
      })
    })
    return acts
  }

  // ------------------------------------------------------------------ the tractor
  // To 0.75 s: the guide checks the hitch and turns to the driver, who looks back. To 1.5 s: one
  // signal, "come ahead", and the driver answers with a thumb and a nod. Then the tractor rolls,
  // the guide steps along, crosses the arms, and the tractor stops for that.
  let borrowed = null
  const steps = new Map()
  function towing(q, s, body) {
    const t = tractors.list.find((x) => x.id === q.tractor)
    if (!t || links.tow?.load()) return null
    const far = roll(s - q.go, q.long, q.soft, q.speed)
    tractors.put(t, { x: t.home.x + Math.cos(t.heading0) * far, z: t.home.z - Math.sin(t.heading0) * far, heading: t.heading0, steer: 0, roll: far })
    const c = Math.cos(t.heading), d = -Math.sin(t.heading), hook = [t.x + c * t.hook, t.z + d * t.hook]
    links.tow.trail({ x: hook[0] - c * q.bar, z: hook[1] - d * q.bar, bar: t.heading })
    const at = (u, y, w, x = t.x, z = t.z) => [x + c * u - d * w, y, z + d * u + c * w]
    const G = body(q.cast.guide)
    const seat = at(-.3, 1.42, -.48)
    if (G) {
      const eyes = [q.guide.from, q.guide.to].map((p) => at(...[p[0], 1.6, p[1]], t.home.x, t.home.z)), e = mix(eyes[0], eyes[1], ramp(s, q.guide.walk[0], q.guide.walk[1]))
      const to = Math.atan2(-(e[0] - seat[0]) * d + (e[2] - seat[2]) * c, (e[0] - seat[0]) * c + (e[2] - seat[2]) * d)
      // Ahead is 0, and to his left is the port side. The head turns, the chest follows a little.
      const look = ramp(s, .30, .62)
      borrowed = driverPose(tractors.loose(t.id), {
        yaw: lerp(.10, clamp(-to, -1.1, 1.1), look),
        nod: .24 * during(s, 1.20, 1.30, 1.33, 1.47) + .16 * during(s, 2.42, 2.54, 2.56, 2.72),
        lift: during(s, 1.08, 1.36, 1.62, 1.95),
        thumb: during(s, 1.18, 1.36, 1.60, 1.80),
      })
    }
    const acts = new Map()
    acts.set(q.cast.guide, (b) => {
      const [p0, p1] = [q.guide.from, q.guide.to].map((p) => at(p[0], 0, p[1], t.home.x, t.home.z)), sit = at(-.3, 0, -.48, t.home.x, t.home.z)
      const heading = Math.atan2(sit[0] - p0[0], sit[2] - p0[2])
      const { come, stop, walk } = q.guide, time = { rest: 3.4 + s * .6, come: come.from + Math.max(0, s - come.at) * come.rate, stop: stop.from + Math.max(0, s - stop.at) }
      const long = walk[1] - walk[0], on = s - walk[0]
      let w = steps.get(q)
      if (!w || w.body !== b) {
        const place = (p) => ({ x: p[0], z: p[2] })
        // The signals sway a little. The boots stay where this second of each of them puts them.
        w = { body: b, plan: planSteps(rig, { from: place(p0), to: place(p1), heading, seconds: long, size: b, before: { clip: 'come', time: come.from }, after: { clip: 'stop', time: stop.from } }) }
        steps.set(q, w)
      }
      const up = ramp(s, come.at, come.at + come.up), over = ramp(s, stop.at, stop.at + stop.up), now = clamp(on, 0, long), r = w.plan.root(now)
      // Arms at rest, then "come ahead", then crossed. The feet have their own plan all the way.
      stand(b, r.x, r.z, heading, up < 1 ? 'wait' : over < 1 ? 'come' : 'stop', up < 1 ? time.rest : over < 1 ? time.come : time.stop)
      if (up > 0 && up < 1) Object.assign(b, { clipB: 'come', timeB: time.come, mix: up })
      if (over > 0 && over < 1) Object.assign(b, { clipB: 'stop', timeB: time.stop, mix: over })
      b.steps = w.plan.stand(now)
      const hitch = gaze(b, [hook[0], .5, hook[1]]), driver = gaze(b, seat), k = ramp(s, .26, .56)
      return out([lerp(hitch[0], driver[0], k), lerp(hitch[1], driver[1], k)])
    })
    acts.set(q.cast.watch, (b) => {
      const [x, , z] = at(q.watch.at[0], 0, q.watch.at[1], t.home.x, t.home.z), ring = [hook[0], .4, hook[1]]
      stand(b, x, z, Math.atan2(t.home.x + c * (t.hook - 1.5) - x, t.home.z + d * (t.hook - 1.5) - z), 'hips', 2 + s)
      const a = gaze(b, ring), e = gaze(b, seat), k = ramp(s, .9, 1.3)
      return out([lerp(a[0], e[0], k), lerp(a[1], e[1], k)])
    })
    return acts
  }

  // ------------------------------------------------------------------ the inspection light
  let lamp = null
  function inspecting(q, s, body) {
    const A = aircraft(q.spot)
    if (!A) return null
    const n = A.dir(0, 0, 1), along = A.dir(1, 0, 0), [u, y, w] = q.panel
    // The bright spot runs along the seam, stops, and stays while the head turns away.
    const k = ramp(s, -.35, .82), spot = A.at(lerp(q.seam[0], q.seam[1], k), q.seam[2], w)
    const acts = new Map()
    acts.set(q.cast.worker, (b) => {
      const [x, , z] = A.at(...q.worker.at)
      stand(b, x, z, A.face(...q.worker.face), 'wait', 1.1 + s * .7)
      const held = A.at(q.lamp[0] + (k - .5) * .16, q.lamp[1], q.lamp[2]), F = V(...spot).sub(V(...held)).normalize()
      const T0 = prop('torch', torch), X = V(0, 1, 0).cross(F).normalize(), U = F.clone().cross(X)
      T0.position.set(held[0], held[1] + DECK, held[2])
      T0.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, U, F))
      const from = V(...held).addScaledVector(U, .06).addScaledVector(F, .05)
      lamp = { from: [from.x, from.y + DECK, from.z], to: [spot[0], spot[1] + DECK, spot[2]], power: q.power }
      const palm = into(b, held)[0] > 0 ? X.clone().negate() : X.clone() // from outside, towards the middle of the body
      const inward = V(-Math.cos(b.heading) * Math.sign(into(b, held)[0]), 0, Math.sin(b.heading) * Math.sign(into(b, held)[0]))
      if (palm.dot(inward) < 0) palm.negate()
      const right = { bar: V(...held).addScaledVector(U, -.012).toArray(), normal: palm.toArray(), axis: U.toArray() }
      const rest = { at: A.at(u, y, w), normal: n.map((v) => -v), fingers: V(0, .93, 0).addScaledVector(V(...along), -.36).toArray(), grip: 'flat' }
      const see = gaze(b, spot), to = gaze(b, head(body(q.cast.partner) ?? b)), g = ramp(s, 1.02, 1.32), side = into(b, rest.at)[0] > 0 ? 1 : -1
      return out([lerp(see[0], to[0], g), lerp(see[1], to[1], g)], {
        lean: .07 - .03 * g,
        hands: [reach(b, side > 0 ? 'l' : 'r', { ...rest, pole: [side * .75, -.6, -.2] }, 1), grasp(b, side > 0 ? 'r' : 'l', { ...right, pole: [-side * .5, -.85, -.2] }, 1)],
      })
    })
    acts.set(q.cast.partner, (b) => {
      const [x, , z] = A.at(...q.partner.at)
      stand(b, x, z, A.face(...q.partner.face), 'arms', 1.5 + s)
      const see = gaze(b, spot), to = gaze(b, head(body(q.cast.worker) ?? b)), k = ramp(s, 1.12, 1.38)
      return out([lerp(see[0], to[0], k), lerp(see[1], to[1], k)])
    })
    return acts
  }

  // ------------------------------------------------------------------ under the wing
  function ducking(q, s) {
    const A = aircraft(q.spot)
    if (!A) return null
    const acts = new Map()
    acts.set(q.cast.worker, (b) => {
      const [x, , z] = A.at(...q.worker.at)
      stand(b, x, z, A.face(...q.worker.face), 'wait2', 1.4 + s * .8)
      b.clipB = 'brace'
      b.timeB = .4 + s * .6
      b.mix = .42
      const under = A.at(...q.edge), k = ramp(s, -.3, .62), off = ramp(s, .56, 1.36), rise = ramp(s, .80, 1.46)
      const see = gaze(b, A.at(...mix(q.sweep[0], q.sweep[1], k))), clear = gaze(b, A.at(...q.after))
      const local = into(b, under)[0] > 0 ? 1 : -1
      return out([lerp(see[0], clear[0], rise), lerp(see[1], clear[1], rise)], {
        lean: lerp(.50, .06, rise),
        hands: [reach(b, local > 0 ? 'l' : 'r', { at: under, normal: [0, 1, 0], fingers: A.dir(...q.fingers), grip: 'round', pole: [local * .7, -.7, .1] }, 1 - off)],
      })
    })
    return acts
  }

  // ------------------------------------------------------------------ the headset
  function listening(q, s, body) {
    const acts = new Map(), [x0, z0] = q.at
    acts.set(q.cast.listener, (b) => {
      stand(b, x0, z0, q.heading, 'wait', 2.6 + s * .8)
      const press = ramp(s, .05, .48), hear = ramp(s, .5, .78), nod = during(s, 1.02, 1.13, 1.16, 1.30)
      return out([lerp(.32, -.10, hear), lerp(.02, .20, hear) + .10 * nod], {
        lean: .03 * hear,
        // The palm lies on the ear cup and goes with the head. The elbow stays low and out.
        hands: [{ hand: 'r', grip: 'cup', on: 'head', at: [-.146, 1.578, .040], normal: [1, 0, 0], fingers: [0, .80, -.60], pole: [-.85, -.45, .15], go: press, turn: ramp(s, 0, .42), flat: ramp(s, 0, .40), close: ramp(s, .34, .56) }],
      })
    })
    for (const [key, look] of Object.entries(q.others)) acts.set(key, (b) => {
      const p = q.places[key]
      stand(b, p[0], p[1], p[2], p[3], 1.7 + b.phase + s)
      const a = gaze(b, look[0]), e = gaze(b, look[1] ?? look[0]), k = ramp(s, .1, 1.3)
      return out([lerp(a[0], e[0], k), lerp(a[1], e[1], k)])
    })
    return acts
  }

  // ------------------------------------------------------------------ the lift
  function guarding(q, s, body) {
    const acts = new Map()
    acts.set(q.cast.watch, (b) => {
      stand(b, ...q.watch.at, q.watch.heading, 'hips', 4 + s * .8)
      const edge = gaze(b, mix(q.edge[0], q.edge[1], ramp(s, 0, .5))), to = gaze(b, head(body(q.cast.partner) ?? b)), k = during(s, .52, .82, 1.6, 2)
      return out([lerp(edge[0], to[0], k), lerp(edge[1], to[1], k)], { lean: .07 * (1 - k) })
    })
    acts.set(q.cast.partner, (b) => {
      stand(b, ...q.partner.at, q.partner.heading, 'arms', 6 + s)
      const edge = gaze(b, q.edge[1]), to = gaze(b, head(body(q.cast.watch) ?? b)), k = ramp(s, .72, 1.02)
      return out([lerp(edge[0], to[0], k), lerp(edge[1], to[1], k) + .13 * during(s, 1.10, 1.19, 1.21, 1.33)])
    })
    return acts
  }

  // ------------------------------------------------------------------ the nose wheel
  // Two strokes of a ratchet, the wrist comes back each time. The head turns to the pouch before the hand.
  function turning(q, s) {
    const A = aircraft(q.spot)
    if (!A) return null
    const acts = new Map(), n = A.dir(0, 0, q.side), hub = A.at(q.axle[0], q.axle[1], q.side * q.hub)
    const stroke = during(s, .04, .28, .33, .50) + during(s, .54, .80, 2, 3)
    const angle = q.swing[0] + (q.swing[1] - q.swing[0]) * stroke
    const W = prop('wrench', wrench), Z = V(...n), up = V(0, 1, 0), X = up.clone().cross(Z)
    W.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(X, up, Z)).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), angle))
    W.position.set(hub[0], hub[1] + DECK, hub[2])
    acts.set(q.cast.worker, (b) => {
      const [x, , z] = A.at(...q.worker.at)
      stand(b, x, z, A.face(...q.worker.face), 'kneel', lerp(2.0, 2.9, ramp(s, -.2, 1.6)))
      const wheel = (w) => { const p = A.at(q.axle[0], q.axle[1], w); return { x: p[0], y: p[1] + DECK, z: p[2] } }
      const tire = wheelGrip(b, wheel(q.side * q.track), wheel(-q.side * q.track), q.radius, DECK, 1, 2.6)
      const down = V(0, -1, 0).applyQuaternion(W.quaternion), grip = V(...hub).addScaledVector(down, WRENCH.grip)
      const tangent = down.clone().cross(Z).normalize(), left = into(b, grip.clone().add(tangent).toArray())[0] - into(b, grip.toArray())[0]
      const palm = tangent.multiplyScalar(left > 0 ? 1 : -1) // the right palm pushes from the outside to the left
      const away = ramp(s, .98, 1.46), peek = ramp(s, .82, 1.10)
      const right = { bar: grip.toArray(), normal: palm.toArray(), axis: down.clone().negate().toArray(), pole: [-.8, -.1, -.45] }
      const work = grasp(b, 'r', right, 1 - away, 1 - ramp(s, .88, 1.02))
      const pouch = { hand: 'r', grip: 'cup', on: 'pelvis', at: [-.212, .965, .02], normal: [.97, 0, .15], fingers: [.1, -.95, .25], pole: [-.55, .15, -.85], go: away, turn: ramp(s, .98, 1.38), flat: away, close: ramp(s, 1.34, 1.5) }
      const see = gaze(b, hub), hip = [-1.0, .50]
      return out([lerp(see[0], hip[0], peek), lerp(see[1], hip[1], peek)], {
        lean: -.12 - .05 * stroke + .04 * peek * (1 - away),
        gear: GEAR.pouch,
        hands: [tire?.touch, away > 0 ? { ...pouch, from: work } : work].filter(Boolean),
      })
    })
    return acts
  }

  // The people beside the landing area are at it whenever an aircraft comes home, in the film or not.
  const watch = flight && createWatch({ rig, flight, prop, DECK })
  const KINDS = { hosing, towing, inspecting, ducking, listening, guarding, turning }
  let playing = false
  /** cue: the cue of the shot, second -> the second of an action. alone: a landing on its own, not one
   *  of the deck story or the living deck. Returns who does what, or null. */
  function play(cue, second, people, alone = true) {
    rest()
    let acts = !alone || !watch ? null : watch.play(cue?.watch ? second(cue.watch) : flight.time(), people)
    if (acts) playing = true
    for (const key in cue ?? {}) {
      const q = SCENES[key]
      if (!q) continue
      const body = (k) => people.find((p) => p.key === k)?.body
      const more = KINDS[q.kind](q, second(cue[key]), body)
      if (more) (acts ??= new Map()), more.forEach((f, k) => acts.set(k, f)), (playing = true)
    }
    // Everybody takes the right place first, so that a look at the partner never lags behind.
    acts?.forEach((f, k) => { const p = people.find((p) => p.key === k); if (p) f(p.body, p) })
    return acts
  }
  // Everything back to where it was: called before each picture, so nothing is left behind by a cut.
  let lent = null
  function rest() {
    lamp = null
    if (!playing) return
    playing = false
    for (const o of Object.values(made)) o.visible = false
    borrowed?.()
    borrowed = null
  }
  // The tractor goes back when a shot without it begins: to its chains, or to where the user had left it.
  let before = null
  function settle(cue) {
    for (const q of Object.values(SCENES)) {
      if (q.kind !== 'towing') continue
      const t = tractors.list.find((x) => x.id === q.tractor), on = !!cue && Object.keys(cue).some((k) => SCENES[k] === q)
      if (on && lent !== q) {
        lent = q
        before = t && (t.moved || tractors.current?.() === t) ? { x: t.x, z: t.z, heading: t.heading, steer: t.steer, roll: t.roll } : null
      } else if (!on && lent === q) {
        lent = null
        borrowed?.()
        borrowed = null
        if (t) before ? tractors.put(t, before) : tractors.home(t)
        if (!links.tow?.load()) links.tow?.detach()
      }
    }
  }
  // One spare spotlight of the scene, which the taxi light leaves at zero in these shots.
  const normal = { angle: beam?.angle, penumbra: beam?.penumbra }
  function light() {
    if (!beam) return
    beam.angle = lamp ? .21 : normal.angle
    beam.penumbra = lamp ? 1 : normal.penumbra
    if (!lamp) return
    beam.intensity = lamp.power
    beam.position.set(...lamp.from)
    beam.target.position.set(...lamp.to)
    beam.updateMatrixWorld()
    beam.target.updateMatrixWorld()
  }
  return { play, settle, light, group, props: made }
}
