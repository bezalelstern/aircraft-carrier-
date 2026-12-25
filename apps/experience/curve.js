// Ways as numbers, for people and for tractors.
const { sin, cos, hypot, atan2, min, max } = Math
const wrap = (a) => atan2(sin(a), cos(a))

// A way through these points with round corners of about this radius: { length, at(u) -> {x, z, heading} }.
export function curve(points, radius = 1.3) {
  const line = [points[0]],
    p = points.filter((q, i) => !i || hypot(q[0] - points[i - 1][0], q[1] - points[i - 1][1]) > 0.01)
  for (let i = 1; i < p.length - 1; i++) {
    const [a, b, c] = [p[i - 1], p[i], p[i + 1]],
      la = hypot(b[0] - a[0], b[1] - a[1]),
      lc = hypot(c[0] - b[0], c[1] - b[1]),
      r = min(radius, la * 0.49, lc * 0.49),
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
