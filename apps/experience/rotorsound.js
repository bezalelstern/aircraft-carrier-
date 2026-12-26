// Computed sound of propellers and rotors: tones at the blade passing frequency, noise
// that swells with every blade, and the turbine whine. bus and noise as for deckSound.
const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
  SPEED = 343
export function rotorSound(ctx, bus, noise, samples) {
  const G = (v = 0) => {
      const g = ctx.createGain()
      g.gain.value = v
      return g
    },
    F = (type, f, q = 0.7) => {
      const b = ctx.createBiquadFilter()
      b.type = type
      b.frequency.value = f
      b.Q.value = q
      return b
    },
    osc = (wave, f) => {
      const o = ctx.createOscillator()
      typeof wave === 'string' ? (o.type = wave) : o.setPeriodicWave(wave)
      o.frequency.value = f
      o.start()
      return o
    },
    loop = (b, at) => {
      const s = ctx.createBufferSource()
      s.buffer = b
      s.loop = true
      s.start(0, at)
      return s
    },
    wave = (...h) => ctx.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h])),
    // One slap per blade: a narrow pulse as a wave of ten harmonics.
    slap = ctx.createPeriodicWave(new Float32Array([0, ...Array.from({ length: 10 }, (_, k) => 0.9 ** (k + 1))]), new Float32Array(11)),
    // direction, distance and delay
    pan = ctx.createStereoPanner ? ctx.createStereoPanner() : G(1),
    air = F('lowpass', 12000, 0.3),
    late = ctx.createDelay(1.2),
    level = G()
  air.connect(late).connect(level).connect(pan).connect(bus)
  const to = (p, v, at, k = 0.06) => p.setTargetAtTime(v, at, k),
    wide = noise(6.7, 300, 71),
    high = noise(5.9, 1400, 73)
  // tone, blade noise with its swell, second rotor, turbine
  const tone = osc(wave(1, 0.62, 0.45, 0.3, 0.2, 0.13, 0.08), 147),
    toneG = G(),
    swell = G(0.5),
    swellO = osc(slap, 17),
    swellG = G(0.12),
    chop = loop(wide, 0.4),
    chopF = F('lowpass', 900, 0.5),
    chopG = G(),
    tail = osc(wave(1, 0.5, 0.35, 0.2), 79),
    tailG = G(),
    whine = osc(wave(1, 0, 0.12), 1500),
    whineG = G(),
    hiss = loop(high, 1.1),
    hissF = F('bandpass', 3200, 0.7),
    hissG = G()
  tone.connect(toneG).connect(air)
  swellO.connect(swellG).connect(swell.gain)
  chop.connect(chopF).connect(swell).connect(chopG).connect(air)
  tail.connect(tailG).connect(air)
  whine.connect(whineG).connect(air)
  hiss.connect(hissF).connect(hissG).connect(air)
  // Blend the tail into the loop head after decoding to avoid encoder seams.
  function bed(sample, offset, side) {
    const data = sample.getChannelData(0), overlap = Math.round(.55 * ctx.sampleRate)
    const size = data.length - overlap, clip = ctx.createBuffer(1, size, ctx.sampleRate)
    const x = clip.getChannelData(0)
    x.set(data.subarray(0, size))
    let power = 0
    for (let i = 0; i < size; i++) {
      if (i < overlap) {
        const a = Math.PI * .5 * i / overlap
        x[i] = data[i + size] * Math.cos(a) + x[i] * Math.sin(a)
      }
      power += x[i] * x[i]
    }
    const src = loop(clip, offset), amp = G(), balance = ctx.createStereoPanner()
    balance.pan.value = side
    src.connect(amp).connect(balance).connect(air)
    const scale = .1 / Math.max(.001, Math.sqrt(power / size))
    return (speed, volume, at) => {
      to(src.playbackRate, Math.max(.22, speed), at, .085)
      to(amp.gain, volume * scale, at, .065)
    }
  }
  const beds = samples && [
    bed(samples.propeller, .1, -.42), bed(samples.propeller, 2.38, .42),
    bed(samples.helicopter, .4, 0),
  ]
  return {
    // kind 'propeller' or 'rotor', spool 0..1 of full speed, load 0..1, rate of the replay
    update({ kind, spool, load, dist, pan: side, inside, rate = 1, cut }, at = ctx.currentTime) {
      const d = Math.max(4, dist),
        near = (16 / (d + 6)) ** 0.62 * (inside ? 0.55 : 1),
        n = spool * rate ** 0.5,
        on = clamp(spool * 3, 0, 1),
        rotor = kind === 'rotor'
      to(level.gain, near, at, cut ? 0.02 : 0.1)
      to(air.frequency, inside ? 700 : 900 + 10000 * Math.exp(-d / 170), at)
      cut ? late.delayTime.setValueAtTime(clamp(d / SPEED, 0, 1.1), at) : to(late.delayTime, clamp(d / SPEED, 0, 1.1), at, 0.12)
      if (pan.pan) to(pan.pan, clamp(side * 0.8, -1, 1), at, 0.1)
      const pass = rotor ? 4 * 258 / 60 : 8 * 1106 / 60
      if (beds) {
        const wash = on * spool * (.62 + .85 * load)
        // Recorded texture peaks near 142 Hz, corrected to the model's blade rate.
        const rpm = n * (8 * 1106 / 60) / 142
        beds[0](rpm, rotor ? 0 : wash * .79, at)
        beds[1](rpm * 1.003, rotor ? 0 : wash * .79, at)
        beds[2](n * 1.075, rotor ? wash * 1.35 : 0, at)
      }
      to(tone.frequency, Math.max(4, pass * n * (rotor ? 2 : 1)), at)
      to(toneG.gain, (beds ? 0.32 : 1) * on * (rotor ? 0.11 + 0.14 * load : 0.10 + 0.17 * load), at)
      to(swellO.frequency, Math.max(1, pass * n), at)
      to(swellG.gain, rotor ? 0.13 : 0.03, at)
      to(chopF.frequency, rotor ? 420 + 700 * load : 1500 + 1500 * load, at)
      to(chopG.gain, (beds ? 0.56 : 1) * on * (rotor ? 1.5 + 1.9 * load : 0.9 + 1.5 * load) * spool, at)
      to(tail.frequency, Math.max(8, (rotor ? 79.3 : 294) * n), at)
      to(tailG.gain, (beds ? 0.5 : 1) * on * (rotor ? 0.035 + 0.03 * load : 0.03), at)
      to(whine.frequency, (rotor ? 1150 : 1750) * (0.35 + 0.65 * n), at)
      to(whineG.gain, (beds ? 0.35 : 1) * on * 0.012, at)
      to(hissG.gain, (beds ? 0.52 : 1) * on * (0.10 + 0.12 * load), at)
    },
    hush(at = ctx.currentTime) {
      to(level.gain, 0, at, 0.08)
    },
  }
}
