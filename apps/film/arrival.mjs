// Camera coordinates in the moving hull's frame, in metres. Start looking
// down the long axis on phones and across it in landscape.
function ease(value) {
  const t = Math.min(1, Math.max(0, value))
  return t*t*t*(10+t*(-15+6*t))
}
export const flightSeconds = 5.6
export function approach(time, aspect) {
  const u = ease(time / flightSeconds)
  const portrait = aspect < 1
  const fov = 48 + (portrait ? 12 : -6) * u
  const fit = Math.max(192 / (portrait ? 1 : aspect), 55 / (portrait ? aspect : 1))
  const top = 24 + fit / Math.tan(Math.PI * 48 / 360)
  const height = 26.5 + (top - 26.5) * (1-u)**2
  const turn = portrait ? 0 : Math.PI/2 * (1-ease(time / 4.55))
  const radius = .6 + 96.4*u
  const eye = [radius*Math.cos(turn), height, radius*Math.sin(turn)-5*u]
  const target = [0, 20.6, -5*u]
  // Pitch and roll can overwhelm the 60 cm horizontal offset at the zenith.
  const k = Math.min(1, Math.max(0, (time - .7) / 1.65))
  return {eye, target, fov, stabilize: 1 - k*k*(3-2*k)}
}

// Start after a complete frame, including shader compilation. Count only
// visible animation time and bound long stalls so they cannot skip the arc.
export function arrival(app) {
  const cover = document.getElementById('arrival')
  if (!cover || !document.documentElement.classList.contains('arriving')) return
  const skip = document.getElementById('arrivalSkip')
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  const began = performance.now()
  let first, last, elapsed = 0, done = false
  const eye = app.cam.position.clone(), target = eye.clone()
  app.choose('orbit')
  app.c.enabled = false
  function release() {
    done = true
    app.c.enabled = true
    document.getElementById('camera').value = 'Deck'
    document.documentElement.classList.remove('arriving')
    cover.remove()
    window.removeEventListener('keydown', keys, true)
  }
  function keys(e) {
    if (e.target?.id === 'arrivalMusic' && (e.key === 'Enter' || e.key === ' ')) {
      e.stopImmediatePropagation()
      return
    }
    if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') skip.click()
    if (!e.ctrlKey && !e.metaKey && e.key !== 'Tab') {
      e.stopImmediatePropagation()
      e.preventDefault()
    }
  }
  window.addEventListener('keydown', keys, true)
  return {
    get active() { return !done },
    pose() {
      if (done) return
      const now = performance.now()
      if (first != null && !document.hidden) elapsed += Math.min(.1, (now-last)/1000)
      last = now
      const cut = reduced.matches || cover.dataset.skip === 'yes'
      const time = cut ? flightSeconds : Math.max(0,elapsed-1.55)
      const p = approach(time,app.cam.aspect)
      app.api.stand(eye.fromArray(p.eye),target.fromArray(p.target),p.fov,p.stabilize)
      if (time >= flightSeconds) release()
    },
    painted() {
      if (done || first != null || (app.live.on && !app.live.ready && performance.now()-began<8000)) return
      const now = performance.now()
      if (now-Number(cover.dataset.start)<2100) return
      first = last = now
      cover.classList.add('reveal')
      skip.textContent = 'Skip descent'
    },
  }
}
