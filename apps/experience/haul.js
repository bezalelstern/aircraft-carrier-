// A tractor that tows an aircraft along a planned path. The path belongs to the main
// wheels. Everything in front of them follows from it: the nose wheels, the bar that
// is fixed to them, the hook at its end and the tractor. The same table read
// backwards is a push back, so an aircraft returns exactly to where it came from.
export const LENGTH = 6, // Nose axle to tractor hook. The Navy bar comes in four lengths
  TOW_SPEED = 2,
  TOW_REVERSE = 1.2
const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// base: nose axle ahead of the main wheels. bar: its length. hook: x of the tractor
// hook, negative. rear and axles: rear axle behind the tractor origin, wheelbase.
export function haul(path, { base, bar, hook, rear, axles }) {
  const n = path.n,
    d = path.length / (n - 1),
    make = () => new Float64Array(n),
    out = { ...path, bar: make(), tx: make(), tz: make(), th: make(), steer: make(), roll: make(), nose: make(), hitch: 0, lock: 0, fold: 0 },
    hx = make(),
    hz = make(),
    arm = -hook - rear // hook behind the rear axle
  for (let i = 0; i < n; i++) {
    const h = path.heading[i]
    out.bar[i] = h + Math.atan(base * path.k[i])
    out.fold = Math.max(out.fold, Math.abs(out.bar[i] - h))
    hx[i] = path.x[i] + Math.cos(h) * base + Math.cos(out.bar[i]) * bar
    hz[i] = path.z[i] - Math.sin(h) * base - Math.sin(out.bar[i]) * bar
    if (i) out.nose[i] = out.nose[i - 1] + d * Math.hypot(1, base * path.k[i])
  }
  // The hook sits behind the rear axle. Followed forwards the tractor heading is
  // unstable, followed backwards it settles, as a driver settles it by looking ahead.
  let h = out.bar[n - 1]
  out.th[n - 1] = h
  for (let i = n - 1; i > 0; i--) {
    const vx = hx[i] - hx[i - 1],
      vz = hz[i] - hz[i - 1],
      ds = Math.hypot(vx, vz),
      way = Math.atan2(-vz, vx)
    for (let j = 0; j < 4; j++) h += ((ds / 4) * Math.sin(way - h)) / arm
    out.th[i - 1] = h
  }
  for (let i = 0; i < n; i++) {
    out.tx[i] = hx[i] - Math.cos(out.th[i]) * hook
    out.tz[i] = hz[i] + Math.sin(out.th[i]) * hook
    out.hitch = Math.max(out.hitch, Math.abs(wrap(out.th[i] - out.bar[i])))
  }
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 1),
      b = Math.min(n - 1, i + 1),
      // Travel of the rear axle.
      X = (j) => out.tx[j] - Math.cos(out.th[j]) * rear,
      Z = (j) => out.tz[j] + Math.sin(out.th[j]) * rear,
      ds = Math.hypot(X(b) - X(a), Z(b) - Z(a))
    out.steer[i] = Math.atan((axles * wrap(out.th[b] - out.th[a])) / Math.max(ds, 1e-6))
    out.lock = Math.max(out.lock, Math.abs(out.steer[i]))
    if (i) out.roll[i] = out.roll[i - 1] + Math.hypot(X(i) - X(i - 1), Z(i) - Z(i - 1))
  }
  return out
}

// A bar that trails behind a tractor on its own small wheels. Forwards it follows
// like a trailer. In reverse the crew keeps it in line, which is drawn as a hitch
// angle that closes over a few metres.
export function trailer(length, hook) {
  let angle = 0,
    x = null,
    z = null
  const end = (t) => [t.x + Math.cos(t.heading) * hook, t.z - Math.sin(t.heading) * hook]
  return {
    // The free end lies straight behind the tractor.
    set(t, bar = t.heading) {
      angle = bar
      ;[x, z] = end(t)
    },
    follow(t) {
      const [hx, hz] = end(t),
        dx = hx - x,
        dz = hz - z,
        go = Math.hypot(dx, dz)
      if (go > 1e-9) {
        const n = Math.ceil(go / 0.05),
          way = Math.atan2(-dz, dx)
        for (let i = 0; i < n; i++) {
          const off = wrap(way - angle)
          if (Math.cos(off) > 0) angle += ((go / n) * Math.sin(off)) / length
          else angle += wrap(t.heading - angle) * Math.min(1, go / n / 1.6)
        }
        x = hx
        z = hz
      }
      return this.state()
    },
    state: () => ({ bar: angle, x: x - Math.cos(angle) * length, z: z + Math.sin(angle) * length }),
  }
}
