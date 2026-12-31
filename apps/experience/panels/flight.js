// Launch, take-off and landing: conditions, replay and gauges.
import * as THREE from 'three'
import { $, mark, make, button, slider, percent } from './ui.js'

export function flightPanel(app) {
  const {
    cam, c, cameraView, shadows, getDeck, play, audio, flight, layout, moved, overrides, obstructions,
    padClear, stripClear, same, director, chase, choose, scrub,
  } = app

  const setup = {
    launch: [
      [
        'mass',
        'Gross weight',
        20000,
        29900,
        100,
        (v) => (v / 1000).toFixed(1) + ' t',
      ],
      ['wind', 'Wind on deck', 0, 35, 1, (v) => v + ' kn'],
    ],
    hawk: [
      ['mass', 'Gross weight', 19000, 26000, 100, (v) => (v / 1000).toFixed(1) + ' t'],
      ['wind', 'Wind on deck', 0, 35, 1, (v) => v + ' kn'],
    ],
    helo: [
      ['mass', 'Gross weight', 7500, 10600, 100, (v) => (v / 1000).toFixed(1) + ' t'],
      ['wind', 'Wind on deck', 0, 35, 1, (v) => v + ' kn'],
    ],
    landing: [
      [
        'mass',
        'Landing weight',
        17000,
        22000,
        100,
        (v) => (v / 1000).toFixed(1) + ' t',
      ],
      ['wind', 'Wind on deck', 0, 35, 1, (v) => v + ' kn'],
      ['aim', 'Touchdown', -15, 25, 1, (v) => (v > 0 ? '+' : '') + v + ' m'],
      [
        'off',
        'Off center',
        -5,
        5,
        0.5,
        (v) => (v ? Math.abs(v) + ' m ' + (v > 0 ? 'L' : 'R') : 'Centered'),
      ],
      ['rough', 'Gusts, swell', 0, 1, 0.05, (v) => (v ? percent(v) : 'Calm')],
    ],
    touch: [
      ['mass', 'Landing weight', 7000, 10000, 100, (v) => (v / 1000).toFixed(1) + ' t'],
      ['wind', 'Wind on deck', 0, 35, 1, (v) => v + ' kn'],
      ['rough', 'Gusts', 0, 1, 0.05, (v) => (v ? percent(v) : 'Calm')],
    ],
  }
  setup.trap = [['mass', 'Landing weight', 18500, 22000, 100, setup.landing[0][5]], ...setup.landing.slice(1)]
  let shown = 'launch'
  // The modes that use a catapult.
  const CATS = ['launch', 'hawk']
  // Which aircraft the launch button starts.
  const FLEET = { F18F: 'F/A-18F', E2D: 'E-2D', MH60R: 'MH-60R', MH60S: 'MH-60S' }
  let pick = 'F18F'
  const takeoff = () => ({ F18F: 'launch', E2D: 'hawk' })[pick] || 'helo',
    landing = () => ({ F18F: 'landing', E2D: 'trap' })[pick] || 'touch'
  const LAND = ['landing', 'trap', 'touch']
  const pickButtons = Object.entries(FLEET).map(([type, name]) =>
    button(name, () => {
      const flying = flight.mode()
      choosePlane(type)
      if (flying) start(LAND.includes(flying) ? landing() : takeoff())
    }),
  )
  $('plane').append(...pickButtons)
  function choosePlane(type) {
    pick = type
    mark(pickButtons, pickButtons[Object.keys(FLEET).indexOf(type)])
    if (type.startsWith('MH60')) flight.settings.helo.type = type
    $('launch').textContent = type.startsWith('MH60') ? 'Take off' : 'Launch'
    conditions(takeoff())
  }
  function conditions(key) {
    shown = key
    const box = $('conditions')
    box.textContent = ''
    $('condTitle').textContent =
      { launch: 'Launch', hawk: 'Launch', helo: 'Take-off' }[key] || 'Landing' + ' conditions'
    $('launchSetup').hidden = !CATS.includes(key)
    for (const [name, label, min, max, step, format] of setup[key]) {
      slider(
        box,
        label,
        { min, max, step, value: flight.settings[key][name], format },
        (v) => (flight.settings[key][name] = v),
      )
      box.querySelector('label:last-child input').onchange = () => {
        if (flight.mode() === key) start(key)
      }
    }
  }
  const catButtons = [1, 2, 3, 4].map((n) =>
    button(String(n), () => {
      flight.settings.catapult = n
      mark(catButtons, catButtons[n - 1])
      if (CATS.includes(flight.mode())) start(flight.mode())
    }),
  )
  $('catPick').append(...catButtons)
  mark(catButtons, catButtons[1])
  // The last two are for the living deck.
  const RATES = [0.1, 0.25, 0.5, 1, 2, 4, 8, 16]
  const rateButtons = RATES.map((r) =>
    button(r + '×', () => {
      audio.reset()
      app.rate = r
      flight.speed(r)
      mark(rateButtons, rateButtons[RATES.indexOf(r)])
    }),
  )
  $('rates').append(...rateButtons)
  for (const b of rateButtons.slice(6)) (b.dataset.far = 1), (b.hidden = true)
  mark(rateButtons, rateButtons[3])
  const gauges = ['airspeed kn', 'height m', 'g', 'pitch °'].map((name) => {
    const value = make('b', { textContent: '0' })
    $('gauges').append(
      make('div', {}, value, make('small', { textContent: name })),
    )
    return value
  })
  function summary() {
    const s = flight.solve(flight.mode()).sum,
      pass = flight.settings[flight.mode()].pass,
      plane = flight.guest() ? 'E-2D' : 'jet'
    if (flight.mode() === 'helo')
      return `Vertical take-off at ${(s.mass / 1000).toFixed(1)} t. Unfolding and rotor start are shown faster than in service.`
    if (flight.mode() === 'touch')
      return `Approach at 80 kn along the port side, hover over the spot, touchdown at ${(s.mass / 1000).toFixed(1)} t. Stopping the rotor and folding are shown faster than in service.`
    if (flight.mode() === 'hawk')
      return `Catapult ${flight.catapult()}: ${(s.endAir / 0.514444).toFixed(0)} kn airspeed needed at the end, ${s.peak.toFixed(1)} g peak, settles ${Math.max(0, -s.minZ).toFixed(1)} m below deck level off the edge.`
    if (flight.mode() === 'launch')
      return `Catapult ${flight.catapult()}: ${(s.endAir / 0.514444).toFixed(0)} kn airspeed needed at the end, ${s.peak.toFixed(1)} g peak, settles ${Math.max(0, -s.minZ).toFixed(1)} m below deck level off the edge.`
    if (s.wave != null) {
      const why = {
        low: 'too low',
        high: 'too high',
        lineup: 'too far off center',
        signal: 'your signal',
      }[s.why]
      return `Pass ${pass}: waved off, ${why}. Full power, the ${plane} goes around.`
    }
    if (s.bolter)
      return `Bolter: the hook passes all three wires and the ${plane} goes around. Touch down earlier to trap.`
    return `Pass ${pass}: catches wire ${s.wire + 1}. The arresting gear is tuned to stop it in ${s.stopRun.toFixed(0)} m, ${s.peak.toFixed(1)} g peak.`
  }
  function paintFlight() {
    const t = flight.time(),
      r = flight.readings()
    $('phase').textContent = flight.phase()
    $('stamp').textContent =
      (t - flight.begin()).toFixed(1) + ' / ' + (flight.duration() - flight.begin()).toFixed(1) + ' s'
    $('seek').value = t
    gauges[0].textContent = r.speed.toFixed(0)
    const tenth = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)
    gauges[1].textContent = tenth(r.height)
    gauges[2].textContent = tenth(r.g)
    gauges[3].textContent = tenth(r.pitch)
    const deg = flight.ball(),
      { wave, red } = flight.aid.state(),
      box = $('meatball')
    $('waveOff').disabled = !flight.canWave()
    box.className =
      (deg == null ? 'gone ' : deg < -0.56 ? 'low ' : '') + (wave ? 'off ' + (red ? 'red' : '') : '')
    box.lastElementChild.style.transform = `translateY(${-THREE.MathUtils.clamp(deg ?? 0, -0.85, 0.85) * 20.5}px)`
  }
  const modeButtons = () => [$('explore'), $('launch'), $('landing'), $('story'), $('live')]
  function stop() {
    if (app.live?.on) {
      director.release()
      audio.reset()
      audio.engine?.setVolume(0)
      app.endLive()
      if (app.rate > 4) rateButtons[3].click()
      conditions(shown)
      play()
      c.enabled = true
      $('ops').querySelector('footer').hidden = true
      cameraView($('camera').value)
      app.paintAll()
      return
    }
    if (app.story?.on) {
      director.release()
      audio.reset()
      audio.engine?.setVolume(0)
      app.story.stop()
      app.endStory()
      app.lockDeck(false)
      conditions(shown)
      play()
      c.enabled = true
      $('ops').querySelector('footer').hidden = true
      mark(modeButtons(), $('explore'))
      cameraView($('camera').value)
      app.paintAll()
      return
    }
    if (!flight.mode()) return
    director.release()
    audio.reset()
    flight.stop()
    play()
    app.cleared = new Set()
    $('catNote').hidden = true
    layout(app.original)
    c.enabled = true
    $('ops').querySelector('footer').hidden = true
    mark(modeButtons(), $('explore'))
    cameraView($('camera').value)
    app.paintAll()
  }
  function start(key, again) {
    if (app.story.on || app.live.on) stop()
    app.dropTow()
    if (app.parked.clear()) app.listOthers()
    $('otherNote').textContent = ''
    app.release()
    moved.clear()
    app.watch = null
    if (!flight.mode()) app.original = getDeck()
    app.tractors.reset(true)
    layout('flight', true)
    app.cleared = new Set()
    if (key === 'launch') app.cleared = obstructions(flight.settings.catapult)
    // The wings of the E-2D reach 12.3 m to each side.
    if (key === 'hawk') app.cleared = obstructions(flight.settings.catapult, 16.5)
    if (key === 'trap') app.cleared = stripClear(13.5)
    if (key === 'helo' || key === 'touch') app.cleared = padClear(flight.settings.helo.type)
    const count = app.cleared.size
    if (key === 'hawk' || key === 'trap') for (const s of same('E2D')) app.cleared.add(s)
    if (key === 'helo' || key === 'touch') for (const s of same(flight.settings.helo.type)) app.cleared.add(s)
    overrides()
    $('catNote').hidden = !CATS.includes(key) || !count
    $('catNote').textContent =
      `${count} parked aircraft removed to clear this catapult.`
    app.ended = false
    play()
    audio.reset()
    app.pending = true
    flight.aid.hand(false)
    flight.start(key, again)
    $('lso').hidden = !flight.trapping()
    // An upright phone shows the controls or the player, not both.
    if (cam.aspect < 0.8) app.fold(true)
    app.paintAll()
    conditions(key)
    choose(app.view === 'orbit' || (app.view === 'prop' && !flight.guest()) || (app.view === 'hook' && flight.vertical()) ? 'director' : app.view)
    mark(modeButtons(), $(LAND.includes(key) ? 'landing' : 'launch'))
    $('framing').querySelector('[value=prop]').hidden = !flight.guest()
    $('framing').querySelector('[value=hook]').hidden = flight.vertical()
    $('seek').min = flight.begin()
    $('seek').max = flight.duration()
    $('ops').querySelector('footer').hidden = false
    $('result').textContent = summary()
    chase()
    paintFlight()
    shadows.redraw()
  }
  function seek(x) {
    if (!flight.mode() || app.story.on || app.live.on) return
    audio.reset()
    app.pending = true
    flight.seek(x)
    app.ended = flight.ended()
    chase()
    paintFlight()
    shadows.redraw()
  }
  $('launch').onclick = () => start(takeoff())
  $('landing').onclick = () => start(landing())
  for (const key of ['orbit', 'side', 'follow'])
    $(key).onclick = () => choose(key)
  $('explore').onclick = stop
  $('again').onclick = () => start(flight.mode(), true)
  $('nextPass').onclick = () => {
    flight.settings[flight.mode()].pass++
    start(flight.mode())
  }
  // The same pass, flown differently from this moment on.
  $('waveOff').onclick = () => {
    if (!flight.canWave()) return
    flight.waveOff()
    $('seek').max = flight.duration()
    $('result').textContent = summary()
    chase()
    paintFlight()
  }
  $('seek').oninput = (e) => (app.live.on ? app.live.go(app.live.zero + +e.target.value) : scrub(+e.target.value))

  app.speed = (r) => rateButtons[RATES.indexOf(r)]?.click()
  Object.assign(app, { CATS, choosePlane, gauges, paintFlight, modeButtons, stop, start, seek })
}
