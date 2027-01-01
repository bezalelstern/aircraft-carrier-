// How fast the two engines of a jet turn while they start and stop, 0 to 1 of idle speed.
// Seconds inside the 90 s and 60 s that the deck rules give. All times are estimates.
// The small turbine is the auxiliary power unit of the F/A-18F, which turns the engines
// until they run by themselves.
const smooth = (x, a, b) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
export const START = { seconds: 90, first: 11, second: 45, crank: 9, rise: 24 }
export const STOP = { seconds: 60, first: 20, second: 31, fall: 6 }

// One engine, u seconds after its starter engages: dragged to a fifth, lit, then up to idle.
const turn = (u) => (u <= 0 ? 0 : u < START.crank ? 0.22 * smooth(u, 0, START.crank) : 0.22 + 0.78 * smooth(u, START.crank, START.crank + START.rise))
// The fuel catches: a short swell of the rumble.
const flare = (u) => (u < START.crank ? 0 : Math.min(1, (u - START.crank) / 0.35) * Math.exp(-(u - START.crank) / 1.7))

export function starting(s) {
  const a = s - START.first,
    b = s - START.second
  return { engines: [turn(a), turn(b)], apu: smooth(s, 0.5, 9) * (1 - smooth(s, 79, 87)), flare: Math.max(flare(a), flare(b)) }
}
// left: seconds until the part ends. Both are still then.
export function stopping(s, left = STOP.seconds - s) {
  const run = (from) => (s < from ? 1 : Math.exp(-(s - from) / STOP.fall)) * smooth(left, 0, 4)
  return { engines: [run(STOP.second), run(STOP.first)], apu: 0, flare: 0 }
}
// The deck story is shorter than the real thing. x: 0 off, 1 both at idle.
export const both = (x) => [smooth(x, 0, 0.62), smooth(x, 0.38, 1)]

// How much the whine of an engine stands out: while it changes its speed, not at idle.
export const stands = (n) => Math.min(1, n * 4) * (1 - smooth(n, 0.8, 1))

// What the mixer needs: the faster engine carries the voice. moving: the one that changes.
// force: an engine that runs down has no starter and no fire, so it may not get louder.
export function turning({ engines: [a, b], apu, flare }, force = 1) {
  const spool = Math.max(a, b)
  return { spool, share: spool ? Math.sqrt((a * a + b * b) / 2) / spool : 1, moving: stands(a) > stands(b) ? a : b, whine: force * Math.max(stands(a), stands(b)), apu, flare }
}
