// Sound starts after a tap. The flight sequences and the manual engine share it.
import { jetSound, wake } from '../../Aircraft/F18F/Viewer/sound.js'
import { deckSound } from '../../Simulation/Web/deck.js'
import idle from '../../Aircraft/F18F/Viewer/sound/idle.mp3'
import turbine from '../../Aircraft/F18F/Viewer/sound/turbine.mp3'

export function createAudio(button) {
  const audio = { ctx: null, engine: null, deck: null, on: false }
  async function build(c) {
    const [i, j] = await Promise.all(
      [idle.buffer, turbine.buffer].map((b) => c.decodeAudioData(b.slice(0))),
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
    pre.connect(end).connect(c.destination)
    audio.engine = jetSound(c, pre, { idle: i, turbine: j })
    audio.deck = deckSound(c, audio.engine.bus, audio.engine.noise, audio.engine)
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
    if (audio.on) document.hidden ? audio.ctx.suspend() : audio.ctx.resume()
  })
  return audio
}
