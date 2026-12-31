// The MP4 is silent. Only instantiate the source slides if playback fails.
import { readFileSync } from 'node:fs'

// name, and where the subject is on an upright phone, in percent from the left
export const SHOTS = [
  ['waterline', 62], ['aerial', 38], ['reveal', 78], ['pilots', 52], ['Hawkeye', 48],
  ['tracking', 50], ['telephoto', 46], ['gear-crew', 50], ['Officer', 50], ['Seahawk', 38],
  ['silhouette', 52], ['exhaust-detail', 62], ['rail', 50], ['jet-profile', 58], ['cockpit', 50],
]
export const MUSIC = 'Loading-Music.mp3'
const CYCLE = 36, SHOT = CYCLE / SHOTS.length, FADE = 0.7
const file = (n) => readFileSync(new URL('./loading/' + n, import.meta.url))
const pc = (s) => ((100 * s) / CYCLE).toFixed(3) + '%'

export const VIDEO = 'Loading.mp4'
export function loadingScreen(inline = false) {
  const src = inline ? 'data:video/mp4;base64,' + file(VIDEO).toString('base64') : VIDEO
  const blur = JSON.parse(file('backdrops.json')) // tiny blurred copies, behind the picture on a phone
  const shots = SHOTS.map(([n, x], i) => `<div class="shot" style="--d:${(SHOT * i - FADE).toFixed(2)}s;background-image:url(data:image/jpeg;base64,${blur[n]})"><img alt="" class="${i % 2 ? 'in' : 'out'}" style="object-position:${x}% 50%" src="data:image/webp;base64,${file(n + '.webp').toString('base64')}"></div>`)
  return `<style>
#arrival{display:none}
.arriving #arrival{display:block;position:fixed;inset:0;z-index:2147483646;overflow:hidden;color:#fff;font:500 16px/1.3 system-ui,sans-serif}
.arriving body>:not(canvas):not(#arrival){visibility:hidden!important}
#arrival .still{position:absolute;inset:0;background:#1a120a;transition:opacity .9s}
#arrival.reveal .still{opacity:0;pointer-events:none}
#arrival.reveal #arrivalMusic{display:none}#arrival:not(.reveal) #arrivalSkip{display:none}
#arrival video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}
@media(max-aspect-ratio:1/1){#arrival video{object-fit:contain;object-position:center 35%}}
#arrival .shot{position:absolute;inset:0;overflow:hidden;background:#1a120a center/cover;opacity:0;will-change:opacity;animation:arShot ${CYCLE}s linear var(--d) infinite}
#arrival img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;will-change:transform;animation:arOut ${CYCLE}s linear var(--d) infinite}
#arrival img.in{animation-name:arIn}
@keyframes arShot{0%{opacity:0}${pc(FADE)},${pc(SHOT + FADE)}{opacity:1}${pc(SHOT + 2 * FADE)},100%{opacity:0}}
@keyframes arOut{0%{transform:scale(1.02)}${pc(SHOT + 2 * FADE)},100%{transform:scale(1.1)}}
@keyframes arIn{0%{transform:scale(1.1) translateX(1.5%)}${pc(SHOT + 2 * FADE)},100%{transform:scale(1.04) translateX(-1%)}}
#arrival .shade{position:absolute;inset:0;background:linear-gradient(transparent 45%,rgba(20,12,5,.9))}
#arrival .name{position:absolute;left:max(24px,env(safe-area-inset-left));right:max(24px,env(safe-area-inset-right));bottom:calc(84px + env(safe-area-inset-bottom))}
#arrival .name strong{display:block;margin:2px 0 16px;font-size:clamp(28px,4.4vw,56px);line-height:1.05;font-weight:600}
#arrival .line{height:3px;max-width:520px;background:rgba(255,255,255,.28)}
#arrival .line i{display:block;height:100%;background:#ffd9a0;transform:scaleX(0);transform-origin:0 0;transition:transform 1.2s ease-out}
#arrival button{position:absolute;left:max(24px,env(safe-area-inset-left));bottom:calc(20px + env(safe-area-inset-bottom));min-height:44px;padding:0 16px;border:1px solid rgba(255,255,255,.45);border-radius:22px;background:rgba(20,12,5,.55);color:#fff;font:inherit;font-size:15px;cursor:pointer}
#arrival [hidden]{display:none}
@media(max-aspect-ratio:1/1){#arrival img{inset:17% 0 auto;height:auto;aspect-ratio:1/1}#arrival .shade{background:linear-gradient(transparent 50%,rgba(20,12,5,.88) 80%)}}
@media(prefers-reduced-motion:reduce){#arrival img{animation:none}}
</style>
<div id="arrival"><div class="still" style="background:#100e0c url(data:image/jpeg;base64,${blur.waterline}) center/cover"><video muted playsinline loop preload="none" aria-hidden="true" poster="data:image/webp;base64,${file('waterline.webp').toString('base64')}"></video><template>${shots.join('')}</template><div class="shade"></div>
<div class="name">CVN 78<strong>USS Gerald R. Ford</strong><div class="line" role="progressbar" aria-label="Loading the flight deck" hidden><i></i></div></div></div>
<button type="button" id="arrivalMusic" aria-pressed="false">Play music</button><button type="button" id="arrivalSkip">Skip</button></div>
<script>(${client.toString()})(${JSON.stringify(MUSIC)},${JSON.stringify(src)})</script>`
}

// Runs in the page.
function client(MUSIC, src) {
  const box = document.getElementById('arrival'), status = document.getElementById('load'), q = new URLSearchParams(location.search)
  // Tests, benchmarks and links to one view start without pictures
  if (['qa', 'bench', 'view', 'size'].some((k) => q.has(k)) || q.get('live') === '0' || q.get('intro') === '0') return box.remove()
  const root = document.documentElement, line = box.querySelector('.line'), button = document.getElementById('arrivalMusic')
  root.classList.add('arriving')
  const video = box.querySelector('video')
  let started, timer, stopped = false
  const ready = new Promise(resolve => { started = resolve })
  const stopVideo = () => {
    if (stopped) return
    stopped = true
    clearTimeout(timer)
    started()
    video.pause()
    video.removeAttribute('src')
    video.load()
  }
  const fallback = () => {
    if (stopped) return
    stopVideo()
    video.replaceWith(box.querySelector('template').content)
  }
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) started()
  else {
    video.muted = true
    video.onerror = fallback
    video.onplaying = () => {
      clearTimeout(timer)
      video.onplaying = null
      // Give the first frame a paint before starting the heavy bundle.
      requestAnimationFrame(() => requestAnimationFrame(() => started()))
    }
    timer = setTimeout(fallback, 4000)
    setTimeout(() => started(), 600)
    video.src = src
    video.play().catch(fallback)
  }
  // The split page reports each file it has: see tools/split-page.mjs
  self.pageLoaded = (part) => {
    line.hidden = false
    line.setAttribute('aria-valuenow', Math.round(part * 100))
    line.firstChild.style.transform = 'scaleX(' + part + ')'
  }

  let ctx, gain, source, wanted = false, over = false
  const label = () => { button.textContent = wanted ? 'Stop music' : 'Play music'; button.setAttribute('aria-pressed', wanted) }
  async function music() {
    wanted = !wanted
    label()
    try {
      if (!ctx) {
        // Heard on an iPhone with the ring switch off, as the sounds of the deck
        if (navigator.audioSession) navigator.audioSession.type = 'playback'
        ctx = new AudioContext()
        gain = ctx.createGain()
        gain.gain.value = 0.7
        gain.connect(ctx.destination)
        ctx.resume()
        const r = await fetch(MUSIC, { priority: 'high' })
        if (!r.ok) throw new Error(r.status)
        const sound = await ctx.decodeAudioData(await r.arrayBuffer())
        if (over) return
        source = ctx.createBufferSource()
        source.buffer = sound
        source.loop = true
        source.connect(gain)
        source.start()
      } else await (wanted ? ctx.resume() : ctx.suspend())
    } catch { button.hidden = true }
  }
  button.onclick = music

  // Day, sunset or night by chance, never the same twice in a row on one device
  const LIGHTS = ['day', 'sunset', 'night']
  function lot() {
    let last
    try { last = localStorage.getItem('ford-light') } catch {}
    const rest = LIGHTS.filter((l) => l !== last), light = rest[Math.floor(Math.random() * rest.length)]
    try { localStorage.setItem('ford-light', light) } catch {}
    return light
  }

  // The viewer claims the screen for the way down to the deck: see arrival.mjs
  let claimed = false
  const screen = (self.loadingScreen = {
    light: LIGHTS.includes(q.get('time')) ? q.get('time') : lot(),
    ready,
    prepared(part) { self.pageLoaded(0.72 + 0.26 * part) },
    over: false,
    skipped: false,
    claim() { claimed = true },
    reveal() {
      self.pageLoaded(1)
      box.classList.add('reveal')
      // Hidden pictures cost nothing on the way down
      setTimeout(() => { stopVideo(); box.querySelector('.still')?.remove() }, 1000)
    },
    end() {
      if (over) return
      over = screen.over = true
      stopVideo()
      watch.disconnect()
      if (ctx) {
        gain.gain.setTargetAtTime(0, ctx.currentTime, 0.5)
        setTimeout(() => ctx.close(), 2500)
      }
      root.classList.remove('arriving')
      box.remove()
    },
  })
  document.getElementById('arrivalSkip').onclick = () => (screen.skipped = true)
  // The viewer takes the status line away when the ship is ready, and writes an error into it
  const watch = new MutationObserver(() => { if (status.isConnected ? status.textContent !== text : !claimed) screen.end() })
  const text = status.textContent
  watch.observe(document.body, { childList: true })
  watch.observe(status, { childList: true, characterData: true, subtree: true })
}
