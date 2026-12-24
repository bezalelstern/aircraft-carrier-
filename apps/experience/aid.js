// Drives the lamps of the optical landing aid (IFLOLS) at the port deck edge. The ship
// lights draw them (Ocean/shiplights.js, groups lens_datum, lens_ball and lens_waveoff).
// This module moves the ball lamp with the ball, turns it red for a low approach, keeps
// the aid lit by day while it is in use and flashes the red wave-off lamps.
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
    state: () => ({ wave: wave || byHand, red: wave ? !!flash : byHand, low: s.low, lit: !!s.aid }),
  }
}
