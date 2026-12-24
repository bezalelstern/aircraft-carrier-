// Landing of an E-2D in the arresting wires and of an MH-60 on a deck spot, in the format of
// takeoff.js. The E-2D uses the pilot, the moving deck, the wire and the landing officer of
// Landing/Web/recovery.js with its own numbers. (est.) marks estimates.
import { recover } from '../../Landing/Web/recovery.js'
import { E2D, MH60 } from './takeoff.js'

const G = 9.81,
  RHO = 1.225,
  KT = 0.514444,
  D = Math.PI / 180,
  FPS = 60
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t,
  ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))

// ---------------------------------------------------------------- E-2D
// Travel of the main struts on the model: 11 cm longer in the air than parked, 12 cm shorter
// when pressed in. The nose strut of the model does not move, so its travel here is short.
const line = (a, b) => [0, 0.2, 0.4, 0.6, 0.8, 1].map((c) => lerp(a, b, c))
export const HAWK = {
  f: {
    S: E2D.S,
    I: 2.6e5, // pitch inertia (est.)
    cg: [0.8, 2.3], // (est.)
    CLa: 5.1,
    kInd: 0.043,
    cbar: 2.9,
    ctl: 0.42,
    mil: E2D.static,
    ab: E2D.static,
    idle: 3e3,
    // Hinge, length and angles of the hook, measured on the model.
    hookPin: [-6.548, 1.273],
    hookR: 1.925,
    hookA0: -5.19,
    hookA1: 62,
  },
  legs: {
    main: { Z: line(-0.11, 0.12), us: 0.11, U: 0.27, max: 0.23, c0: 1.6e4, c1: 1.5e5 },
    nose: { Z: line(-0.06, 0.06), us: 0.06, U: 0.16, max: 0.12, c0: 8e3, c1: 8e4 },
  },
  nose: 7.14,
  main: 0,
  // Full flaps in the slipstream. About 105 kn at 20 t. Published for the E-2C: 103 to 115 kn.
  CL0: 1.24,
  CD0: 0.17,
  CLmax: 2.3,
  aoa: 5 * D,
  IZ: 5e5, // (est.)
  go: [6 * D, 9 * D],
  fold: [6, 11],
  rest: 19,
}
export const hawkeyeLanding = (o) => recover({ mass: 20000, ...o, plane: HAWK })
// The strut property of the rig: the main wheels hang 11 cm lower in the air, and on deck
// they follow the height of the aircraft.
export const strutAt = (z) => (z > 0 ? Math.min(1, z / 0.11) : Math.max(-1, z / 0.12))

// ---------------------------------------------------------------- MH-60
// The approach comes from astern on the port side with a slope of about 4 degrees, slows down
// beside the spot, slides over it, hovers and lets down. Then the rotor stops and folds.
// t is 0 at touchdown. x, y, z and the angles as in seahawk(). rough: 0..1, gusts and sway.
export function seahawkLanding({ mass = 9000, wind = 25 * KT, rough = 0.3, seed = 1, dt = 0.005 } = {}) {
  const rec = { fps: FPS },
    W = mass * G,
    kd = 0.5 * RHO * 3.4,
    air0 = 80 * KT, // approach speed through the air
    u0 = Math.max(18, air0 - wind),
    HOVER = 4.2,
    SIDE = 17,
    sum = { mass, wind, rough, td: 0, let: -7.2, over: -11.5, slide: -19, beside: -21, slow: -51, begin: -57, stopped: 21, cut: 4, fold: 23, end: 37, peak: 0 }
  // Ground speed: steady, then an even slowing down. Its integral gives the way to go.
  const span = sum.beside - sum.slow,
    speed = (t) => u0 * (1 - ease((t - sum.slow) / span)),
    way = (t) => {
      const q = clamp((t - sum.slow) / span, 0, 1)
      return u0 * (Math.max(0, sum.slow - t) + span * (0.5 - (q - q ** 3 + q ** 4 / 2)))
    },
    S = (t, T, k) => Math.sin((2 * Math.PI * t) / T + ((seed * 1.7 + k * 2.4) % 6.283)),
    // The pilot never holds it quite still. It fades out as the wheels come down.
    calm = (t) => (0.12 + 0.75 * rough) * (1 - ease((t + 3.5) / 3)),
    path = (t) => {
      const go = way(t),
        s = ease((t - sum.slide) / (sum.over - sum.slide)),
        c = calm(t),
        near = 1 - ease(go / 160),
        // 0.55 m/s down to the deck
        down = clamp((t - sum.let) / (sum.td - sum.let), 0, 1),
        fall = down < 0.12 ? (down * down) / 0.24 : down - 0.06
      return [
        -go + c * (0.5 * S(t, 7.3, 1) + 0.3 * S(t, 4.1, 2)),
        (SIDE + 0.085 * go) * (1 - s) + c * (0.6 * S(t, 6.1, 3) + 0.25 * S(t, 3.7, 4)),
        Math.max(0, (HOVER + 1.4 * (1 - s)) * (1 - fall / 0.94) + 0.075 * go * ease(go / 60) + c * (0.35 * S(t, 5.3, 5) + 0.15 * S(t, 2.9, 6)) * (0.4 + 0.6 * near)),
      ]
    }
  let pitch = 0, bank = 0, yaw = 0, lift = 1, first = true
  // Turns of the shafts back from the stop, so that the blades stand where they fold.
  const spool = (t) => 1 - ease((t - sum.cut) / (sum.stopped - sum.cut)) ** 0.8
  let left = 0, leftTail = 0
  for (let t = sum.begin; t < sum.end; t += dt) {
    left += (spool(t) * MH60.rpm * dt) / 60
    leftTail += (spool(t) * MH60.tail * dt) / 60
  }
  let turns = Math.ceil(left) - left,
    tail = Math.ceil(leftTail) - leftTail
  for (let t = sum.begin; t < sum.end; t += dt) {
    const h = 0.25,
      a = path(t - h),
      b = path(t),
      c = path(t + h),
      aboard = t >= 0,
      v = b.map((_, i) => (aboard ? 0 : (c[i] - a[i]) / (2 * h))),
      acc = b.map((q, i) => (t > -h ? 0 : (c[i] - 2 * q + a[i]) / (h * h))),
      air = v[0] + wind,
      fx = mass * acc[0] + kd * air * Math.abs(air),
      fy = mass * acc[1] + kd * 2.2 * v[1] * Math.abs(v[1]),
      fz = W + mass * acc[2],
      on = aboard ? 0 : ease((b[2] - 0.02) / 0.5),
      trim = 3.2 * D * (1 - ease((air - 22) / 26)),
      lag = 1 - Math.exp(-dt / 0.35),
      up = aboard ? 0.35 * (1 - ease(t / 2.5)) : 1
    const want = [(trim - Math.atan2(fx, fz)) * on, Math.atan2(-fy, fz) * on, Math.atan2(v[1], Math.max(v[0], 8)) * ease((way(t) - 40) / 200)]
    if (first) {
      ;[pitch, bank, yaw] = want
      first = false
    }
    // The wheels level the fuselage quickly.
    const k = aboard ? 1 - Math.exp(-dt / 0.18) : lag
    pitch += (want[0] - pitch) * k
    bank += (want[1] - bank) * k
    yaw += (want[2] - yaw) * (1 - Math.exp(-dt / 0.8))
    lift += ((up * fz) / W - lift) * (1 - Math.exp(-dt / 0.4))
    const n = spool(t)
    turns += (n * MH60.rpm * dt) / 60
    tail += (n * MH60.tail * dt) / 60
    if ((t - sum.begin) * FPS >= (rec.x?.length || 0)) {
      const r = {
        x: aboard ? 0 : b[0], y: aboard ? 0 : b[1], z: aboard ? 0 : b[2],
        th: pitch, roll: bank, yaw, vair: Math.hypot(air, v[1]), vdeck: 0,
        g: Math.hypot(acc[0], acc[1], acc[2] + G) / G,
        fold: ease((t - sum.fold) / 13), spool: n, turns, tail,
        cone: n ** 2 * (0.12 + 0.62 * lift * (mass / 9500)),
        lift, thr: clamp(0.25 + 0.75 * lift, 0, 1) * n,
        // The tailplane hangs down in slow flight and levels out with speed.
        stabilator: n * (1 - 0.85 * ease((air - 15) / 22)),
        gear: 0, bar: 0, flaps: 0, rudder: 0, hook: 0, ab: 0, mc: 0, nc: 0, jbd: 0, shut: 0,
      }
      for (const q in r) (rec[q] ||= []).push(r[q])
      if (!aboard) sum.peak = Math.max(sum.peak, r.g)
    }
  }
  return { ...rec, sum }
}
