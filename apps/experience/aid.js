// Drives the lamps of the optical landing aid (IFLOLS) at the port deck edge. The ship
// lights draw them (Ocean/shiplights.js and landing-aid.js, groups lens_*).
// Each eye sees its own ball there. This module says what the pilot sees, keeps the aid lit
// by day while it is in use, asks for power with the green lamps above the lens while the ball
// is low, and flashes the red wave-off lamps.
export function createAid({ lights, ball }) {
  const s = lights.state
  let wave = false,
    flash = null,
    byHand = false,
    inUse = false
  function apply() {
    s.waveoff = wave || byHand
    s.flash = wave ? flash : null
    s.aid = inUse || byHand ? 1 : 0
    s.ball = ball.value
    s.low = ball.value / ball.max < -0.66
    s.cut = inUse && !wave && s.low
  }
  return {
    // use: a recovery is on. on: the wave-off is given. lit: the red lamps are lit now.
    signal(use, on, lit) {
      inUse = use
      wave = on
      flash = lit
      apply()
    },
    // The wave-off lamps without an aircraft.
    hand(on) {
      byHand = on
      apply()
    },
    byHand: () => byHand,
    update: apply,
    state: () => ({ wave: wave || byHand, red: wave ? !!flash : byHand, low: s.low, cut: s.cut, lit: !!s.aid }),
  }
}
