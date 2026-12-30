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
  function solveLimb(g, t, kneel = 0) {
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
    // The technician's raised left knee occupies the default elbow path.
    // Lead with the forearm above the knee, then settle the fingers on the hub.
    if (t.clearance) {
      const u=t.clearance, scale=(1-u)/max(1e-6,hypot(kx,ky,kz))
      const along=.48*dx+dz
      kx=kx*scale+u*(.48-along*dx)
      ky=ky*scale-u*along*dy
      kz=kz*scale+u*(1-along*dz)
    }
    // A hand that holds something names the side its elbow opens to.
    if (t.pole) {
      const u = t.open, scale = (1 - u) / max(1e-6, hypot(kx, ky, kz)), [px, py, pz] = t.pole
      const along = px * dx + py * dy + pz * dz
      kx = kx * scale + u * (px - along * dx)
      ky = ky * scale + u * (py - along * dy)
      kz = kz * scale + u * (pz - along * dz)
    }
    // Solve a supported knee on the intersection circle of hip and ankle
    // spheres. Measure the height at the joint, leaving space for trousers.
    if (kneel) {
      const along = (g.l1*g.l1 + L*L - g.l2*g.l2) / (2*L)
      const radius = sqrt(max(0, g.l1*g.l1 - along*along))
      const horizontal = hypot(dx,dz)
      if (radius * horizontal > 1e-5) {
        // The trouser folds under each knee flatten as the officer points.
        // Match C01's skinned surface in the low and upright parts of the hold.
        const upright = ease((abs(kneel) - .985) / .015) * ease((H[id.pelvis * 3 + 1] - .315) / .085)
        const pad = kneel > 0 ? .076 - .016 * upright : .0835 - .009 * upright
        const down = max(-1, (H[h+1] + along*dy - pad) / (radius*horizontal))
        // Interpolate angles in that plane to avoid the knee snapping
        // through the deck as the officer stands up again.
        const sign = Math.sign(kneel)
        const from = Math.atan2(-sign * (kx*dz - kz*dx), -ky)
        const to = down < .91 ? Math.acos(down) : Math.acos(.91)*max(0, 1-(down-.91)/.355)**2

        // Guide the knee around the ankle before loading it. Aiming for
        // the lowest reachable point too early drags the knee along the deck.
        const arc = from + abs(kneel) * (1.17 - from)
        const settle = ease((abs(kneel) - .78) / .22)
        const angle = arc + settle * (to - arc)
        const radial = cos(angle), lateral = sign * sin(angle)
        kx = (dx*dy*radial - dz*lateral) / horizontal
        ky = -horizontal*radial
        kz = (dz*dy*radial + dx*lateral) / horizontal
      }
    }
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
   * n: row in the texture. p: { clip, time, clipB, timeB, mix, over, overTime, overMix, yaw, pitch, steps, turn, shrug }.
   * turn: of the chest, shrug: how far the shoulders come up, both in radians.
   * steps, from gait.js: where both feet are, in the space of the person.
   */
  // Finish the descending arc with a bend above the pelvis,
  // preserving leg IK and the mirrored signal.
  function reachDeck(clip, time) {
    if (clip !== 'launch' && clip !== 'launchR') return 0
    return .113 * ease((time - 2.62) / .52) * ease((3.67 - time) / .33)
  }
  // Straighten the pointing finger as the wrist finishes its arc. The
  // mirrored clip curls around the opposite Z axis. Leave the salute alone.
  function point(clip, time) {
    if (clip !== 'launch' && clip !== 'launchR') return 0
    const side = clip === 'launch' ? 1 : -1
    return side * ease((time - 3.46) / .45) * ease((5.76 - time) / .37)
  }
  const stance = [foot(),foot()]
  // C01 launch. Place the outside boot before the other heel rolls up.
  // Use fixed marks in the officer's local space, independent of playback
  // direction. The upper body still follows the authored signal.
  // How much of the planned stance is in force. Outside of it the clip has his feet.
  const staged = (clip, t) => clip === 'launch' || clip === 'launchR' ? ease((t - 1.65) / .22) * ease((7.33 - t) / .28) : 0
  // As the hips go down they pass over the boot in front, then settle between boot and knee.
  function overBoot(clip, t) {
    if (!staged(clip, t)) return 0
    return (clip === 'launch' ? 1 : -1) * .05 * ease((t - 2.18) / .46) * ease((3.38 - t) / .70)
  }
  const marks = {}, tilt = new Float32Array(4)
  let grip = 0 // how firmly the marks hold the boots, 0 to 1
  const LEVEL = [0, 0, 0, 1]
  const heading = (q, half) => { q[0] = q[2] = 0; q[1] = sin(half); q[3] = cos(half) }
  function lunge(clip, t, targets) {
    if (clip !== 'launch' && clip !== 'launchR') return 0
    const side = clip === 'launch' ? 1 : -1
    const weight = staged(clip, t)
    if (!weight) return 0
    if (!targets) { targets = feet(clip, t, stance); grip = weight }
    const start = marks[clip] ??= feet(clip, 1.76)
    const step = ease((t - 1.87) / .59) * ease((7.06 - t) / .84)
    const pivot = ease((t - 2.46) / .45) * ease((6.36 - t) / .90)
    const knee = ease((t - 2.02) / .98) * ease((6.47 - t) / 1.08)
    // The rear boot turns with the knee above it, so the shin never twists.
    const turn = ease((t - 2.36) / .58) * ease((6.40 - t) / .92)
    for (let i = 0; i < 2; i++) {
      const lead = i === (side > 0 ? 0 : 1)
      const boot = targets[i], home = start[i], u = lead ? step : pivot
      const lift = (lead ? .085 : .04) * 4 * u * (1 - u)
      const x = side * (lead ? .655 : -.072), z = lead ? .19 : -.265
      boot.x += weight * (home.x + (x - home.x) * u - boot.x)
      boot.z += weight * (home.z + (z - home.z) * u - boot.z)
      boot.y += weight * (home.y + (lead ? 0 : .112) * u + lift - boot.y)
      boot.lift = lift
      boot.yaw = lead ? side * 2.67 * knee : 0
      // Quaternion half angles. Turn the foot, then lift the heel about its local X axis.
      if (lead) {
        heading(extra, side * .45)
        slerp(extra, home.q, extra, u)
      } else {
        // Keep turn and heel apart: a single slerp would roll the boot on its side.
        const q = home.q, from = Math.atan2(q[1], q[3])
        heading(extra, -from)
        mul(tilt, 0, extra, 0, q, 0)
        slerp(tilt, tilt, LEVEL, u)
        heading(extra, from + (side * .68 - from) * turn)
        axis[0] = sin(.61 * u); axis[1] = axis[2] = 0; axis[3] = cos(.61 * u)
        mul(extra, 0, extra, 0, axis, 0)
        mul(extra, 0, extra, 0, tilt, 0)
      }
      slerp(boot.q, boot.q, extra, weight)
    }
    return side * (1 + knee)
  }
  // The same two-bone geometry works for a shoulder, elbow and wrist.
  // Preserve wrist rotation and solve for a fingertip on the exposed wheel.
  const arms = ['l','r'].map(side => {
    const thigh=id['upperarm_'+side], calf=id['lowerarm_'+side], foot=id['hand_'+side]
    const length = i => hypot(off[i*3],off[i*3+1],off[i*3+2])
    return {thigh,calf,foot,l1:length(calf),l2:length(foot),tip:id['middle_03_'+side],end:id['thumb_03_'+side]}
  })
  const wrist = {...foot(),yaw:0}
  function inspect(hit) {
    const g = arms[hit.x < 0 ? 1 : 0], f = 3*g.foot, tip = 3*g.tip
    for (let i=0;i<4;i++) wrist.q[i]=D[4*g.foot+i]
    wrist.x=H[f]+(hit.x-H[tip])*hit.weight
    wrist.y=H[f+1]+(hit.y-H[tip+1])*hit.weight
    wrist.z=H[f+2]+(hit.z-H[tip+2])*hit.weight
    wrist.clearance = hit.x > 0 ? (hit.clearance ?? hit.weight) : 0
    solveLimb(g,wrist)
    for(let b=g.foot+1;b<=g.end;b++) place(A,b)
  }

  // ------------------------------------------------------------------ hands that hold something
  // A palm has its own frame, read once from the rest pose: along the fingers, towards the
  // index finger, and out of the palm. AT is the middle of the palm, THICK the glove below it.
  const AT = .07, THICK = .033
  // Turn of the three joints of a finger towards the palm, from the knuckle out, and how far
  // the thumb comes up to lie beside it, in radians.
  const GRIPS = { flat: { fingers: [-.04, -.12, -.24], thumb: .52 }, round: { fingers: [-.10, .02, .62], thumb: .50 },
    // Under a hose, and over the ear cup of a helmet.
    hose: { fingers: [.55, 1.55, 2.35], thumb: .75 }, glasses: { fingers: [.50, 1.35, 1.95], thumb: -.30 }, cup: { fingers: [.10, .38, .62], thumb: .60 } }
  const unit = v => { const l = hypot(...v); return v.map(x => x / l) }
  const cross = (a, b) => [a[1]*b[2] - a[2]*b[1], a[2]*b[0] - a[0]*b[2], a[0]*b[1] - a[1]*b[0]]
  const palms = ['l', 'r'].map((s, i) => {
    const at = n => [0, 1, 2].map(k => rest[id[n + '_' + s] * 3 + k]), less = (a, b) => a.map((x, k) => x - b[k])
    const f = unit(less(at('middle_01'), at('hand'))), n = unit(cross(f, less(at('index_01'), at('pinky_01')))).map(x => i ? -x : x)
    const frame = [f, cross(n, f), n]
    const tip = less(at('thumb_03'), at('thumb_01')), up = tip[0]*n[0] + tip[1]*n[1] + tip[2]*n[2]
    return { frame, thumb: id['thumb_01_' + s], spread: cross(unit(tip.map((x, k) => x - up*n[k])), n), middle: f.map((x, k) => x * AT + n[k] * THICK), fingers: ['index', 'middle', 'ring', 'pinky'].map(k => id[k + '_01_' + s]) }
  })
  // Quaternion of the turn that takes three perpendicular directions to three others.
  function between(from, to, o) {
    const m = (r, c) => to[0][r]*from[0][c] + to[1][r]*from[1][c] + to[2][r]*from[2][c]
    const a = m(0,0), b = m(1,1), c = m(2,2), t = a + b + c
    if (t > 0) { const s = sqrt(t + 1) * 2; o[0] = (m(2,1) - m(1,2))/s; o[1] = (m(0,2) - m(2,0))/s; o[2] = (m(1,0) - m(0,1))/s; o[3] = s/4 }
    else if (a > b && a > c) { const s = sqrt(1 + a - b - c) * 2; o[0] = s/4; o[1] = (m(0,1) + m(1,0))/s; o[2] = (m(0,2) + m(2,0))/s; o[3] = (m(2,1) - m(1,2))/s }
    else if (b > c) { const s = sqrt(1 + b - a - c) * 2; o[0] = (m(0,1) + m(1,0))/s; o[1] = s/4; o[2] = (m(1,2) + m(2,1))/s; o[3] = (m(0,2) - m(2,0))/s }
    else { const s = sqrt(1 + c - a - b) * 2; o[0] = (m(0,2) + m(2,0))/s; o[1] = (m(1,2) + m(2,1))/s; o[2] = s/4; o[3] = (m(1,0) - m(0,1))/s }
  }
  // The forearm rolls with the palm. All of the turn at the wrist would wring the cuff.
  function rollCuff(g, amount) {
    const w = 4*g.foot
    const e = 4*g.calf, k = 3*g.foot, l = g.l2, x = off[k]/l, y = off[k+1]/l, z = off[k+2]/l
    const ax = -D[e], ay = -D[e+1], az = -D[e+2], aw = D[e+3], bx = D[w], by = D[w+1], bz = D[w+2], bw = D[w+3]
    const qx = aw*bx + ax*bw + ay*bz - az*by, qy = aw*by - ax*bz + ay*bw + az*bx, qz = aw*bz + ax*by - ay*bx + az*bw, qw = aw*bw - ax*bx - ay*by - az*bz
    const half = .6 * amount * Math.atan2((x*qx + y*qy + z*qz) * (qw < 0 ? -1 : 1), abs(qw))
    extra[0] = x*sin(half)
    extra[1] = y*sin(half)
    extra[2] = z*sin(half)
    extra[3] = cos(half)
    mul(D, e, D, e, extra, 0)
  }
  const aimed = new Float32Array(4), middle = new Float32Array(3), bent = new Float32Array(4), still = new Float32Array(3)
  /**
   * Put a palm on a surface. at: the point under the middle of the palm. fingers, normal: where
   * the fingers point, and into the surface. go: how far the wrist is on its way there, 0 to 1.
   * turn: how far the hand has turned. flat: how far the fingers left the clip for a flat hand,
   * close: and from there for the grip.
   * pole: the side that the elbow opens to.
   */
  function hold(h) {
    const right = h.hand === 'r' ? 1 : 0, g = arms[right], palm = palms[right], f = 3*g.foot, w = 4*g.foot
    const n = unit(h.normal), along = h.fingers[0]*n[0] + h.fingers[1]*n[1] + h.fingers[2]*n[2]
    const d = unit(h.fingers.map((x, k) => x - along * n[k]))
    between(palm.frame, [d, cross(n, d), n], aimed)
    slerp(wrist.q, D.subarray(w, w + 4), aimed, h.turn)
    reach(middle, 0, still, 0, wrist.q, 0, palm.middle, 0)
    wrist.x = H[f] + (h.at[0] - middle[0] - H[f]) * h.go
    wrist.y = H[f+1] + (h.at[1] - middle[1] - H[f+1]) * h.go
    wrist.z = H[f+2] + (h.at[2] - middle[2] - H[f+2]) * h.go
    wrist.clearance = 0
    wrist.pole = h.pole
    wrist.open = h.go
    solveLimb(g, wrist)
    wrist.pole = null
    rollCuff(g, h.turn)
    for (let b = g.foot + 1; b <= g.end; b++) place(A, b)
    // Fingers bend about the line through the knuckles, seen from the hand.
    const open = GRIPS.flat, grip = GRIPS[h.grip ?? 'flat'], u = h.close || 0
    if (h.flat > 0) for (const first of [...palm.fingers, palm.thumb]) for (let j = 0; j < 3; j++) {
      const b = first + j, half = (first === palm.thumb ? open.thumb + (grip.thumb - open.thumb)*u : open.fingers[j] + (grip.fingers[j] - open.fingers[j])*u) / 2, a = first === palm.thumb ? palm.spread : palm.frame[1]
      extra[0] = -a[0]*sin(half)
      extra[1] = -a[1]*sin(half)
      extra[2] = -a[2]*sin(half)
      extra[3] = cos(half)
      mul(bent, 0, D, w, extra, 0)
      if (j) reach(H, b*3, H, (b-1)*3, D, (b-1)*4, off, b*3)
      slerp(bent, D.subarray(b*4, b*4 + 4), bent, h.flat)
      D.set(bent, b*4)
    }
  }
  // A closed hand around a bar, as it holds a signal baton. bar: the middle of the grip. axis: the
  // way the bar points on the side of the thumb. normal: out of the palm. The other fields as above.
  const bars = ['l', 'r'].map((k, i) => {
    const [centre, up] = info.grip[k], a = unit(up), n = palms[i].frame[2], d = a[0]*n[0] + a[1]*n[1] + a[2]*n[2], m = unit(n.map((x, j) => x - d*a[j]))
    return { frame: [a, m, cross(a, m)], middle: centre.map((x, j) => x - rest[id['hand_' + k] * 3 + j]) }
  })
  function clasp(h) {
    const right = h.hand === 'r' ? 1 : 0, g = arms[right], own = bars[right], f = 3*g.foot, w = 4*g.foot
    const a = unit(h.axis), d = h.normal[0]*a[0] + h.normal[1]*a[1] + h.normal[2]*a[2], m = unit(h.normal.map((x, j) => x - d*a[j]))
    between(own.frame, [a, m, cross(a, m)], aimed)
    slerp(wrist.q, D.subarray(w, w + 4), aimed, h.turn)
    reach(middle, 0, still, 0, wrist.q, 0, own.middle, 0)
    for (const [j, k] of ['x', 'y', 'z'].entries()) wrist[k] = H[f+j] + (h.bar[j] - middle[j] - H[f+j]) * h.go
    wrist.clearance = 0
    wrist.pole = h.pole
    wrist.open = h.go
    solveLimb(g, wrist)
    wrist.pole = null
    rollCuff(g, h.turn)
    // The fingers come from the baton grip, the thumb lies against them.
    const from = A.q.slice(w + 4, 4*(g.end + 1))
    for (let b = g.foot + 1; b <= g.end; b++) {
      slerp(bent, A.q.subarray(b*4, b*4 + 4), gripPose.q.subarray(b*4, b*4 + 4), h.close)
      A.q.set(bent, b*4)
      place(A, b)
      if (h.close > .5 && b >= g.end - 1) curlThumb(b, g.foot, right ? -1 : 1, b === g.end)
    }
    A.q.set(from, w + 4)
  }
  // The free hand of somebody on one knee rests on that thigh, elbow out.
  const THIGH = { along: .50, front: .088 }
  function restOnThigh(h) {
    const right = h.hand === 'r' ? 1 : 0, g = LEG[right], a = 3*g.thigh, b = 3*g.calf, side = right ? -1 : 1
    const leg = unit([0, 1, 2].map(k => H[b+k] - H[a+k])), out = unit([-leg[0]*leg[2] + side*.25, -leg[1]*leg[2], 1 - leg[2]*leg[2]])
    hold({ ...h, at: [0, 1, 2].map(k => H[a+k] + (H[b+k] - H[a+k]) * THIGH.along + out[k] * THIGH.front),
      normal: out.map(x => -x), fingers: [leg[0] - side*.55, leg[1], leg[2]], pole: [side, .1, -.5] })
  }

  // For signal batons, take the finger rotations only from the closed
  // grip. The wrist, elbows and shoulders retain their own clip timing.
  const gripPose=pose()
  sample('comeW',.7,gripPose)
  // Oppose the thumbs to the fingers around the grip in hand space.
  // Each handset has its own mirrored rest offsets.
  const localAxis=new Float32Array(3), origin=new Float32Array(3), worldAxis=new Float32Array(3)
  function curlThumb(b,hand,sign,tip) {
    const n=b*3, prev=n-3, q=b-1
    localAxis[0]=sign*(tip ? .017:-.033)
    localAxis[1]=tip?-.008:-.022
    localAxis[2]=tip ? .029:.013
    reach(worldAxis,0,origin,0,D,hand*4,localAxis,0)
    const len=hypot(...worldAxis), l=hypot(off[n],off[n+1],off[n+2])
    swing(q,(H[n]-H[prev])/l,(H[n+1]-H[prev+1])/l,(H[n+2]-H[prev+2])/l,
          worldAxis[0]/len,worldAxis[1]/len,worldAxis[2]/len)
    place(A,b)
  }
  // C01's upper arm rolls nearly half a turn against the forearm as the
  // officer reaches down. Remove the axial part of the shoulder rotation
  // after posing the chain, so the elbow, glove and fingers keep their paths.
  function settleSleeve(clip, time, mix) {
    if (clip !== 'launch' && clip !== 'launchR') return
    const weight = mix * ease((time - 2.36) / .30) * ease((4.02 - time) / .40)
    if (!weight) return
    const elbow = clip === 'launch' ? id.lowerarm_r : id.lowerarm_l
    const k = elbow * 3, i = above[elbow] * 4
    const length = hypot(off[k], off[k+1], off[k+2])
    const x = off[k] / length, y = off[k+1] / length, z = off[k+2] / length
    const q = A.q, along = x*q[i] + y*q[i+1] + z*q[i+2]
    const roll = Math.atan2(along * (q[i+3] < 0 ? -1 : 1), abs(q[i+3]))
    // Let the sleeve follow the palm by about 35 degrees at deck contact.
    const follow = (clip === 'launch' ? 1 : -1) * .31 * ease((time - 2.76) / .30)
    const half = weight * (follow - roll)
    const s = sin(half)
    extra[0] = x*s
    extra[1] = y*s
    extra[2] = z*s
    extra[3] = cos(half)
    mul(D, i, D, i, extra, 0)
  }
  // Sole support in character metres. Cache the bind positions and weights
  // once from C01, so choosing a different render LOD never moves the hips.
  const soles = [[], []], ankle = [foot(),foot()]
  function bindSoles({attributes:a}) {
    // UV and hard-normal seams duplicate identical skinned points.
    // Discard duplicates only when every joint and weight agrees.
    const seen = new Set()
    for (const list of soles) list.length=0
    for (let v=0; v<a.position.count; v++) {
      const x=a.position.getX(v), y=a.position.getY(v), z=a.position.getZ(v)
      if (y>.169 || a.gear.getX(v)>.5) continue
      const list=soles[x>0 ? 0 : 1]
      const start = list.length
      list.push(x,y,z)
      for(let i=0;i<4;i++) list.push(12*a.joint.getComponent(v,i)+4,a.share.getComponent(v,i))
      const key = list.slice(start).join(',')
      if (seen.has(key)) list.length = start
      else seen.add(key)
    }
  }
  function low(list,offset) {
    let h=Infinity
    for(let i=0;i<list.length;i+=11) {
      let y=0
      for(let j=i+3;j<i+11&&list[j+1]>0;j+=2) {
        const k=offset+list[j]
        y+=list[j+1]*(out[k]*list[i]+out[k+1]*list[i+1]+out[k+2]*list[i+2]+out[k+3])
      }
      h=min(h,y)
    }
    return h
  }
  function ground(n,p,shift,kneeMix,blend) {
    if(!soles[0].length || p.airborne) return
    const offset=n*N*12
    const heights=[low(soles[0],offset),low(soles[1],offset)]
    const running=p.over==='jog'?p.overMix:p.clip==='jog'?1:0
    const walk=p.over==='walk'?p.overMix:p.clip==='walk'?1:0
    const weight=(name)=>(p.clip===name?1-blend:0)+(p.clipB===name?blend:0)
    const rest=(1-(p.overMix||0))*(weight('wait')+weight('wait2')+weight('arms')+weight('idle')+weight('hips'))
    const kt=p.clip==="kneel"?p.time:p.timeB||0
    const kneel=kneeMix*ease((kt-.49)/.34)*ease((4.48-kt)/.44)
    const lowest=min(...heights)
    const planned = !p.steps && !p.over && !kneeMix ? ease(blend / .32) * ease((1 - blend) / .32) : 0
    let drop=0,adjust=false
    for(let i=0;i<2;i++){
      const g=LEG[i], h=3*g.thigh, t=ankle[i], floor=heights[i]
      read(g,t)
      // In a walk the lower boot carries the load. Preserve swing clearance
      // and the unsupported flight interval of a jog.
      const support=(1-ease((floor-lowest)/.011))*max(kneeMix,walk,1-ease((floor-.026)/.04))*(1-running)
      const planted=max(support,abs(shift)-1,rest*(1-ease((floor-.02)/.022)),kneel)
      // A planned change of stance already contains a smooth foot lift.
      // Keep it independent of thresholds for free-standing boot support.
      let correction = floor < 0 ? -floor : -min(.13, floor) * planted
      if (shift && !blend) correction += grip * (stance[i].lift - floor - correction)
      if (planned) correction += planned * (want[i].lift - floor - correction)
      if(abs(correction)>.00012) adjust=true
      t.y+=correction
      const reach=(g.l1+g.l2)*(.9998 - .006 * planned), dx=t.x-H[h], dz=t.z-H[h+2]
      drop=max(drop,H[h+1]-t.y-sqrt(max(0,reach*reach-dx*dx-dz*dz)))
    }
    if (shift && !blend) drop *= grip
    if(!adjust && !shift)return
    if(drop>0) for(let k=4;k<H.length;k+=3) H[k]-=drop
    for(let i=0;i<2;i++){
      const g=LEG[i]
      solveLimb(g,ankle[i],shift>0&&i===1?shift-1:shift<0&&i===0?shift+1:0)
      reach(H,g.ball*3,H,g.foot*3,D,g.foot*4,off,g.ball*3)
    }
    write(n)
    // A rolled boot shares skin weights with the shin. Remove any
    // remaining vertical error after the calf turns or the feet trade support.
    if (!running && (kneeMix || planned || shift)) {
      const left = low(soles[0], offset), right = low(soles[1], offset)
      const residual = min(left, right) * (kneeMix || planned || blend ? 1 : grip)
      if (abs(residual) > .0001) {
        for (let k = 4; k < H.length; k += 3) H[k] -= residual
        write(n)
      }
    }
  }
  function solve(n, p) {
    const blend = p.clipB && p.mix > 0 ? min(1, p.mix) : 0
    sample(p.clip, p.time, A)
    let plant = null, shift = 0
    if (blend) {
      if (!p.steps) {
        feet(p.clip, p.time, fa)
        feet(p.clipB, p.timeB, fb)
        // Set launch footprints before blending. Switching to a clip at
        // the end of a dissolve must give the same feet as its last sample.
        const from = lunge(p.clip, p.time, fa)
        const to = lunge(p.clipB, p.timeB, fb)
        const knee = (from ? from - Math.sign(from) : 0) * (1 - blend)
          + (to ? to - Math.sign(to) : 0) * blend
        shift = knee + Math.sign(knee)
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
          o.lift = min(.045, d * .35) * 4 * u * (1 - u)
          o.y = a.y + (b.y - a.y) * u + o.lift
          o.yaw = (from ? a.yaw * (1 - u) : 0) + (to ? b.yaw * u : 0)
          slerp(o.q, a.q, b.q, u)
        }
      }
      sample(p.clipB, p.timeB, B)
      mix(A, B, blend)
      // Open the elbows before unfolding across a rising thigh.
      const unfold = p.clip === 'arms' || p.clipB === 'arms'
      const crouch = p.clip === 'brace' || p.clipB === 'brace'
      if (!p.steps && (unfold || crouch || shift)) {
        const arc = max(unfold ? .25 : 0, crouch ? .69 : 0, .45 * ease((abs(shift) - 1) / .4))
        const lift = arc * 4 * blend * (1 - blend)
        extra[0] = extra[1] = 0
        extra[2] = sin(lift / 2)
        extra[3] = cos(lift / 2)
        mul(A.q, id.upperarm_l * 4, extra, 0, A.q, id.upperarm_l * 4)
        extra[2] *= -1
        mul(A.q, id.upperarm_r * 4, extra, 0, A.q, id.upperarm_r * 4)
      }
    }
    A.p[0] += (1 - blend) * overBoot(p.clip, p.time) + (blend ? blend * overBoot(p.clipB, p.timeB) : 0)
    // A walk on top of the standing motions
    if (p.over && p.overMix > 0) mix(A, sample(p.over, p.overTime, B), p.overMix)
    plant = p.steps || plant
    if (!plant && !p.over) {
      shift = lunge(p.clip, p.time)
      if (shift) plant = stance
    }
    if (plant) {
      // The hips come down when a foot would be out of reach.
      place(A, 0)
      place(A, CORE[0])
      let drop = 0
      const e = .006 + .03 * (p.over ? p.overMix : sin(PI * blend))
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
      A.p[1] -= drop * (plant === stance ? grip : 1)
    }
    if(p.wands) for(const arm of arms) {
      const a=(arm.foot+1)*4
      A.q.set(gripPose.q.subarray(a,(arm.end+1)*4),a)
    }
    const yaw = p.yaw || 0,
      pitch = p.pitch || 0,
      chest = .14 * (1 - (p.headOnly || 0)),
      contact = ((1 - blend) * reachDeck(p.clip, p.time) + (blend ? blend * reachDeck(p.clipB, p.timeB) : 0)) * (1 - (p.over ? p.overMix || 0 : 0)),
      bend = contact + (p.lean || 0),
      aim = ((1 - blend) * point(p.clip, p.time) + (blend ? blend * point(p.clipB, p.timeB) : 0)) * (1 - (p.over ? p.overMix || 0 : 0)),
      index = aim > 0 ? id.index_01_r : id.index_01_l
    for (let b = 0; b < N; b++) {
      place(A, b)
      if(p.wands) {
        if(b===id.thumb_02_l || b===id.thumb_03_l) curlThumb(b,id.hand_l,1,b===id.thumb_03_l)
        if(b===id.thumb_02_r || b===id.thumb_03_r) curlThumb(b,id.hand_r,-1,b===id.thumb_03_r)
      }
      // Looking around starts in the chest and ends in the head.
      if (b === id.spine_02 && bend) twist(b, 0, bend)
      // A turn of the chest that carries the head and the arms along. The hips and the boots stay.
      if (p.turn && (b === id.spine_01 || b === id.spine_02 || b === SPINE)) twist(b, p.turn / 3, 0)
      if (p.shrug && (b === id.clavicle_l || b === id.clavicle_r)) {
        const half = (b === id.clavicle_l ? p.shrug : -p.shrug) / 2
        extra[0] = extra[1] = 0
        extra[2] = sin(half)
        extra[3] = cos(half)
        mul(D, b * 4, extra, 0, D, b * 4)
      }
      if (b === SPINE && yaw) twist(b, yaw * chest, 0)
      else if (b === NECK && (yaw || pitch)) twist(b, yaw * (.46 - chest), pitch * 0.35)
      else if (b === HEAD && (yaw || pitch)) twist(b, yaw * 0.54, pitch * 0.65)
      if (aim && (b === index || b === index + 1 || b === index + 2)) {
        const half = aim * (b === index ? .144 : b === index + 1 ? .16 : .09)
        extra[0] = extra[1] = 0
        extra[2] = sin(half)
        extra[3] = cos(half)
        mul(D, b * 4, extra, 0, D, b * 4)
      }
      // Rest the thumb along the curled fingers instead of hanging below
      // the fist. The turn is signed in world Z for opposite hands.
      if (aim && b === (aim > 0 ? id.thumb_01_r : id.thumb_01_l)) {
        const half = aim * .413
        extra[0] = extra[1] = 0
        extra[2] = sin(half)
        extra[3] = cos(half)
        mul(D, b * 4, extra, 0, D, b * 4)
      }
      if (plant)
        for (let i = 0; i < 2; i++)
          if (b === LEG[i].foot) {
            // Grounding runs a second leg solve. Apply the knee constraint
            // exactly once so a tiny sole correction cannot double the turn.
            const k = soles[0].length && !p.airborne ? 0 : shift
            solveLimb(LEG[i], plant[i], k > 0 && i === 1 ? k - 1 : k < 0 && i === 0 ? k + 1 : 0)
          }
    }
    const kneeMix = ((p.clip === 'kneel' ? 1-blend : 0) + (p.clipB === 'kneel' ? blend : 0))*(1-(p.overMix||0))
    if(kneeMix>0){
      const t = p.clip === 'kneel' ? p.time : p.timeB
      const clear = ease((t-.43)/.67)*ease((4.85-t)/.78)*kneeMix
      if(clear>0) inspect({x:1,y:0,z:0,weight:0,clearance:clear})
    }
    if (p.touch) hold(p.touch)
    if (p.free) restOnThigh(p.free)
    const base = 1 - (p.overMix || 0)
    settleSleeve(p.clip, p.time, base * (1 - blend))
    if (blend) settleSleeve(p.clipB, p.timeB, base * blend)
    write(n)
    ground(n,p,shift,kneeMix,blend)
    // Hands on things that do not move with him come last, after the boots have found the deck.
    if (p.hands) {
      for (const h of p.hands) {
        if (h.from?.go > 0) (h.from.bar ? clasp : hold)(h.from)
        if (h.bar) clasp(h)
        else hold(h.on ? worn(h) : h)
      }
      write(n)
    }
  }
  // A place on the body itself, given in the rest pose: the ear cup or a pouch.
  function worn(h) {
    const b = id[h.on], at = [0, 0, 0], normal = [0, 0, 0], fingers = [0, 0, 0]
    reach(at, 0, H, b * 3, D, b * 4, h.at.map((x, k) => x - rest[b * 3 + k]), 0)
    reach(normal, 0, still, 0, D, b * 4, h.normal, 0)
    reach(fingers, 0, still, 0, D, b * 4, h.fingers, 0)
    return { ...h, at, normal, fingers }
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
  // The captured walker had a softer shoe. As the heel of C01's stiff boot comes up, its toe
  // would slide back by up to 5 cm. Walk the finished legs through one stride, add up the slide
  // of the points that touch the deck, and move the ankle by as much, so the sole stays on its
  // patch until the toe leaves. The swing gives it back in the air. Needs the mesh.
  function plantToes(name, { stride, T, legs }) {
    if (name !== 'walk' || !soles[0].length) return
    const M = 128, feet = [foot(), foot()], person = { clip: name, steps: feet }
    for (let pass = 0; pass < 2; pass++) {
      const seen = legs.map(() => []), at = (l, j) => { const c = j / M + 1 - l.lift; return c - floor(c) }
      for (let j = 0; j < M; j++) {
        legs.forEach((l, i) => {
          const c = at(l, j), half = read3(l.table, c, 2) / 2, o = feet[i]
          o.x = l.side
          o.y = l.height + read3(l.table, c, 1)
          o.z = l.z + (read3(l.table, c, 0) - 1 + (1 + l.swing) / 2 - c) * stride
          o.q.set([sin(half), 0, 0, cos(half)])
        })
        person.time = (j / M) * T
        solve(0, person)
        legs.forEach((l, i) => {
          // The ankle leaves first. The toe still stands on the deck in the first part of the swing.
          const u = at(l, j), c = u < l.swing / 2 ? u + 1 : u
          if (c < l.swing) return
          const list = soles[i], row = []
          for (let k = 0; k < list.length; k += 11) {
            let y = 0, z = c * stride
            for (let q = k + 3; q < k + 11 && list[q + 1] > 0; q += 2) {
              const o = list[q], w = list[q + 1]
              y += w * (out[o] * list[k] + out[o + 1] * list[k + 1] + out[o + 2] * list[k + 2] + out[o + 3])
              z += w * (out[o + 4] * list[k] + out[o + 5] * list[k + 1] + out[o + 6] * list[k + 2] + out[o + 7])
            }
            row.push([y, z])
          }
          seen[i].push({ c, row, low: min(...row.map((q) => q[0])) })
        })
      }
      legs.forEach((l, i) => {
        const list = seen[i].sort((a, b) => a.c - b.c), slide = [0], sum = []
        for (let j = 1; j < list.length; j++) {
          const a = list[j - 1], b = list[j], v = []
          if (b.low < .004) b.row.forEach((q, k) => { if (q[0] < b.low + .003 && a.row[k][0] < a.low + .006) v.push(q[1] - a.row[k][1]) })
          slide.push(v.length ? v.sort((x, y) => x - y)[v.length >> 1] : 0)
        }
        // Nothing moves in the middle of the stance, where the whole sole is down.
        const flat = list.findIndex((q) => q.c >= (1 + l.swing) / 2)
        sum[flat] = 0
        for (let j = flat + 1; j < list.length; j++) sum[j] = sum[j - 1] - slide[j]
        for (let j = flat - 1; j >= 0; j--) sum[j] = sum[j + 1] + slide[j + 1]
        const first = sum[0], last = sum[sum.length - 1], K = l.table.length - 1
        l.table.forEach((row, n) => {
          const c = n / K, half = l.swing / 2, x = min(max(0, ((c < half ? c + 1 : c) - list[0].c) * M), list.length - 1.001), j = floor(x)
          row[0] += (c >= half && c < l.swing ? last + (first - last) * ease(c / half - 1) : sum[j] + (sum[j + 1] - sum[j]) * (x - j)) / stride
        })
      })
    }
  }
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
    plantToes(name, { stride, T, legs })
    return (curves[name] = { stride, T, speed: c.speed, legs })
  }
  const round = Math.round
  /** Value of a step table at c, 0 when the foot lifts, 1 when it lifts again. */
  const read3 = (table, c, k) => {
    const x = min(0.9999, max(0, c)) * (table.length - 1),
      i = floor(x)
    return table[i][k] + (table[i + 1][k] - table[i][k]) * (x - i)
  }
  /** For the tests: the point under the middle of a palm of person n, 'l' or 'r', after solve.
   *  bar: the middle of the closed hand instead. */
  function palmAt(n, side, bar) {
    const b = id['hand_' + side], o = (n * N + b) * 12, p = (bar ? bars : palms)[side === 'r' ? 1 : 0].middle.map((x, k) => x + rest[b * 3 + k])
    return [0, 4, 8].map((k) => out[o + k] * p[0] + out[o + k + 1] * p[1] + out[o + k + 2] * p[2] + out[o + k + 3])
  }
  return { rows: max_, bindSoles, solve, palmAt, feet, curve, read: read3, slerp, out, bones: N, foot, id, joint: (b) => [H[b * 3], H[b * 3 + 1], H[b * 3 + 2]], ease, PI }
}
