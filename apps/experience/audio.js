import { weatherClips } from './sound/weather-bank.js'
import approach from './approach.wav'
import touch from './touch.wav'
import cable from './cable.wav'
// Sound starts after a tap. The flight sequences and the manual engine share it.
import { jetSound, wake } from '../../Aircraft/F18F/Viewer/sound.js'
import { rotorSound } from './rotorsound.js'
import { deckSound } from '../../Simulation/Web/deck.js'
import idle from '../../Aircraft/F18F/Viewer/sound/idle.mp3'
import turbine from '../../Aircraft/F18F/Viewer/sound/turbine.mp3'

import { deckPA } from './deck-pa.js'
import announcements from './deck-pa.mp3'
import eventCalls from './deck-events.mp3'
import { mechanismMixer } from './actuators.js'
import actuators from './actuators.mp3'
import fan from './fan.mp3'
import thrust from './thrust.mp3'
import props from './props.mp3'
import blades from './rotor.mp3'
import { createDeck } from './sound/deck.js'
import { machines } from './sound/machine-bank.js'
import diesel from './sound/recordings/diesel.mp3'
import wind from './sound/recordings/wind.mp3'
import clang1 from './sound/recordings/clang1.mp3'
import clang2 from './sound/recordings/clang2.mp3'
import pipe from './sound/recordings/pipe.mp3'

export function createAudio(button) {
  const audio = { ctx: null, engine: null, deck: null, on: false }
  let loud = null,
    level = 1,
    clips = [],
    playing = [],
    restart = true
  // 0..1, after the limiter
  audio.volume = (v) => {
    level = v
    loud?.gain.setTargetAtTime(v, audio.ctx.currentTime, 0.03)
  }
  audio.reset = () => {
    audio.mechanisms?.reset()
    audio.rotor?.hush()
    for (const src of playing) src.stop()
    playing = []
    restart = true
  }
  // jet: also the recorded approach of a jet, before the touchdown.
  audio.sync = (s, t, prev, jump, rate, jet = true) => {
    if (jump) audio.reset()
    const starts = [s.td - 3, s.td, s.hit]
    clips.forEach((clip, i) => {
      const begin = starts[i],
        offset = t - begin
      if (
        (!jet && i === 0) ||
        begin == null ||
        offset < 0 ||
        offset >= clip.duration ||
        (!restart && prev >= begin)
      )
        return
      const src = audio.ctx.createBufferSource(),
        gain = audio.ctx.createGain()
      src.buffer = clip
      src.playbackRate.value = rate
      gain.gain.value = [1.7, 2.35, 2.15][i]
      src.connect(gain).connect(audio.deck.trapInput)
      src.start(0, offset)
      playing.push(src)
    })
    restart = false
  }
  // How much the flying aircraft covers everything else, 0..1.
  let jetOver = 0,
    rotorOver = 0,
    jetOpen = false
  audio.over = () => (jetOpen ? Math.max(jetOver, rotorOver) : 0)
  const near = (d) => (13 / (Math.max(d, 2.5) + 1.5)) ** 0.45
  // A decoded recording is kept, so that the loading screen can do this work before the first tap on Sound.
  const decoded = new Map()
  function decode(c, bytes) {
    const at = decoded.get(bytes)
    if (at?.rate === c.sampleRate) return at.sound
    const sound = c.decodeAudioData(bytes.buffer.slice(0))
    decoded.set(bytes, { rate: c.sampleRate, sound })
    return sound
  }
  const NAMES = () => ({ ...weatherClips, ...machines, idle, turbine, diesel, wind, clang1, clang2, pipe })
  audio.decode = (c) => Promise.all([fan, thrust, props, blades, actuators, announcements, eventCalls, ...Object.values(NAMES())].map((b) => decode(c, b)))
  async function build(c) {
    const [i, j, fanBank, thrustBank, propeller, helicopter, travel, calls] = await Promise.all(
      [idle, turbine, fan, thrust, props, blades, actuators, announcements].map((b) => decode(c, b)),
    )
    // last stage: linear up to 0.7, then a soft knee that never passes 0.95
    const pre = c.createGain(),
      end = c.createWaveShaper(),
      k = new Float32Array(4097)
    for (let n = 0; n < 4097; n++) {
      const x = (n / 2048 - 1) * 2.5,
        a = Math.abs(x)
      k[n] =
        Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.25 * Math.tanh((a - 0.7) / 0.25))
    }
    pre.gain.value = 0.4
    end.curve = k
    loud = c.createGain()
    loud.gain.value = level
    pre.connect(end).connect(loud).connect(c.destination)
    const names = NAMES(),
      recordings = { idle: i, turbine: j, fanBank, thrustBank, propeller, helicopter }
    await Promise.all(
      Object.keys(names).map(async (k) => (recordings[k] ||= await decode(c, names[k]))),
    )
    const world = (audio.world = createDeck(c, pre, recordings))
    // The jet goes out as before, and a part of it comes back from the island and the sea.
    const jetOut = c.createGain(),
      far = c.createGain()
    // Louder than on the pages of the jet alone: here it stands against a whole deck.
    jetOut.gain.value = 2.1
    jetOut.connect(pre)
    far.gain.value = 0.2
    jetOut.connect(far).connect(world.world.space)
    // Extra level for a takeoff. It comes after the limiter of jetSound, which would take it back.
    const boost = c.createGain()
    boost.connect(jetOut)
    // The focal flight and the spatial deck mixer share these decoded I23 recordings.
    const jet = jetSound(c, boost, { idle: fanBank, turbine: thrustBank, exhaust: thrustBank })
    // Beside the engine volume, so that a parked aircraft is heard when it moves something.
    audio.mechanisms = mechanismMixer(c, pre, travel)
    audio.pa = deckPA(c, pre, calls, Math.random, await decode(c, eventCalls))
    audio.engine = {
      ...jet,
      setVolume(v, at) {
        jetOpen = v > 0
        jet.setVolume(v, at)
      },
      update(s, at) {
        const e = s.engines.reduce((m, q) => Math.max(m, q.ab > 0.01 ? 0.75 + 0.25 * q.ab : 0.7 * q.dry ** 2.4), 0)
        jetOver = Math.min(1, near(s.dist) * e * 1.15)
        // Nothing extra at idle, about 6 dB more on a launch at full power. Less in the cockpit, which is loud already.
        const power = s.takeoff ? Math.max(0, Math.min(1, (e - 0.25) / 0.75)) : 0
        boost.gain.setTargetAtTime(1 + power * (s.inside ? 0.4 : 1.2), at, 0.15)
        jet.update(s, at)
      },
    }
    const deck = deckSound(c, jet.bus, jet.noise, jet, true)
    let places = {}
    audio.deck = {
      ...deck,
      update(s, at) {
        places = s.places
        world.catapult(s.speeds.shuttle, s.speeds.shuttle > 0.4 ? places.cat : null)
        deck.update(s, at)
      },
      // The computed hit stays as the attack, recorded steel gives the weight.
      hit(name, where, gain = 1, at = c.currentTime, rate = 1) {
        const rest = world.impact(name, places[where], gain, at, rate, jet.duck)
        if (rest) deck.hit(name, where, gain * rest, at, rate)
      },
    }
    const rotor = rotorSound(c, jet.bus, jet.noise, { propeller, helicopter })
    audio.rotor = {
      ...rotor,
      update(s, at) {
        rotorOver = Math.min(0.8, near(s.dist) * s.spool * (0.35 + 0.4 * (s.load || 0)))
        rotor.update(s, at)
      },
      hush(at) {
        rotorOver = 0
        rotor.hush(at)
      },
    }
    clips = await Promise.all(
      [approach, touch, cable].map((bytes) =>
        c.decodeAudioData(bytes.buffer.slice(0)),
      ),
    )
  }
  // Play frames into a buffer instead of the loudspeaker, for tests and for listening
  // samples. frame(time) is called 30 times a second of sound.
  audio.render = async (seconds, frame, rate = 44100) => {
    const kept = { ...audio },
      out = loud,
      c = new OfflineAudioContext(2, Math.ceil(seconds * rate), rate)
    audio.reset()
    audio.ctx = c
    await build(c)
    audio.on = true
    const plan = (k) => {
      const at = k / 30
      if (at < seconds)
        c.suspend(at).then(() => {
          frame(at)
          plan(k + 1)
          c.resume()
        })
    }
    plan(0)
    const b = await c.startRendering()
    playing = []
    Object.assign(audio, { ctx: null, engine: null, deck: null, rotor: null, world: null, mechanisms: null, pa: null }, kept)
    loud = out
    return b
  }
  // given: a sound context that a tap has already opened, from the loading screen
  async function toggle(given) {
    button.disabled = true
    try {
      if (!audio.ctx) {
        button.textContent = 'Preparing…'
        wake()
        audio.ctx = given || new AudioContext()
        await audio.ctx.resume()
        await build(audio.ctx)
      }
      audio.reset()
      if (audio.on) audio.pa?.quiet(), audio.world?.quietMachines()
      audio.on = !audio.on
      await (audio.on ? audio.ctx.resume() : audio.ctx.suspend())
      button.setAttribute('aria-pressed', audio.on)
      button.textContent = audio.on ? 'Sound on' : 'Sound off'
    } catch (e) {
      button.textContent = 'Audio unavailable'
      console.warn(e)
      audio.on = false
    } finally {
      button.disabled = false
    }
  }
  button.onclick = () => toggle()
  audio.adopt = (c) => audio.on || toggle(c)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pa?.quiet(), audio.world?.quietMachines()
    if (audio.on) document.hidden ? audio.ctx.suspend() : audio.ctx.resume()
  })
  return audio
}
