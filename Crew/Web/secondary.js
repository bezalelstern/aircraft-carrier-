// Secondary motion of the crew: the wind that everybody on deck shares, the exhaust of a jet, and
// two webbing straps on the vest that trail a movement and settle after it. Plain numbers, no
// three.js. Everything is a function of time and place, so a seek gives the same picture as playing.
// Directions of the wind are in ship axes, x forward and z starboard. A strength of 1 is the wind
// over the deck in the film, about 14 m/s.
const { min, max, sin, cos, exp, hypot, tanh, floor, PI } = Math
const TILT = 40 * PI / 180

// ------------------------------------------------------------------ straps
// The tails of the side adjusters: sewn to the edge of the vest at the back of both hips, out of
// reach of the hands. at: the sewn end in the rest pose. out: away from the body. along: forward.
const HEM = .935, WIDE = .1755
export const STRAPS = [1, -1].map((side) => ({
  at: [side * WIDE * cos(TILT), HEM, .02 - WIDE * sin(TILT)],
  out: [side * cos(TILT), 0, -sin(TILT)],
  along: [side * sin(TILT), 0, cos(TILT)],
}))
// Hanging still: metres below the sewn end, and how far it lies out from there.
export const DROP = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((k) => [k * .021, .003])
export const LENGTH = .21, WIDTH = .03
/** How loose the vest is at a height of the rest pose: 0 where it is closed, 1 at its edge. */
export const hem = (y) => { const u = min(1, max(0, (.99 - y) / .075)); return u * u * (3 - 2 * u) }
/** How much of the turn at the tip is reached at u, 0 at the sewn end and 1 at the tip. */
export const bend = (u) => .3 + .7 * u
/** Skin of the vest at the sewn end, so that the strap keeps its place on the cloth. */
export function sewn({ position, joint, share, gear }, at) {
  let best = 1e9, v = 0
  for (let i = 0; i < position.count; i++) {
    if (gear.getX(i) > .5) continue
    const d = hypot(position.getX(i) - at[0], position.getY(i) - at[1], position.getZ(i) - at[2])
    if (d < best) (best = d), (v = i)
  }
  return { joints: [0, 1, 2, 3].map((k) => joint.getComponent(v, k)), weights: [0, 1, 2, 3].map((k) => share.getComponent(v, k)) }
}

// ------------------------------------------------------------------ wind
// The same way that the rain of Ocean/weather.js drives: from the bow, and a little from port.
export const BREEZE = { x: -.85, z: .52 }
/** The wind at a place: a steady part, and gusts that run down the deck and reach people in turn. */
export function breeze(clock, x, z, phase = 0, storm = 0, o = {}) {
  const s = clock - (x * BREEZE.x + z * BREEZE.z) / 13
  const gust = .20 * sin(s * 1.31 + .4) + .13 * sin(s * 2.93 + 1.7) + .07 * sin(s * 6.1 + phase)
  const veer = .10 * sin(s * .83 + 2) + .09 * sin(phase * 3.1)
  const force = (1 + .9 * storm) * (.94 + .12 * sin(phase * 5.7)) * (1 + gust)
  o.x = force * (BREEZE.x * cos(veer) - BREEZE.z * sin(veer))
  o.z = force * (BREEZE.z * cos(veer) + BREEZE.x * sin(veer))
  return o
}

// ------------------------------------------------------------------ jet
/**
 * What a jet sends to a person. nozzle: { x, y, z } in ship axes, aft: unit vector that the exhaust
 * leaves along, power: 1 at military power, about 1.5 with the burner. shields: raised blast deflectors
 * { x, z, c, s, a, b, up } as in obstacles.js, up from 0 to 1. at: { x, y, z } of the chest.
 * Gives the push and, in shake, the buffeting close to the engines.
 */
export function wash(nozzle, aft, power, shields, at, o = {}) {
  o.x = o.z = o.shake = 0
  if (power <= .02) return o
  const dx = at.x - nozzle.x, dy = at.y - nozzle.y, dz = at.z - nozzle.z,
    s = dx * aft.x + dy * aft.y + dz * aft.z, far = hypot(dx, dy, dz), r = hypot(dx - s * aft.x, dy - s * aft.y, dz - s * aft.z)
  o.shake = power * exp(-far / 9)
  let open = 1
  for (const q of shields) {
    const gap = (q.x - nozzle.x) * aft.x + (q.z - nozzle.z) * aft.z, side = Math.abs((q.x - nozzle.x) * aft.z - (q.z - nozzle.z) * aft.x)
    if (gap < 0 || gap > 45 || side > 7) continue
    // Behind the raised plate little is left. Next to it, some of the deflected stream arrives.
    if (s > gap - 1) open *= 1 - .88 * q.up
    const px = at.x - q.x, pz = at.z - q.z, u = px * q.c + pz * q.s, v = pz * q.c - px * q.s,
      edge = hypot(max(0, Math.abs(u) - q.a), max(0, Math.abs(v) - q.b)), l = max(1, hypot(px, pz)),
      spill = q.up * power * 7 / (1 + gap / 7) * exp(-edge / 7) * (s > gap - 1 ? .5 : 1)
    o.x += spill * px / l
    o.z += spill * pz / l
  }
  if (s > 0) {
    const w = 2.5 + .16 * s, core = open * power * 14 / (1 + s / 7) * exp(-((r / w) ** 2) - s / 90)
    o.x += core * aft.x
    o.z += core * aft.z
  }
  // A person feels a storm, not the full stream: nobody stands in it.
  const l = hypot(o.x, o.z), k = l > 1e-6 ? 2.4 * tanh(l / 2.4) / l : 0
  o.x *= k
  o.z *= k
  return o
}

// ------------------------------------------------------------------ straps of one person
// Radians: along, out, and the least out that clears the body for five ways to point, SWAYS along.
export const SWAYS = [-.8, -.4, 0, .4, .8], CHANNELS = 2 + SWAYS.length
const SCALE = 8192
/** info: Crew-Motion.json, baked: Crew-Straps.bin from Crew/Source/straps.mjs, one row for every row of motion. */
export function createStraps(info, baked, sew) {
  const src = new Int16Array(baked), ROW = CHANNELS * STRAPS.length, rows = src.length / ROW
  if (rows !== info.frames) throw Error('Crew-Straps.bin does not fit the motion: run Crew/Source/straps.mjs')
  const sum = new Float32Array(ROW), axis = [0, 0, 0]
  function add(name, t, k) {
    const c = info.clips[name], f = t * info.fps, i = floor(f), u = f - i,
      at = (n) => (c.start + (c.once ? min(max(n, 0), c.frames - 1) : ((n % c.frames) + c.frames) % c.frames)) * ROW,
      a = at(i), b = at(i + 1)
    for (let j = 0; j < ROW; j++) sum[j] += k * (src[a + j] * (1 - u) + src[b + j] * u) / SCALE
  }
  /** Turn a direction of the rest pose as the cloth at the sewn end is turned now. */
  function carry(rig, n, k, d) {
    const { joints, weights } = sew[k]
    axis[0] = axis[1] = axis[2] = 0
    for (let i = 0; i < 4; i++) {
      const w = weights[i], o = (n * rig.bones + joints[i]) * 12
      if (w) for (let j = 0; j < 3; j++) axis[j] += w * (rig.out[o + j * 4] * d[0] + rig.out[o + j * 4 + 1] * d[1] + rig.out[o + j * 4 + 2] * d[2])
    }
    return axis
  }
  /**
   * Turn of each strap at its tip: o[2k] along, o[2k + 1] out. n: the row of the person, solved. p: the
   * same person. x, z: the wind in the person's own axes.
   */
  return function hang(rig, n, p, x, z, o, from) {
    const blend = p.clipB && p.mix > 0 ? min(1, p.mix) : 0, over = p.over ? p.overMix || 0 : 0
    sum.fill(0)
    add(p.clip, p.time, (1 - blend) * (1 - over))
    if (blend) add(p.clipB, p.timeB, blend * (1 - over))
    if (over) add(p.over, p.overTime, over)
    const force = hypot(x, z), drag = force > 1e-6 ? 1.12 * tanh(.62 * force) / force : 0
    for (let k = 0; k < STRAPS.length; k++) {
      const { along, out } = STRAPS[k], j = k * CHANNELS
      let a = carry(rig, n, k, along)
      // A turn of the whole body leaves the tip behind.
      const swing = sum[j] + drag * (a[0] * x + a[2] * z) + .11 * (k ? -1 : 1) * (p.spin || 0)
      a = carry(rig, n, k, out)
      const into = a[0] * x + a[2] * z, lift = sum[j + 1] + drag * into
      o[from + 2 * k] = max(-1.25, min(1.25, swing))
      // It lies on the vest when the wind presses it there, and never goes inside.
      // The trousers fill below it on the side away from the wind and carry it out.
      const lee = force > 1e-6 ? min(1, max(0, (into / force + .75) / 1.1)) : 0,
        u = max(0, min(3.999, swing / .4 + 2)), q = j + 2 + floor(u),
        least = sum[q] + (u - floor(u)) * (sum[q + 1] - sum[q]) + .02 + .3 * (1 - exp(-force)) * lee * lee * (3 - 2 * lee), d = lift - least
      o[from + 2 * k + 1] = min(1.35, least + (d > .12 ? d : d < -.12 ? 0 : (d + .12) ** 2 / .48))
    }
  }
}
