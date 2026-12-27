const PA_GAIN = .083 * 10 ** (3 / 20) // +3 dB for both banks
// One island speaker. The two banks already contain horn EQ and reflections.
import { calls, deckCues } from './sound/pa-events.js'

export function deckPA(ctx, output, bank, random = Math.random, events) {
  const gain = ctx.createGain(), filter = ctx.createBiquadFilter(), pan = ctx.createStereoPanner()
  filter.type = 'lowpass'
  filter.Q.value = .45
  gain.gain.value = 0
  filter.connect(pan).connect(gain).connect(output)
  const tracker = deckCues(), used = new Map()
  let remaining = 9, lastTime, playing, order = [], previous = -1, free = 0
  function nextGeneral() {
    if (!order.length) {
      order = [0, 1, 2, 3, 4]
      for (let i = 4; i; i--) {
        const j = Math.floor(random() * (i + 1))
        ;[order[i], order[j]] = [order[j], order[i]]
      }
      if (order[4] === previous) [order[0], order[4]] = [order[4], order[0]]
    }
    return previous = order.pop()
  }
  function stop() {
    if (!playing) return
    gain.gain.setTargetAtTime(0, ctx.currentTime, .01)
    free = ctx.currentTime + .06
    playing.stop(free)
    playing = null
  }
  function quiet() {
    lastTime = undefined
    tracker.reset()
    stop()
  }
  function play(key) {
    const src = ctx.createBufferSource(), general = typeof key === 'number'
    const at = Math.max(ctx.currentTime, free)
    src.buffer = general ? bank : events
    src.connect(filter)
    src.onended = () => {
      src.disconnect()
      if (playing === src) playing = null
    }
    src.start(at, ...(general ? [key * 5, 5] : calls[key]))
    playing = src
    used.set(key, at)
    remaining = 53 + 36 * random()
  }
  function update(distance, side, muted, { live = null, dt = 0, rate = 1, jump = false } = {}) {
    if (muted || distance >= 260 || rate > 4) return quiet()
    const t = ctx.currentTime
    const { cues, busy, cut } = tracker.read(live, dt, rate, jump)
    if (cut) {
      stop()
      lastTime = undefined
      remaining = Math.max(remaining, 9)
      return
    }
    if (lastTime != null) remaining -= Math.min(.5, Math.max(0, t - lastTime))
    lastTime = t
    const key = events && Object.keys(calls).find(k => cues.has(k) && t - (used.get(k) ?? -Infinity) >= 60)
    if (key) {
      // Fade out a general call, or an operation for a lift warning. No backlog.
      if (playing && (playing.buffer === bank || key === 'lift')) stop()
      if (!playing) play(key)
    } else if (!busy && !cues.size && remaining <= 0 && !playing) play(nextGeneral())
    const fade = Math.min(1, (260 - distance) / 90)
    gain.gain.setTargetAtTime(PA_GAIN * fade / (1 + distance / 95), Math.max(t, free), .16)
    filter.frequency.setTargetAtTime(1050 + 1900 * Math.exp(-distance / 115), t, .16)
    pan.pan.setTargetAtTime(.55 * Math.max(-1, Math.min(1, side)), t, .12)
  }
  return { update, quiet }
}
