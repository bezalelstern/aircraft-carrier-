// Any number of sounds with a place. Each voice gets quieter, duller and later with
// distance, moves between left and right, and is dulled by the island when that stands in
// between. Works in live and offline audio contexts.
export const clamp = (x, a, b) => Math.min(b, Math.max(a, x))
const SPEED = 343
// The deck between launches stays far below a jet at full power.
const BED = 0.24
const NEAR = 24 // voices that may sound at once

export function createWorld(ctx, out, bank) {
  const G = (v = 0) => {
      const g = ctx.createGain()
      g.gain.value = v
      return g
    },
    F = (type, f, q = 0.5) => {
      const b = ctx.createBiquadFilter()
      b.type = type
      b.frequency.value = f
      b.Q.value = q
      return b
    },
    to = (p, v, at, k = 0.06) => p.setTargetAtTime(v, at, k)
  // voices -> duck -> cabin filter -> level -> limiter -> out
  const bus = G(1),
    duck = G(1),
    wall = F('lowpass', 19000),
    level = G(0),
    limit = ctx.createDynamicsCompressor(),
    space = ctx.createConvolver(),
    back = G(0.9),
    hits = G(1)
  Object.assign(limit.threshold, { value: -14 })
  limit.ratio.value = 8
  limit.knee.value = 8
  limit.attack.value = 0.004
  limit.release.value = 0.2
  space.normalize = false
  space.buffer = bank.space
  bus.connect(duck).connect(wall).connect(level).connect(limit).connect(out)
  // Hits are not pushed down by the jets: they are what a jet's noise is pierced by.
  const strike = G(0)
  hits.connect(strike).connect(limit)
  space.connect(back).connect(strike)
  // What a pilot feels through the seat goes past the limiter, which would flatten it.
  const seat = G(0)
  seat.connect(out)
  const voices = [], active = new Set()
  function voice(layers, { send = 0, reach = 10, fall = 0.8, through = false } = {}) {
    const inlet = G(1),
      air = F('lowpass', 12000, 0.3),
      late = ctx.createDelay(1.6),
      gain = G(0),
      pan = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1)
    air.connect(late).connect(gain).connect(pan).connect(through ? hits : bus)
    if (send) pan.connect(G(send)).connect(space)
    const v = { gain, on: false, want: 0, quiet: 0, layers: {}, reach, fall }
    inlet.connect(air)
    for (const [name, buffer, ...fx] of layers) {
      const src = ctx.createBufferSource(),
        g = G(0)
      src.buffer = bank[buffer]
      src.loop = true
      src.start(0, ((voices.length * 1.37 + 0.4) * 1.9) % (src.buffer.duration * 0.9))
      let p = src
      for (const [type, f, q] of fx) p = p.connect(F(type, f, q))
      p.connect(g).connect(inlet)
      v.layers[name] = { src, g }
    }
    // Where it is for this listener. level 0..1, w from spot(), set {layer: [gain, rate]}
    v.set = (loud, w, set, at) => {
      v.want = loud * (reach / (w.dist + reach)) ** fall
      v.w = w
      for (const k in set) {
        const [g, rate] = set[k]
        to(v.layers[k].g.gain, g, at, w.cut ? 0.01 : 0.09)
        if (rate) to(v.layers[k].src.playbackRate, rate, at, 0.12)
      }
      to(air.frequency, w.muffle * (900 + 13000 * Math.exp(-w.dist / 190)), at, w.cut ? 0.01 : 0.12)
      const wait = clamp(w.dist / SPEED, 0, 1.5)
      w.cut ? late.delayTime.setValueAtTime(wait, at) : to(late.delayTime, wait, at, 0.15)
      if (pan.pan) to(pan.pan, clamp(w.pan * 0.85, -1, 1), at, w.cut ? 0.01 : 0.08)
    }
    v.plug = (yes) => {
      if (v.on === yes) return
      v.on = yes
      yes ? inlet.connect(air) : inlet.disconnect()
    }
    v.on = true
    voices.push(v)
    return v
  }
  // through: not pushed down by the jets, like a hit.
  // One hit. parts: [buffer, gain, rate, delay]. w: from spot().
  function hit(parts, w, loud, at, { send = 0.5, reach = 12, fall = 0.75, group } = {}) {
    if (active.size >= NEAR) return
    const g = G(loud * (reach / (w.dist + reach)) ** fall),
      air = F('lowpass', w.muffle * (1300 + 14000 * Math.exp(-w.dist / 170)), 0.3),
      pan = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1)
    if (pan.pan) pan.pan.value = clamp(w.pan * 0.85, -1, 1)
    air.connect(g).connect(pan).connect(hits)
    pan.connect(G(send)).connect(space)
    const start = at + clamp(w.dist / SPEED, 0, 1.5)
    // A layered hit occupies one place. Drop its delayed parts on a seek.
    const sources = new Set()
    function cancel() {
      to(g.gain, 0, ctx.currentTime, .006)
      for (const src of sources) src.stop(ctx.currentTime + .035)
    }
    active.add(cancel)
    group?.add(cancel)
    for (const [name, gain, rate = 1, delay = 0] of parts) {
      const s = ctx.createBufferSource(),
        k = G(gain)
      s.buffer = bank[name]
      s.playbackRate.value = rate
      s.connect(k).connect(air)
      sources.add(s)
      s.onended = () => {
        sources.delete(s)
        if (!sources.size) {
          active.delete(cancel)
          group?.delete(cancel)
        }
      }
      s.start(start + delay)
    }
  }
  // Felt through the airframe: no distance, no direction, no echo.
  function feel(parts, loud, at) {
    const g = G(loud)
    g.connect(seat)
    for (const [name, gain, rate = 1, delay = 0] of parts) {
      const s = ctx.createBufferSource(),
        k = G(gain)
      s.buffer = bank[name]
      s.playbackRate.value = rate
      s.connect(k).connect(g)
      s.start(at + delay)
    }
  }
  return {
    ctx,
    voice,
    hit,
    feel,
    space,
    // master 0..1, over: how much louder things cover the rest, inside: heard in a cockpit
    mix(master, over, inside, at, cut) {
      to(level.gain, BED * master * (inside ? 0.5 : 1), at, 0.08)
      to(strike.gain, master * (inside ? 0.45 : 1), at, 0.05)
      to(seat.gain, master, at, 0.05)
      to(duck.gain, 1 - 0.8 * clamp(over, 0, 1), at, over > (this.over || 0) ? 0.07 : 0.7)
      to(wall.frequency, inside ? 520 : 19000, at, cut ? 0.01 : 0.12)
      this.over = over
    },
    // Call once per frame after all voices are set: the loudest ones play.
    settle(at) {
      const order = [...voices].sort((a, b) => b.want - a.want)
      order.forEach((v, i) => {
        const g = i < NEAR - active.size && v.want > 0.0012 ? v.want : 0
        to(v.gain.gain, g, at, v.w?.cut ? 0.015 : 0.09)
        v.quiet = g ? 0 : v.quiet + 1
        v.plug(v.quiet < 40)
      })
      return active.size + order.slice(0, NEAR - active.size).filter((v) => v.want > 0.0012).length
    },
  }
}
