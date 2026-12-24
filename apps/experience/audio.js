import { deckPA } from './deck-pa.js'
import announcements from './deck-pa.mp3'
import { mechanismMixer } from './actuators.js'
import actuators from './actuators.mp3'
import approach from './approach.wav'
import touch from './touch.wav'
import cable from './cable.wav'
// Sound starts after a tap. The flight sequences and the manual engine share it.
import { jetSound, wake } from '../../Aircraft/F18F/Viewer/sound.js'
import { rotorSound } from './rotorsound.js'
import { deckSound } from '../../Simulation/Web/deck.js'
import fan from './fan.mp3'
import thrust from './thrust.mp3'
import props from './props.mp3'
import rotor from './rotor.mp3'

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
  async function build(c) {
    const [i, j, propeller, helicopter] = await Promise.all(
      [fan.buffer, thrust.buffer, props.buffer, rotor.buffer].map((b) => c.decodeAudioData(b.slice(0))),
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
    // Separate from engine volume so a parked aircraft can move with engines off.
    const bank = await c.decodeAudioData(actuators.buffer.slice(0))
    audio.pa = deckPA(c, pre, await c.decodeAudioData(announcements.buffer.slice(0)))
    audio.mechanisms = mechanismMixer(c, pre, bank)
    audio.engine = jetSound(c, pre, { idle: i, turbine: j, exhaust: j })
    audio.deck = deckSound(
      c,
      audio.engine.bus,
      audio.engine.noise,
      audio.engine,
      true,
    )
    audio.rotor = rotorSound(c, audio.engine.bus, audio.engine.noise, { propeller, helicopter })
    clips = await Promise.all(
      [approach, touch, cable].map((bytes) =>
        c.decodeAudioData(bytes.buffer.slice(0)),
      ),
    )
  }
  button.onclick = async () => {
    button.disabled = true
    try {
      if (!audio.ctx) {
        wake()
        audio.ctx = new AudioContext()
        await audio.ctx.resume()
        await build(audio.ctx)
      }
      audio.reset()
      if (audio.on) audio.pa?.quiet()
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
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) audio.pa?.quiet()
    if (audio.on) document.hidden ? audio.ctx.suspend() : audio.ctx.resume()
  })
  return audio
}
