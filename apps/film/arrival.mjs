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

// After the pictures of the loading screen the camera stands above the ship and comes down to
// the deck. The clock counts visible time only, and a stall cannot skip a part of the way.
const HOLD = 1.55 // the pictures fade for 0.9 s, then the whole ship is seen for a moment
export function arrival(app) {
  const screen = self.loadingScreen
  if (!screen || screen.over) return
  const reduced = matchMedia('(prefers-reduced-motion: reduce)')
  let first, last, elapsed = 0, done = false, began
  const eye = app.cam.position.clone(), target = eye.clone()
  screen.claim()
  app.choose('orbit')
  app.c.enabled = false
  function keys(e) {
    if (e.key === 'Escape') screen.skipped = true
    // The keys of the viewer wait until the camera is down
    if (!e.ctrlKey && !e.metaKey && !['Tab', 'Enter', ' '].includes(e.key)) e.stopImmediatePropagation()
  }
  addEventListener('keydown', keys, true)
  function release() {
    done = true
    app.c.enabled = true
    document.getElementById('camera').value = 'Deck'
    removeEventListener('keydown', keys, true)
    screen.end()
  }
  return {
    // Every frame, once the ship has moved
    pose() {
      if (done) return
      const now = performance.now()
      if (first != null && !document.hidden) elapsed += Math.min(0.1, (now - last) / 1000)
      last = now
      const time = reduced.matches || screen.skipped ? flightSeconds : Math.max(0, elapsed - HOLD),
        p = approach(time, app.cam.aspect)
      app.api.stand(eye.fromArray(p.eye), target.fromArray(p.target), p.fov, p.stabilize)
      if (first != null && time >= flightSeconds) release()
    },
    // After a complete picture. The pictures stay until the living deck has its first plan, for 8 s at most.
    painted() {
      // Warm-up can take seconds. Count the deck timeout from a real picture.
      began ??= performance.now()
      if (done || first != null || (app.live.on && !app.live.ready && performance.now() - began < 8000)) return
      first = last = performance.now()
      screen.reveal()
    },
  }
}
