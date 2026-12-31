// Cinematic mode. "Film look" puts focus, motion blur, haze and gold color on any camera.
// "Same as the film" gives that camera the light, color and wide picture of the film, in any sunset of the menu.
// "Play the film" runs the shot list of apps/film/Shots.json with its own cameras, in 2.39 to 1.
import { goldenShot } from '../../film/golden.mjs'
import { $, make, button, mark, slider } from './ui.js'
import { filmLens } from '../../film/lens.js'
import { shots, aim, key, places, standard, evenings, ASPECT, fps, length, title } from '../../film/shots.js'

const clock = (f) => (f / fps).toFixed(1)

export function filmPanel(app) {
  const { api, cam, c, model, flight, jet, env, lamps } = app
  const lens = filmLens(api.renderer),
    place = places({ model, root: () => flight.subject().root, people: () => app.people.state().people })
  const film = (app.film = { on: false, look: false, same: false, shot: 0, frame: 0, focus: 20 })
  let before = null, cutting = false, wall = 0, fresh = true, soft = 20
  // Any camera: a mild version, and gold only in the evening
  const free = { iris: 0.035, fill: 0.55, sun: 1.35, haze: [0.0004, 0.004, 4, 260], glow: [1.5, 0.82, 0.36], grade: {} }

  // ---- which shot, and when it cuts. Called before the page moves its clock.
  film.advance = (dt, paused) => {
    if (!film.on || paused || cutting) return
    const s = shots[film.shot], t = flight.time()
    if (t + dt * app.rate < s.end) return
    // A recording ends where the film would start again
    if (film.shot + 1 === shots.length && finished) return finished()
    go(film.shot + 1 < shots.length ? film.shot + 1 : 0)
  }
  function go(n, second = shots[n].start) {
    cutting = true
    film.shot = n; fresh = true
    app.ended = false
    app.seek(second)
    cutting = false
    paint()
  }
  // ---- the camera of the shot. Called when people and aircraft have their place.
  film.aim = () => {
    const s = shots[film.shot], t = flight.time()
    cam.aspect = ASPECT
    cam.near = 0.25
    film.focus = aim(cam, s, t, place)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
    film.frame = s.from + (t - s.start) * fps
  }
  const golden = api.golden
  const active = () => !golden.offline && (film.on || film.look || golden.enabled)
  const TIMES = ['day', 'sunset', 'night'],
    timeNow = () => TIMES.findIndex((id) => $(id).getAttribute('aria-pressed') === 'true'),
    modesNow = () => Object.fromEntries(Object.entries(lamps.state).map(([k, v]) => [k, v.mode]))
  const same = () => film.look && film.same && !golden.enabled
  // Keep authored film lighting independent of the free camera's sunset.
  golden.filmLight = () => film.on
  golden.matched = same
  // Sunset and dark lamps for a free camera, as in the film. keep: the time of day was chosen by hand.
  let rest = null, changing = false
  function setSame(on, keep = false) {
    if (on === film.same) return
    if (on) {
      if (golden.enabled) setGolden(false)
      rest = { time: timeNow(), modes: modesNow() }
    }
    film.same = on
    fresh = true
    changing = true
    if (on) {
      $('sunset').click()
      lamps.mode('all', 'off')
    } else {
      // A lamp that was switched by hand meanwhile stays
      for (const [k, m] of Object.entries(rest.modes)) if (lamps.state[k].mode === 'off') lamps.mode(k, m)
      if (!keep && rest.time >= 0) $(TIMES[rest.time]).click()
    }
    changing = false
    paint()
  }
  // The sunset of the menu keeps its own color in the film look, see evenings in shots.js.
  // Near the deck the air of the close shots, from far away the clear air of the last shot, the whole ship
  const wide = shots.at(-1)
  const air = () => {
    const k = Math.min(1, Math.max(0, (cam.position.distanceTo(c.target) - 50) / 150))
    return { ...standard, ...evenings[api.sunset()], iris: standard.iris + (wide.iris - standard.iris) * k, haze: standard.haze.map((x, i) => x + (wide.haze[i] - x) * k) }
  }
  // A free camera shows the middle of its picture, 2.39 to 1. Before anything is drawn with this camera.
  film.crop = () => {
    if (film.on || !same() || api.mesh?.()) return
    const [w, h, x, y] = lens.box(ASPECT)
    cam.setViewOffset(w, h, (w - x) / 2, (h - y) / 2, x, y)
  }
  let preset
  function setGolden(on) {
    if (on) setSame(false, true)
    golden.offline = false
    golden.set(on)
    fresh = true
    if (!active()) lens.drop()
    $('goldenHour').setAttribute('aria-pressed', String(on))
    $('goldenSettings').hidden = !on
  }
  $('goldenHour').onclick = () => setGolden(!golden.enabled)
  slider($('goldenSettings'), 'Sun height', { min: 2, max: 6, step: .25, value: golden.degrees, format: v => v + '°' }, v => {
    golden.degrees = v
    app.shadows.redraw()
  })
  slider($('goldenSettings'), 'Exposure', { min: -1, max: 1, step: .05, value: golden.ev, format: v => v.toFixed(2) + ' EV' }, v => { golden.ev = v })
  for (const id of ['day', 'sunset', 'night', 'home']) $(id).addEventListener('click', () => {
    if (golden.enabled) setGolden(false)
    if (!changing && !film.on) setSame(false, true)
  }, true)
  // A visit that opens at sunset opens in the light of the loading pictures
  const time = new URLSearchParams(location.search).get('time')
  if (time === 'golden' || (!time && self.loadingScreen?.light === 'sunset')) setGolden(true)
  film.active = active
  // Once behind the loading screen, so that the first golden hour does not stall
  film.rehearse = (draw) => {
    if (active()) return
    golden.set(true)
    try { draw() } finally { golden.set(false); lens.drop(); fresh = true }
  }
  film.before = (scene) => {
    if (!active() || app.api.mesh?.()) return
    const s = film.on ? shots[film.shot] : free,
      dusk = env().dusk * (1 - env().night)
    preset = golden.enabled ? goldenShot(film.on ? s : { ...s, iris: .018, viewDistance: cam.position.distanceTo(c.target) }, env().storm, golden.ev) : null
    lens.begin(scene, film.quality(), film.on || same(), preset ?? (film.on ? s : same() ? air() : { ...s, fill: 1 - (1 - s.fill) * dusk, sun: 1 + (s.sun - 1) * dusk }), ASPECT)
    jet.burner.sized(...lens.size())
  }
  film.finish = (time) => {
    const now = performance.now(), dt = Math.min(0.2, (now - wall) / 1000), s = film.on ? shots[film.shot] : free, e = env(), dusk = e.dusk * (1 - e.night)
    wall = now
    let focus = film.focus
    if (!film.on) {
      // Focus on the aircraft that flies if it is in the picture, else on what the camera turns around
      const seat = flight.mode() || app.live.on ? flight.subject().root : null
      let d = cam.position.distanceTo(c.target)
      if (seat?.visible) { const p = place('jet', [0, 1.8, 0]), q = p.clone().project(cam); if (q.z < 1 && Math.abs(q.x) < 0.8 && Math.abs(q.y) < 0.8) d = p.distanceTo(cam.position) }
      soft += (Math.max(1, d) - soft) * (fresh ? 1 : 1 - Math.exp(-dt * 5)); focus = soft
    }
    const hot = jet.burner.haze(cam)
    // The angle of the camera is for the whole window, the picture is lower
    if (hot && cam.view?.enabled) hot.width *= cam.view.fullHeight / cam.view.height
    lens.finish({
      shot: preset ?? (film.on ? s : same() ? air() : { ...s, haze: s.haze.map((x, i) => (i < 2 ? x * dusk : x)) }), cam, place, key, focus, time, t: flight.time(), hot, jet: flight.subject().root, ship: model, cut: fresh,
      dt: api.paused?.() ? 0 : dt * (flight.mode() ? app.rate : 1), look: preset || film.on || same() ? {} : { gold: 0.8 * dusk, contrast: 1.12 + 0.2 * dusk, exposure: 1.12, keep: 0.45, vignette: 0.22 },
    })
    fresh = false
    if (cam.view?.enabled) cam.clearViewOffset()
    if (film.on) timeline()
  }
  // Light, medium and high of the quality button. A phone starts light.
  film.quality = () => (app.quality === 'mobile' ? 'light' : app.quality === 'cinema' ? 'high' : 'medium')
  film.sees = () => film.on

  // ---- start and end
  function play(n = 0) {
    if (film.on) return go(n)
    before = { live: app.live.on, time: timeNow(), look: film.look, rate: app.rate, catapult: flight.settings.catapult, modes: modesNow(), crew: app.people.state().people.length }
    if (app.live.on || app.story.on || flight.mode()) app.stop()
    changing = true
    if (!golden.enabled) $('sunset').click()
    changing = false
    flight.settings.catapult = shots[0].catapult ?? 2
    document.querySelector('#crewCount [data-n="60"]').click()
    app.start(shots[0].mode)
    app.choose('orbit')
    c.enabled = false
    app.speed(1)
    lamps.mode('all', 'off')
    film.on = true
    document.body.classList.add('filming')
    $('cine').hidden = false
    wake()
    go(n)
    api.play()
  }
  function end() {
    if (!film.on) return
    abort?.('The recording was stopped')
    film.on = false
    document.body.classList.remove('filming')
    $('cine').hidden = true
    for (const [k, m] of Object.entries(before.modes)) lamps.mode(k, m)
    flight.settings.catapult = before.catapult
    cam.aspect = innerWidth / innerHeight
    cam.up.set(0, 1, 0)
    app.stop()
    cam.updateProjectionMatrix()
    if (before.time !== 1 && before.time >= 0) $(['day', 'sunset', 'night'][before.time]).click()
    if (before.live) app.startLive()
    app.speed(before.rate)
    if (!active()) lens.drop()
    fresh = true
    paint()
  }
  function look(on) {
    if (!on) setSame(false)
    film.look = on
    fresh = true
    if (!active()) lens.drop()
    paint()
  }
  Object.assign(film, { play, end, go, setLook: look, setSame, lens, shots })

  // ---- a video file of the film, recorded from the picture as it plays
  const TYPES = ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm']
  let finished = null, abort = null, taping = null
  film.record = () => (taping ??= tape().finally(() => (taping = null)))
  async function tape() {
    const canvas = api.renderer.domElement, type = window.MediaRecorder && TYPES.find((x) => MediaRecorder.isTypeSupported(x))
    if (!type || !canvas.captureStream) throw new Error('This browser cannot record video')
    const stay = film.on, bench = api.bench, ratio = bench.ratio(), wide = app.quality === 'mobile' ? 1280 : 1920
    let rec, wait, stop
    const hidden = () => document.hidden && abort?.('The recording stops when the page is hidden')
    try {
      // The picture gets the size of the film, not of the window
      bench.hold(wide, wide === 1280 ? 536 : 804, 1)
      document.body.classList.add('recording')
      play(0)
      api.pause(true)
      const done = new Promise((yes, no) => {
        abort = (why) => { abort = finished = null; no(new Error(why)) }
        finished = () => { finished = null; stop = yes; rec.stop() }
      })
      // Stopping the film before the recorder exists must not go unnoticed
      done.catch(() => {})
      addEventListener('visibilitychange', hidden)
      await Promise.race([done, new Promise((yes) => (wait = setTimeout(yes, 2000)))])
      const parts = [], stream = canvas.captureStream(30)
      rec = new MediaRecorder(stream, { mimeType: type, videoBitsPerSecond: wide === 1280 ? 10e6 : 16e6 })
      rec.ondataavailable = (e) => e.data.size && parts.push(e.data)
      rec.onstop = () => stop?.({ blob: new Blob(parts, { type: type.split(';')[0] }), name: 'Ford-Film.' + (type.includes('mp4') ? 'mp4' : 'webm') })
      rec.start(1000)
      api.play()
      return await done
    } finally {
      clearTimeout(wait)
      removeEventListener('visibilitychange', hidden)
      abort = finished = null
      if (rec && rec.state !== 'inactive') rec.stop()
      // The film ends after a recording, unless it was already playing before
      if (!stay) end()
      document.body.classList.remove('recording')
      bench.release(ratio)
      if (stay && film.on) go(0)
    }
  }

  // The button on the film. A page around this one (the dashboard) can save the file when this one cannot.
  const save = $('cineSave')
  let kept = null, around = false
  const label = () => (save.textContent = taping ? 'Recording…' : kept ? 'Save film' : 'Download')
  const tell = (data) => parent.postMessage({ ford: 'film', ...data }, '*')
  window.claude?.use?.('downloads').then((d) => d && (save.hidden = false))
  if (parent !== window) tell({ state: 'hello' })
  async function store() {
    try {
      if (app.store) await app.store.save({ filename: kept.name, data: kept.blob })
      else if (around) tell({ state: 'done', ...kept })
      else throw new Error('No way to save')
      kept = null
    } catch {}
    label()
  }
  save.onclick = async () => {
    if (taping) return
    if (kept) return store()
    const recording = film.record()
    label()
    wake()
    try { kept = await recording } catch (e) { save.title = e.message; return label() }
    await store()
  }
  addEventListener('message', (e) => {
    if (e.source !== parent || parent === window || e.data?.ford !== 'save-here') return
    around = true
    save.hidden = false
  })

  // ---- controls
  $('filmLook').onclick = () => {
    if (golden.enabled) setGolden(false)
    look(!film.look)
  }
  $('lookAny').onclick = () => setSame(false)
  $('lookFilm').onclick = () => setSame(true)
  $('filmPlay').onclick = $('filmRail').onclick = () => play()
  $('cineEnd').onclick = end
  $('cinePause').onclick = () => $('pause').click()
  const strip = $('cineShots')
  strip.append(...shots.map((s, i) => { const b = button('', () => go(i), { title: s.name }); b.style.flexGrow = s.frames; b.append(make('i')); b.setAttribute('aria-label', `Shot ${i + 1}: ${s.name}`); return b }))
  $('cineTitle').textContent = title
  function timeline() {
    const s = shots[film.shot], part = Math.min(1, Math.max(0, (film.frame - s.from) / s.frames))
    ;[...strip.children].forEach((b, i) => (b.firstChild.style.transform = `scaleX(${i < film.shot ? 1 : i > film.shot ? 0 : part})`))
    $('cineTime').textContent = `${clock(film.frame)} / ${clock(length)} s`
  }
  function paint() {
    $('filmLook').setAttribute('aria-pressed', film.look)
    $('filmLook').textContent = film.look ? 'Film look on' : 'Film look off'
    $('filmStyle').hidden = !film.look
    mark([$('lookAny'), $('lookFilm')], $(film.same ? 'lookFilm' : 'lookAny'))
    const s = shots[film.shot]
    $('cineNow').textContent = `${film.shot + 1}. ${s.name}, ${Array.isArray(s.mm) ? s.mm[0][1] + ' to ' + s.mm.at(-1)[1] : s.mm} mm`
    mark([...strip.children], strip.children[film.shot])
  }
  // The controls fade while the film runs and nobody touches anything
  let sleep
  function wake() {
    if (!film.on) return
    $('cine').classList.remove('quiet')
    clearTimeout(sleep)
    sleep = setTimeout(() => $('cine').classList.add('quiet'), 2600)
  }
  for (const e of ['pointermove', 'pointerdown', 'keydown', 'focusin']) addEventListener(e, wake)
  new MutationObserver(() => ($('cinePause').textContent = $('pause').textContent)).observe($('pause'), { childList: true, characterData: true, subtree: true })
  addEventListener('keydown', (e) => {
    if (!film.on) return
    wake()
    const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
    if (e.key === 'Escape') end()
    else if (e.key === ' ') $('pause').click()
    else if (step) go((film.shot + step + shots.length) % shots.length)
    else if (e.key.length > 1 || e.ctrlKey || e.metaKey) return
    e.preventDefault()
    // Letters of the player must not change the camera now
    e.stopImmediatePropagation()
  }, true)
  paint()
}
