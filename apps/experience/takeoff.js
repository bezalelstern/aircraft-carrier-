// Take-off of an E-2D from a catapult and of an MH-60 from a deck spot, as arrays of 60
// steps per second like Simulation/Web/sim.js. Independent of three.js.
// x is metres forward along the start line, y metres to port, z metres above the deck,
// for the aircraft origin between the main wheels. Angles in radians. (est.) marks estimates.
import { brakeShuttle } from '../../Simulation/Web/sim.js'
const G = 9.81,
  RHO = 1.225,
  KT = 0.514444,
  D = Math.PI / 180,
  FPS = 60
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  lerp = (a, b, t) => a + (b - a) * t,
  ease = (t) => ((t = clamp(t, 0, 1)), t * t * (3 - 2 * t))
const recorder = () => {
  const o = { fps: FPS }
  return {
    o,
    push(r) {
      for (const k in r) (o[k] ||= []).push(r[k])
    },
  }
}

// ---------------------------------------------------------------- E-2D
// Two T56-A-427 of 3,803 kW. The propellers turn at a constant 1,106 a minute from start
// to flight, power changes with blade angle.
export const E2D = {
  S: 65.03,
  power: 2 * 3.803e6 * 0.8,
  static: 98e3, // thrust limit of both propellers at low speed, N (est.)
  bar: 7.87, // launch bar tip ahead of the origin, measured on the model
  rpm: 1106,
  stroke: 91,
}
export function hawkeye({ mass = 23500, wind = 25 * KT, deckEnd = 113.5, dt = 0.002 } = {}) {
  const rec = recorder(),
    { S, stroke } = E2D,
    // End airspeed for a lift coefficient of 1.2: 135 kn at 23.5 t. Published: 130 to 150 kn.
    Vend = Math.sqrt((2 * mass * G) / (RHO * S * 1.2)),
    vd = Vend - wind,
    a = (vd * vd) / (2 * stroke),
    // Full power from 3.6, control check from 6.0, salute at 8.8, launch at 12.8.
    T0 = 12.8,
    thrust = (V) => Math.min(E2D.static, E2D.power / Math.max(V, 1)),
    sum = { mass, wind, endDeck: vd, endAir: Vend, accel: a / G, stroke, t0: T0 }
  // The origin of time for the propellers: they already run when the clip starts.
  let x = 0, v = 0, z = 0, w = 0, th = 0, al = 0, rel = null, relX = 0, relV = 0, off = null, peak = 0, minZ = 9, g = 0
  for (let i = 0, t = 0; t < T0 + 28; i++, t += dt) {
    const run = t >= T0,
      thr = ease((t - 3.6) / 2.2)
    let ax = 0, az = 0
    if (run) {
      if (!rel && x >= stroke) {
        sum.rel = rel = t
        relX = x
        relV = v
      }
      if (!off && x >= deckEnd - 1) {
        sum.off = off = t
        sum.offX = x
      }
      const Va = v + wind,
        q = 0.5 * RHO * Va * Va * S
      if (!rel) ax = a * ease((t - T0) / 0.12 + 0.15)
      else {
        const gam = Math.atan2(w, Va),
          since = off ? t - off : 0,
          clean = ease((since - 13) / 9),
          // The pilot holds an attitude first, then a climb rate of 9 m/s.
          want = off ? clamp(5.2 * D + 0.030 * (9 * ease(since / 5) - w), 0, 11.5 * D) : 2.5 * D
        al += clamp(want - al, -7 * D * dt, 7 * D * dt)
        const CL = 0.62 - 0.38 * clean + 5.1 * al,
          CD = 0.075 - 0.035 * clean + 0.043 * CL * CL,
          T = thrust(Va)
        ax = (T * Math.cos(al + gam) - q * CD * Math.cos(gam) - q * CL * Math.sin(gam)) / mass
        az = (T * Math.sin(al + gam) + q * CL * Math.cos(gam) - q * CD * Math.sin(gam)) / mass - G
        if (!off) az = Math.max(0, az)
        if (off) th += clamp(al + gam - th, -8 * D * dt, 8 * D * dt)
        else th += clamp(al - th, 0, 3 * D * dt)
      }
      v += ax * dt
      w = off ? w + az * dt : 0
      x += v * dt
      z += w * dt
      g = ax / G
      peak = Math.max(peak, g)
      if (off && t < off + 5) minZ = Math.min(minZ, z)
    }
    if (t * FPS >= (rec.o.x?.length || 0)) {
      const q = t - 6.0,
        wipe = (k, d = 0.55) => (q > k * d && q < (k + 1) * d ? Math.sin(((q - k * d) / d) * Math.PI) : 0),
        air = off ? t - off : -1
      rec.push({
        x, z, th, vair: v + wind, vdeck: v, g: run ? g : 0, al,
        gear: clamp((air - 2.2) / 8, 0, 1),
        bar: rel ? 1 - ease((t - rel) / 0.6) : 1,
        flaps: 0.66 * (1 - ease((air - 13) / 9)),
        roll: wipe(0) - wipe(1),
        rudder: wipe(2) - wipe(3),
        thr, spool: 1, fold: 0, hook: 0, ab: 0, mc: 0, nc: 0,
        jbd: 0,
        shut: rel ? brakeShuttle(relX, relV, t - rel) : x,
        turns: 0,
      })
    }
  }
  sum.peak = peak
  sum.minZ = minZ
  return { ...rec.o, sum }
}

// ---------------------------------------------------------------- MH-60
export const MH60 = {
  R: 8.18, // published rotor diameter 16.36 m
  rpm: 258,
  tail: 1190,
  tilt: 2.5 * D, // the mast leans forward in the model
}
// The whole start: unfold, turn the rotor up, lift off, hover, slide over the deck edge and
// climb away. Unfolding and run-up are shortened. t is 0 when the wheels leave the deck.
export function seahawk({ mass = 9500, wind = 25 * KT, dt = 0.005 } = {}) {
  const rec = recorder(),
    begin = -34,
    W = mass * G,
    kd = 0.5 * RHO * 3.4, // drag area with stores, m2 (est.)
    sum = { mass, wind, unfold: -33, start: -18.5, full: -4.5, lift: 0, hover: 5.5, slide: 8, go: 13.5, t0: 0, rel: 13.5, off: 0, peak: 0 }
  let x = 0, y = 0, z = 0, vx = 0, vy = 0, vz = 0, pitch = 0, bank = 0, yaw = 0, turns = 0, tail = 0, ax = 0, ay = 0, az = 0, lift = 0
  for (let t = begin; t < 46; t += dt) {
    const spool = ease((t - sum.start) / (sum.full - sum.start)) ** 1.25,
      // Speeds that the pilot asks for, in the ship's frame.
      go = t - sum.go,
      wantZ = t < 0 ? 0 : t < sum.hover ? 1.15 * ease(t / 1.5) * (z < 4.2 ? 1 : 0) : t < sum.go ? 0.5 * clamp(4.8 - z, -1, 1) : 1.2 + 4.3 * ease(go / 7),
      wantY = t < sum.slide ? 0 : t < sum.go + 1.5 ? 3.4 * ease((t - sum.slide) / 2) : lerp(3.4, 9, ease(go / 9)),
      wantX = t < sum.go ? 0 : 42 * ease(go / 17)
    if (t >= 0) {
      const soft = (now, want, k, max) => clamp((want - now) * k, -max, max),
        lag = 1 - Math.exp(-dt / 0.55)
      ax += (soft(vx, wantX, 0.9, 1.75) - ax) * lag
      ay += (soft(vy, wantY, 0.9, 1.9) - ay) * lag
      az += (soft(vz, wantZ, 1.3, 1.6) - az) * lag
      vx += ax * dt
      vy += ay * dt
      vz += az * dt
      x += vx * dt
      y += vy * dt
      z = Math.max(0, z + vz * dt)
    }
    const air = vx + wind,
      drag = kd * air * Math.abs(air),
      // The rotor thrust points along the mast, so the attitude follows from the forces.
      fx = mass * ax + drag,
      fy = mass * ay + kd * 2.2 * vy * Math.abs(vy),
      fz = W + mass * az,
      up = t < 0 ? 0.35 * ease((t - sum.full) / 4) : 1,
      on = ease((z - 0.05) / 0.7), // the deck holds the wheels until then
      // Past about 40 kn the tailplane and trim carry part of the nose-down attitude (est.).
      trim = 3.2 * D * (1 - ease((air - 22) / 26)),
      lag = 1 - Math.exp(-dt / 0.35)
    pitch += ((trim - Math.atan2(fx, fz)) * on - pitch) * lag
    bank += (Math.atan2(-fy, fz) * on - bank) * lag
    const course = Math.atan2(vy, Math.max(vx, 6)) * ease(go / 6)
    yaw += (course - yaw) * (1 - Math.exp(-dt / 1.2))
    lift += ((up * fz) / W - lift) * (1 - Math.exp(-dt / 0.4))
    turns += (spool * MH60.rpm * dt) / 60
    tail += (spool * MH60.tail * dt) / 60
    if ((t - begin) * FPS >= (rec.o.x?.length || 0))
      rec.push({
        x, y, z, th: pitch, roll: bank, yaw, vair: Math.hypot(air, vy), vdeck: 0, vx, vy, vz,
        g: Math.hypot(ax, ay, az + G) / G,
        fold: 1 - clamp((t - sum.unfold) / 13, 0, 1),
        spool, turns, tail,
        // Blade angle above the mast plane, 1 is 5 degrees. The blades hang when they stand.
        cone: spool ** 2 * (0.12 + 0.62 * lift * (mass / 9500)),
        lift, thr: clamp(0.25 + 0.75 * lift, 0, 1) * spool,
        gear: 0, bar: 0, flaps: 0, rudder: 0, hook: 0, ab: 0, mc: 0, nc: 0, jbd: 0, shut: 0,
      })
  }
  sum.begin = begin
  return { ...rec.o, sum }
}
