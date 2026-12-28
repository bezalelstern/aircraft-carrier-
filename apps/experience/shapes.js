// Outlines of everything that stands on the flight deck, as rectangles in ship
// coordinates: x forward, z starboard, heading 0 is the bow. Pure numbers, no renderer.
// [from, to, half width], metres along the aircraft from its origin.
// The F/A-18F with everything that it can carry, see Ocean/stores.js. Half its span is 6.53 m bare.
const FUSELAGE = [
  [-7, -5, 3.7],
  [-5, -3, 2],
  [2, 3, 4.5], // the noses of the AIM-9X
  [3, 4, 3.9], // the noses of the AIM-120 and the fuel tanks
  [4, 6, 1.8],
]
const NOSE = [
  [6, 7, 0.95],
  [7, 11.4, 0.6],
]
const MH60 = {
  spread: {
    low: [
      [-13, -9, 2.3],
      [-9, -6, 0.6],
      [-6, 4, 2.1],
    ],
    high: [
      [-13, -9, 2.3],
      [-9, 6, 6.8],
    ],
  },
  folded: {
    low: [
      [-10, -6, 3.35],
      [-6, 4, 2.1],
    ],
  },
}
export const SHAPES = {
  // low is what a tractor can hit. The nose of an F/A-18F is above it.
  F18F_folded: {
    low: [...FUSELAGE, [-3, 2, 4.85]],
    high: [...FUSELAGE, [-3, 2, 4.85], ...NOSE],
  },
  F18F_spread: {
    low: [...FUSELAGE, [-3, 2, 6.75]],
    high: [...FUSELAGE, [-3, 2, 6.75], ...NOSE],
  },
  E2D_folded: {
    low: [
      [-10, 3, 4.65],
      [3, 4, 5.25],
      [4, 5, 3.7],
      [5, 9, 1.1],
    ],
  },
  E2D_spread: {
    low: [
      [-10, 3, 4.65],
      [-2.5, 1.6, 12.4],
      [3, 4, 5.25],
      [4, 5, 3.7],
      [5, 9, 1.1],
    ],
  },
  MH60R_spread: MH60.spread,
  MH60R_folded: MH60.folded,
  MH60S_spread: MH60.spread,
  MH60S_folded: MH60.folded,
}
for (const s of Object.values(SHAPES)) s.high ??= s.low

// From the front face to the hook of a tractor is its own length, see tractors.js.
export const TUG = { front: 1.95, half: 0.95 }
// A rectangle: centre, unit vector along it, half length, half width.
export function box(x, z, heading, from, to, half, grow = 0) {
  const c = Math.cos(heading),
    s = -Math.sin(heading),
    m = (from + to) / 2
  return {
    x: x + c * m,
    z: z + s * m,
    c,
    s,
    a: (to - from) / 2 + grow,
    b: half + grow,
  }
}
export const outline = (kind, part, x, z, heading, grow) =>
  SHAPES[kind][part].map(([a, b, h]) => box(x, z, heading, a, b, h, grow))
// Separating axis test for two rectangles.
export function overlap(p, q) {
  const dx = q.x - p.x,
    dz = q.z - p.z,
    c = Math.abs(p.c * q.c + p.s * q.s),
    s = Math.abs(p.c * q.s - p.s * q.c)
  return (
    Math.abs(dx * p.c + dz * p.s) < p.a + q.a * c + q.b * s &&
    Math.abs(dz * p.c - dx * p.s) < p.b + q.a * s + q.b * c &&
    Math.abs(dx * q.c + dz * q.s) < q.a + p.a * c + p.b * s &&
    Math.abs(dz * q.c - dx * q.s) < q.b + p.a * s + p.b * c
  )
}
