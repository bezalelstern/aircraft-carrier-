// Five dry voice takes processed together with a horn EQ and short deck reflections.
// Play against real audio time so changing replay speed never changes speech pitch.
export function deckPA(ctx, output, bank, random = Math.random) {
  const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), pan = ctx.createStereoPanner()
  filter.type = 'lowpass'
  filter.Q.value = .45
  gain.gain.value = 0
  filter.connect(pan).connect(gain).connect(output)
  let remaining = 9, lastTime, playing, order = [], previous = -1
  function nextCall() {
    if (!order.length) {
      order = [0, 1, 2, 3, 4]
      for (let i = 4; i; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[order[i], order[j]] = [order[j], order[i]]
      }
      if (order[4] === previous) [order[0], order[4]] = [order[4], order[0]]
    }
    previous = order.pop()
    const src = ctx.createBufferSource()
    src.buffer = bank
    src.connect(filter)
    src.onended = () => {
      src.disconnect()
      if (playing === src) playing = null
    }
    src.start(ctx.currentTime, previous * 5, 5)
    playing = src
    remaining = 53 + 36 * random()
  }
  function quiet() {
    lastTime = undefined
    if (playing) {
      gain.gain.setTargetAtTime(0, ctx.currentTime, .012)
      playing.stop(ctx.currentTime + .07)
      playing = null
    }
  }
  function update(distance, side, muted) {
    if (muted || distance >= 260) return quiet()
    const t = ctx.currentTime
    if (lastTime != null) remaining -= Math.min(.5, Math.max(0, t - lastTime))
    lastTime = t
    if (remaining <= 0 && !playing) nextCall()
    const fade = Math.min(1, (260 - distance) / 90)
    gain.gain.setTargetAtTime(.083 * fade / (1 + distance / 95), t, .16)
    filter.frequency.setTargetAtTime(1050 + 1900 * Math.exp(-distance / 115), t, .16)
    pan.pan.setTargetAtTime(.55 * Math.max(-1, Math.min(1, side)), t, .12)
  }
  return { update, quiet }
}
