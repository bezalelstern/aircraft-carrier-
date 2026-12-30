// Additive actions sampled from absolute time. No history to warm up on a seek.
const ease = t => t < 0 ? 0 : t > 1 ? 1 : t*t*(3-2*t)
const pulse = (t, rise, hold, fall) => ease(t / rise) * (1 - ease((t - rise - hold) / fall))

export function react(body, clock, release, calm, brace, watching) {
  const phase = body.phase
  // Look briefly to either side, hold the gaze, then return to the task.
  // A tracking target and a precise hand signal take precedence.
  const cycle = 5.6 + phase * .12
  const n = Math.floor((clock + phase) / cycle)
  const glance = pulse(clock + phase - n * cycle, .29, .68, .47)
    * Math.sin(n * 13.17 + phase * 5.3) * calm * (1 - watching)
  body.yaw += .39 * glance
  body.pitch += .065 * Math.abs(glance)
  body.lean = .008 * calm * Math.sin(clock * (1.37 + .025 * phase) + phase)
  // Getting up after the blast: the chest comes a little past upright and settles, each at their own pace.
  if (body.risen != null) {
    const u = body.risen * (.82 + .36 * ((phase * 3.7) % 1))
    body.lean -= .045 * pulse(u - .45, .5, .08, .9)
  }
  if (release == null || !brace) return
  // Anticipate the launch, dip with the passing jet, recover at different rates.
  const t = release - phase * .012
  const ready = pulse(t + 1.28, .77, .6, 1.3)
  const blast = pulse(t, .19, .14, .64 + .023 * phase)
  const weight = brace * (.72 + .014 * phase)
  body.lean += weight * (.067 * ready + .12 * blast)
  body.pitch += weight * (.08 * ready + .16 * blast)
  body.yaw *= 1 - .5 * weight * blast
}
