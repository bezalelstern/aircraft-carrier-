// Aircraft mechanisms. See ACTUATORS.md for source cuts, units and estimates.
// [start, duration] in seconds. Leave the silent guards outside the loops.
const parts = {
  drive: [.1, 2], oil: [2.2, .9], pin: [3.2, .34], bolts: [3.7, .58],
  seat: [4.4, .55], switch: [5.1, .21], cabin: [5.5, 2.1],
}
// Loop, pitch, travel gain, end fitting, latch gain. Pose channels run from 0 to 1.
export const profiles = {
  canopy: ['drive', 1.15, .39, 'seat', .7],
  wing_fold: ['drive', .78, .44, 'bolts', .63],
  gear: ['oil', .72, .32, 'seat', .94],
  hook: ['oil', .84, .31, 'bolts', .61],
  launch_bar: ['oil', 1.45, .22, 'pin', .52],
  flaps: ['oil', 1.07, .24, null, 0],
  rotor_fold: ['drive', .65, .32, 'pin', .48],
  stabilator: ['oil', 1.21, .14, null, 0],
}
const keys = Object.keys(profiles)
export function mechanismMixer(ctx, output, buffer) {
  const rigs = new Map(), samples = {}
  // Isolate each clip. Playback at a different pitch must never read the next fitting.
  for (const [name, [offset, length]] of Object.entries(parts)) {
    const n = Math.round(length * buffer.sampleRate), start = Math.round(offset * buffer.sampleRate)
    const sample = ctx.createBuffer(1, n, buffer.sampleRate)
    sample.copyToChannel(buffer.getChannelData(0).subarray(start, start + n), 0)
    samples[name] = sample
  }
  function voice(rig, name, volume, pitch, loop = false, delay = 0) {
    const src = ctx.createBufferSource(), amp = ctx.createGain()
    const t = ctx.currentTime + delay
    src.buffer = samples[name]
    src.playbackRate.value = pitch
    src.loop = loop
    amp.gain.value = 0
    amp.gain.setTargetAtTime(volume, t, loop ? .035 : .003)
    src.connect(amp).connect(rig.filter)
    function fade() {
      amp.gain.cancelScheduledValues(ctx.currentTime)
      amp.gain.setTargetAtTime(0, ctx.currentTime, .012)
      src.stop(ctx.currentTime + .075)
    }
    rig.live.add(fade)
    src.onended = () => {
      rig.live.delete(fade)
      src.disconnect()
      amp.disconnect()
      if (rig.removed && !rig.live.size) rig.pan.disconnect()
    }
    src.start(t)
    return fade
  }
  function remove(rig, id) {
    rig.removed = true
    for (const fade of rig.live) fade()
    if (!rig.live.size) rig.pan.disconnect()
    rigs.delete(id)
  }
  function reset() { rigs.forEach(remove) }
  function frame(rows, dt, inside = false) {
    if (!(dt > 0) || dt > 1) return reset()
    const seen = new Set()
    // A row may say itself whether the listener sits in that aircraft.
    for (const { id, pose, distance, pan, type, inside: own = inside } of rows) {
      if (!pose || distance > 115) continue
      seen.add(id)
      let rig = rigs.get(id)
      if (!rig) {
        const filter = ctx.createBiquadFilter(), gain = ctx.createGain(), p = ctx.createStereoPanner()
        filter.type = 'lowpass'
        filter.Q.value = .4
        filter.connect(gain).connect(p).connect(output)
        rig = { filter, gain, pan: p, prev: {}, motion: {}, live: new Set() }
        rigs.set(id, rig)
      }
      const t = ctx.currentTime
      rig.filter.frequency.setTargetAtTime(own ? 1450 : 11000 / (1 + distance / 37), t, .035)
      rig.pan.pan.setTargetAtTime(own ? 0 : Math.max(-1, Math.min(1, pan)), t, .03)
      rig.gain.gain.setTargetAtTime(own ? .88 : Math.min(1, 9 / (distance + 2)) * Math.min(1, (115 - distance) / 25), t, .04)
      for (const key of keys) {
        const value = pose[key] ?? 0, old = rig.prev[key]
        rig.prev[key] = value
        if (old == null) continue
        const delta = value - old, speed = Math.abs(delta) / dt
        const dir = speed > .002 && speed < 3 ? Math.sign(delta) : 0
        const moving = rig.motion[key]
        const [loop, pitch, volume, lock, hit] = profiles[key]
        if (moving && moving.dir !== dir) {
          moving.stop()
          delete rig.motion[key]
        }
        if (!dir) continue
        if (!rig.motion[key]) {
          const rate = pitch * (dir > 0 ? 1 : .91) * (type === 'E2D' ? .88 : 1)
          const stops = [voice(rig, loop, volume, rate, true)]
          if (key === 'gear' && type === 'F18F') stops.push(voice(rig, 'cabin', .23, 1, true))
          if (lock && (old < .005 || old > .995))
            voice(rig, key === 'wing_fold' || key === 'gear' ? 'pin' : 'switch', hit * .55, pitch)
          rig.motion[key] = { dir, stop: () => stops.forEach(fn => fn()) }
        }
        if (dir > 0 ? value >= .9999 : value <= .0001) {
          rig.motion[key].stop()
          delete rig.motion[key]
          if (!lock) continue
          const open = key === 'canopy' && dir > 0
          voice(rig, open ? 'pin' : lock, open ? .22 : hit, key === 'gear' ? .72 : dir > 0 ? 1.05 : .87)
          if (key === 'gear' || (key === 'canopy' && !open))
            voice(rig, 'bolts', hit * .51, key === 'gear' ? .73 : 1.12, false, .105)
        }
      }
    }
    for (const [id, rig] of rigs) if (!seen.has(id)) remove(rig, id)
  }
  return { frame, reset }
}
