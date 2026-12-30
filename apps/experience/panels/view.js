// Camera choice, photo, saved view and frame steps.
import { cameras, lenses, shots } from '../camera.js'
import { lens } from '../lens.js'
import { TRACTOR_ID } from '../story.js'
import { $, mark } from './ui.js'

export function viewPanel(app) {
  const { model, cam, c, cameraView, getDeck, flight, links, api } = app

  const director = cameras({
    cam,
    c,
    model,
    subject: () => app.liveSubject || flight.subject(),
    pad: () => flight.pad(),
    canvas: api.renderer.domElement,
    tug: () => app.tractors.list.find((t) => t.id === TRACTOR_ID),
    person: (id) => links.people?.spot(id),
    bay: () => app.liveBay,
  })
  const grade = lens(api.renderer)
  app.quality = innerWidth < 720 ? 'mobile' : 'cinema'
  app.capture = false
  app.store = null
  app.pending = false
  window.claude?.use?.('downloads').then((d) => (app.store = d))
  app.view = 'director'
  app.original = getDeck()
  app.rate = 1
  app.ended = false
  function chase() {
    if (app.walk?.active) return
    if (app.film?.on) return app.film.aim()
    if (app.live?.on) return app.chaseLive()
    app.liveSubject = null
    if (app.story?.on) {
      const s = app.story.state(),
        shot = app.view === 'director' ? app.story.shot() : app.view,
        clip = ['launch', 'landing'].includes(flight.mode())
      director.aim(
        shot,
        clip ? flight.time() : s.clock,
        clip ? flight.mode() : 'landing',
        clip ? flight.solve(flight.mode()).sum : { td: -99, t0: -99 },
        app.quality,
      )
      $('now').textContent = lenses[director.active] || shots[director.active] || 'Free orbit'
      return
    }
    if (!flight.mode()) return
    director.aim(
      app.view,
      flight.time(),
      flight.mode(),
      flight.solve(flight.mode()).sum,
      app.quality,
    )
    flight.guest()?.seated(director.active === 'pilot')
    $('now').textContent = lenses[director.active] || 'Free orbit'
  }
  function choose(key) {
    app.walk?.leave(false)
    director.release()
    app.view = key
    $('framing').value = key
    c.enabled = !(flight.mode() || app.story?.on || app.live?.on) || app.view === 'orbit'
    mark(['follow', 'pilot', 'side', 'orbit', 'director'].map($), $(key))
    chase()
  }
  // Slow motion shows single blades.
  for (const [key, label] of Object.entries({
    director: 'Every camera…',
    ...lenses,
  }))
    $('framing').add(new Option(label, key))
  $('framing').onchange = (e) => choose(e.target.value)
  $('director').onclick = () => choose('director')
  $('take').onclick = () => {
    director.alternate()
    $('take').textContent =
      $('take').textContent === 'Cut A' ? 'Cut B' : 'Cut A'
    choose('director')
  }
  $('pilot').onclick = () => choose('pilot')
  $('quality').value = app.quality
  const rain = $('lensRain')
  // The mobile tier skips the full-screen lens pass.
  const syncLens = () => {
    rain.disabled = app.quality === 'mobile'
    rain.title = rain.disabled ? 'Select High or Cinema to enable rain on the lens' : ''
    app.lensRain = rain.value === 'on'
  }
  rain.value = 'off'
  rain.onchange = syncLens
  $('quality').onchange = (e) => {
    app.quality = e.target.value
    syncLens()
  }
  syncLens()
  $('photo').onclick = $('still').onclick = () => (app.capture = true)
  let saved
  $('saveLens').onclick = () => {
    saved = {
      key: flight.mode() || app.story.on ? app.view : null,
      pos: cam.position.toArray(),
      target: c.target.toArray(),
      fov: cam.fov,
      moon: c.maxPolarAngle > Math.PI / 2,
    }
    try {
      localStorage.setItem('ford-view-v3', JSON.stringify(saved))
    } catch {}
    $('status').textContent = 'View saved'
  }
  $('recall').onclick = () => {
    try {
      saved ??= JSON.parse(localStorage.getItem('ford-view-v3'))
    } catch {}
    if (!saved) {
      $('status').textContent = 'Save a view first'
      return
    }
    if ((flight.mode() || app.story.on) && saved.key && saved.key !== 'orbit') choose(saved.key)
    else {
      app.watch = null
      choose('orbit')
      cameraView(saved.moon ? 'Moon' : 'Hero')
      cam.position.fromArray(saved.pos)
      c.target.fromArray(saved.target)
      cam.fov = saved.fov
      cam.updateProjectionMatrix()
      c.update()
    }
    $('status').textContent = 'View restored'
  }
  function scrub(x) {
    api.pause(true)
    app.seek(x)
  }
  function frameStep(n) {
    if (flight.mode() && !app.story.on && !app.live.on) scrub((Math.round(flight.time() * 30) + n) / 30)
  }
  $('backFrame').onclick = () => frameStep(-1)
  $('nextFrame').onclick = () => frameStep(1)
  addEventListener('keydown', (e) => {
    if (e.target.matches('input,select,button') || e.ctrlKey || e.metaKey)
      return
    if (e.key === 'p') app.capture = true
    if (!flight.mode() && !app.story.on && !app.live.on) return
    if (e.key === ' ') {
      e.preventDefault()
      $('pause').click()
    }
    if (e.key === ',') frameStep(-1)
    if (e.key === '.') frameStep(1)
    if (e.key === 'd') choose('director')
    if (e.key === 'c') choose('pilot')
  })

  Object.assign(app, { director, grade, chase, choose, scrub })
}
