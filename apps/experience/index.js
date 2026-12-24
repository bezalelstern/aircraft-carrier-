import { cameras, lenses, shots } from './camera.js'
import { lens } from './lens.js'
import * as THREE from 'three'
import { registerExperience } from '../../Ocean/main.js'
import { layouts } from '../../Ocean/jets.js'
import placement from '../../Aircraft/Layout/Placement.json'
import { createJet, PARKED } from './jet.js'
import { createGround } from './ground.js'
import { createAudio } from './audio.js'
import { createMachinery } from './machinery.js'
import { createFlight } from './flight.js'
import { createTractors } from './tractors.js'
import { box, createObstacles, overlap } from './obstacles.js'
import { createTow } from './tow.js'
import { createAirwing } from './airwing.js'
import { createParked } from './parked.js'
import { createStory, SPOT, TRACTOR_ID } from './story.js'
import { createDeckCrew } from './crew.js'

const $ = (id) => document.getElementById(id),
  V = (...args) => new THREE.Vector3(...args),
  D = Math.PI / 180,
  { clamp } = THREE.MathUtils
const L1 = placement.active_in_B.L1
const mark = (buttons, on) => {
  for (const b of buttons) b.setAttribute('aria-pressed', b === on)
}
const make = (tag, attributes = {}, ...children) => {
  const e = Object.assign(document.createElement(tag), attributes)
  e.append(...children)
  return e
}
const button = (text, onclick, attributes = {}) =>
  make('button', { textContent: text, onclick, ...attributes })
// A labelled slider. format turns the value into the readout.
function slider(parent, label, { min, max, step, value, format }, input) {
  const range = make('input', { type: 'range', min, max, step, value }),
    out = make('output', { textContent: format(value) })
  range.setAttribute('aria-label', label)
  range.oninput = () => {
    out.textContent = format(+range.value)
    input(+range.value)
  }
  parent.append(make('label', { className: 'slide' }, label, range, out))
  return (v) => {
    range.value = v
    out.textContent = format(v)
  }
}
const percent = (v) => Math.round(v * 100) + '%'

registerExperience(async (api) => {
  const {
    model,
    cam,
    c,
    move,
    arrange,
    view: cameraView,
    stand,
    cameraTaken,
    shadows,
    deck: getDeck,
    play,
    fleet,
    squad,
    lights,
    gear,
    env,
  } = api
  const jet = await createJet(
      model,
      fleet.badge,
      [1, 2, 3, 4].map((n) => model.getObjectByName('JBD_' + n)),
    ),
    // How dark it is for a flame: some at sunset, all at night.
    flameNight = () => {
      const e = env()
      return Math.min(1, 0.5 * Math.max(e.dusk, 0.6 * e.storm) + 0.5 * e.night)
    },
    audio = createAudio($('audio')),
    airwing = await createAirwing({ model, squad, glow: jet.glow, beam: jet.beam })
  const onDeck = createGround(model)
  let dirtyRiders = true,
    machinery,
    flight
  machinery = createMachinery(model, move, (id) => {
    if (id.startsWith('lift_')) dirtyRiders = true
    shadows.redraw()
    paintDeck(id)
  })
  // The E-2D and MH-60 that fly. Each type is made once and hidden between flights.
  const NUMBER = { E2D: '600', MH60R: '701', MH60S: '613' },
    flyers = {}
  const crafts = (type) => {
    const f = (flyers[type] ??= airwing.craft(type, NUMBER[type]))
    f.here = () => (f.root.visible = true)
    f.away = () => (f.root.visible = false)
    return f
  }
  flight = createFlight({
    crafts,
    night: flameNight,
    lights,
    model, jet, machinery, audio, supported: onDeck })

  // arrange() raises deflector 2 for flight operations; keep the panel in step.
  function layout(name, flying) {
    arrange(name, flying)
    machinery.set('deflector_2', name === 'flight' ? 50 : 0)
    dirtyRiders = true
  }

  // ------------------------------------------------------------ lift footprints
  model.updateMatrixWorld(true)
  const inverse = model.matrixWorld.clone().invert()
  const lifts = Object.values(machinery.parts)
    .filter((p) => p.group === 'lifts')
    .map((p) => {
      const box = new THREE.Box3()
      p.node.traverse((o) => {
        if (!o.isMesh) return
        o.geometry.computeBoundingBox()
        box.union(
          o.geometry.boundingBox
            .clone()
            .applyMatrix4(inverse.clone().multiply(o.matrixWorld)),
        )
      })
      box.expandByScalar(-1)
      return { part: p, box }
    })
  // Height change of whatever stands at this point of the deck.
  const height = (x, z) => {
    for (const { part, box } of lifts)
      if (x > box.min.x && x < box.max.x && z > box.min.z && z < box.max.z)
        return -part.value
    return 0
  }

  // Shared between the parts that move on deck: obstacles, tow, busy()
  const links = {}
  // Ground for tractors: the deck, a lowered deflector, and any lift that is up.
  const supported = (x, z) =>
    onDeck(x, z) ||
    links.obstacles?.plate(x, z) ||
    lifts.some(
      ({ part, box }) =>
        part.value < 0.02 &&
        x > box.min.x - 1.2 &&
        x < box.max.x + 1.2 &&
        z > box.min.z - 1.2 &&
        z < box.max.z + 1.2,
    )

  // ------------------------------------------------------------ parked aircraft
  // The rigged jet stands in for one parked F/A-18F while it is under control.
  const manual = { spot: null, at: null, values: {}, target: {}, lights: false, groups: [1, 1, 1], indexer: null }
  let cleared = new Set(),
    shownJets = new Map()
  // Aircraft that were towed away from their spot: spot -> {x, z, heading in degrees}
  const moved = new Map()
  let parked = null // E-2D and MH-60 under control
  function overrides() {
    const jets = new Map(),
      wing = new Map()
    for (const [map, rows] of [
      [jets, fleet.rows()],
      [wing, squad.rows()],
    ])
      for (const r of rows)
        map.set(r.spot, {
          hidden:
            cleared.has(r.spot) ||
            (map === jets ? r.spot === manual.spot : !!parked?.get(r.spot)),
          dy: height(r.at.x, r.at.z),
          pose: map === jets ? moved.get(r.spot) : undefined,
        })
    shownJets = jets
    fleet.override(jets)
    squad.override(wing)
    shadows.redraw()
  }
  // Parked aircraft that stand in the way of a launch from catapult n.
  function obstructions(n, half = 12) {
    const track = flight.catapults[n],
      end = track.end + 8,
      c0 = Math.cos(track.a),
      s0 = Math.sin(track.a),
      found = new Set()
    for (const r of [...fleet.rows(), ...squad.rows()]) {
      const dx = r.at.x - track.p.x,
        dz = r.at.z - track.p.z,
        along = dx * c0 - dz * s0,
        across = dx * s0 + dz * c0
      if (along > -12 && along < end && Math.abs(across) < half) found.add(r.spot)
    }
    return found
  }

  // What stands where an MH-60 starts and leaves the deck, and the parked aircraft with
  // the number of the one that flies.
  function padClear(type) {
    const { p, a } = flight.pad(type),
      way = [box(p.x, p.z, a, -14, 11, 10.5), box(p.x, p.z, a, -14, 60, 9.5)],
      found = new Set()
    // It slides to port before it goes, so the second rectangle starts beside the spot.
    way[1].x -= Math.sin(a) * 14
    way[1].z -= Math.cos(a) * 14
    for (const o of links.obstacles.around({ part: 'high' }))
      if (o.spot && o.boxes.some((x) => way.some((y) => overlap(x, y)))) found.add(o.spot)
    return found
  }
  const same = (type) => squad.rows().filter((r) => r.type === type && r.number === NUMBER[type]).map((r) => r.spot)

  // ------------------------------------------------------------ camera
  let watch = null // () => ship position that the free camera keeps in view
  const last = V()
  function lookAt(point, heading, distance, lift = 0.32) {
    const narrow = clamp(1.25 / cam.aspect, 1, 1.9),
      d = distance * narrow,
      a = heading + 38 * D,
      // Points are given in the model's coordinates; the camera stands in the ship's.
      target = point.clone().add(model.position)
    target.y += 1.6
    // On an upright phone the panel covers the lower half, so aim below the subject.
    if (cam.aspect < 0.8) target.y -= d * 0.13
    stand(
      target.clone().add(V(Math.cos(a) * d, d * lift, -Math.sin(a) * d)),
      target,
      40,
    )
  }
  function focus(point, heading, distance, lift) {
    watch = null
    cameraTaken()
    lookAt(point(), heading, distance, lift)
  }
  function follow(point, heading, distance) {
    focus(point, heading, distance, 0.5)
    watch = point
    last.copy(point())
  }

  // ------------------------------------------------------------ flight panel
  const director = cameras({
    cam,
    c,
    model,
    subject: () => flight.subject(),
    pad: () => flight.pad(),
    canvas: api.renderer.domElement,
    tug: () => tractors.list.find((t) => t.id === TRACTOR_ID),
    person: (id) => links.people?.spot(id),
  })
  const grade = lens(api.renderer)
  let quality = innerWidth < 720 ? 'mobile' : 'cinema',
    capture = false,
    store = null,
    pending = false
  window.claude?.use?.('downloads').then((d) => (store = d))
  let view = 'director',
    original = getDeck(),
    rate = 1,
    ended = false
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
  }
  let shown = 'launch'
  // The modes that use a catapult.
  const CATS = ['launch', 'hawk']
  // Which aircraft the launch button starts.
  const FLEET = { F18F: 'F/A-18F', E2D: 'E-2D', MH60R: 'MH-60R', MH60S: 'MH-60S' }
  let pick = 'F18F'
  const takeoff = () => ({ F18F: 'launch', E2D: 'hawk' })[pick] || 'helo'
  const pickButtons = Object.entries(FLEET).map(([type, name]) =>
    button(name, () => {
      const flying = flight.mode()
      choosePlane(type)
      if (flying) start(takeoff())
    }),
  )
  $('plane').append(...pickButtons)
  function choosePlane(type) {
    pick = type
    mark(pickButtons, pickButtons[Object.keys(FLEET).indexOf(type)])
    if (type.startsWith('MH60')) flight.settings.helo.type = type
    $('launch').textContent = type.startsWith('MH60') ? 'Take off' : 'Launch'
    $('landing').disabled = type !== 'F18F'
    $('landing').title = type === 'F18F' ? '' : 'Only the F/A-18F lands so far'
    conditions(takeoff())
  }
  function conditions(key) {
    shown = key
    const box = $('conditions')
    box.textContent = ''
    $('condTitle').textContent =
      { launch: 'Launch', hawk: 'Launch', helo: 'Take-off', landing: 'Landing' }[key] + ' conditions'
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
  const RATES = [0.1, 0.25, 0.5, 1, 2, 4]
  const rateButtons = RATES.map((r) =>
    button(r + '×', () => {
      audio.reset()
      rate = r
      flight.speed(r)
      mark(rateButtons, rateButtons[RATES.indexOf(r)])
    }),
  )
  $('rates').append(...rateButtons)
  mark(rateButtons, rateButtons[3])
  const gauges = ['airspeed kn', 'height m', 'g', 'pitch °'].map((name) => {
    const value = make('b', { textContent: '0' })
    $('gauges').append(
      make('div', {}, value, make('small', { textContent: name })),
    )
    return value
  })
  function summary() {
    const s = flight.solve(flight.mode()).sum
    if (flight.mode() === 'helo')
      return `Vertical take-off at ${(s.mass / 1000).toFixed(1)} t. Unfolding and rotor start are shown faster than in service.`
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
      return `Pass ${flight.settings.landing.pass}: waved off, ${why}. Full power, the jet goes around.`
    }
    if (s.bolter)
      return `Bolter: the hook passes all three wires and the jet goes around. Touch down earlier to trap.`
    return `Pass ${flight.settings.landing.pass}: catches wire ${s.wire + 1}. The arresting gear is tuned to stop it in ${s.stopRun.toFixed(0)} m, ${s.peak.toFixed(1)} g peak.`
  }
  // What the seconds of a part of the story mean to the viewer.
  const STEPS = [
    ['Tow out', 'parked', 'hooking', 'towed', 'unhooking'],
    ['Start', 'starting'],
    ['Taxi', 'taxi_out', 'spreading'],
    ['Launch', 'launching'],
    ['Circuit', 'circuit', 'go_around'],
    ['Land', 'landing'],
    ['Clear', 'taxi_in', 'stopping'],
    ['Park', 'waiting', 'pushed'],
  ]
  $('storySteps').append(...STEPS.map(([name]) => make('li', { textContent: name })))
  let painted = ''
  function paintStory() {
    const s = story.state(),
      state = ['hooking', 'unhooking'].includes(s.state) && s.sent === 'meet' ? 'pushed' : s.state,
      t = Math.floor(s.clock),
      stamp = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
    if (painted !== stamp + s.state + s.why + s.fault) {
      painted = stamp + s.state + s.why + s.fault
      STEPS.forEach(([, ...states], i) => {
        const li = $('storySteps').children[i]
        if (states.includes(state)) li.setAttribute('aria-current', 'step')
        else li.removeAttribute('aria-current')
      })
      $('phase').textContent = s.text
      $('stamp').textContent = `Round ${s.cycle} · ${stamp}`
      $('storyNote').textContent = s.fault
        ? 'Stopped: ' + s.fault
        : s.why
          ? 'Waiting: ' + s.why + '.'
          : s.note
            ? s.note + '.'
          : `Landing area ${s.strip === 'clear' ? 'clear' : 'foul'}. ${s.landed} ${s.landed === 1 ? 'landing' : 'landings'} so far.`
    }
    const r = flight.mode() ? flight.readings() : { speed: 0, height: 0, g: 0, pitch: 0 },
      tenth = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)
    gauges[0].textContent = r.speed.toFixed(0)
    gauges[1].textContent = tenth(r.height)
    gauges[2].textContent = tenth(r.g)
    gauges[3].textContent = tenth(r.pitch)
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
    box.lastElementChild.style.transform = `translateY(${-THREE.MathUtils.clamp(deg ?? 0, -0.85, 0.85) * 16}px)`
  }
  function chase() {
    if (story?.on) {
      const s = story.state(),
        shot = view === 'director' ? story.shot() : view,
        clip = ['launch', 'landing'].includes(flight.mode())
      director.aim(
        shot,
        clip ? flight.time() : s.clock,
        clip ? flight.mode() : 'landing',
        clip ? flight.solve(flight.mode()).sum : { td: -99, t0: -99 },
        quality,
      )
      $('now').textContent = lenses[director.active] || shots[director.active] || 'Free orbit'
      return
    }
    if (!flight.mode()) return
    director.aim(
      view,
      flight.time(),
      flight.mode(),
      flight.solve(flight.mode()).sum,
      quality,
    )
    flight.guest()?.seated(director.active === 'pilot')
    $('now').textContent = lenses[director.active] || 'Free orbit'
  }
  function choose(key) {
    director.release()
    view = key
    $('framing').value = key
    c.enabled = !(flight.mode() || story?.on) || view === 'orbit'
    mark(['follow', 'pilot', 'side', 'orbit', 'director'].map($), $(key))
    chase()
  }
  // Slow motion shows single blades.
  for (const [key, label] of Object.entries({
    director: 'Auto edit',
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
  $('quality').value = quality
  $('quality').onchange = (e) => (quality = e.target.value)
  $('photo').onclick = $('still').onclick = () => (capture = true)
  let saved
  $('saveLens').onclick = () => {
    saved = {
      key: flight.mode() || story.on ? view : null,
      pos: cam.position.toArray(),
      target: c.target.toArray(),
      fov: cam.fov,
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
    if ((flight.mode() || story.on) && saved.key && saved.key !== 'orbit') choose(saved.key)
    else {
      watch = null
      choose('orbit')
      cameraView('Hero')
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
    seek(x)
  }
  function frameStep(n) {
    if (flight.mode() && !story.on) scrub((Math.round(flight.time() * 30) + n) / 30)
  }
  $('backFrame').onclick = () => frameStep(-1)
  $('nextFrame').onclick = () => frameStep(1)
  addEventListener('keydown', (e) => {
    if (e.target.matches('input,select,button') || e.ctrlKey || e.metaKey)
      return
    if (e.key === 'p') capture = true
    if (!flight.mode() && !story.on) return
    if (e.key === ' ') {
      e.preventDefault()
      $('pause').click()
    }
    if (e.key === ',') frameStep(-1)
    if (e.key === '.') frameStep(1)
    if (e.key === 'd') choose('director')
    if (e.key === 'c') choose('pilot')
  })
  const modeButtons = () => [$('explore'), $('launch'), $('landing'), $('story')]
  // The viewer only watches the story. Controls that would change the deck rest.
  function lockDeck(on) {
    for (const s of $('panels').querySelectorAll('[data-tab]'))
      if (['Jet', 'Deck', 'Tractors'].includes(s.dataset.tab)) s.inert = on
    $('storyPanel').hidden = !on
    $('lso').hidden = true
    $('story').textContent = on ? 'Stop the deck story' : 'Play the deck story'
    // An upright phone needs its height for the picture.
    if (on && cam.aspect < 0.8) fold(true)
    for (const id of ['seek', 'backFrame', 'nextFrame', 'again', 'result', 'launchSetup', 'condTitle', 'conditions']) $(id).hidden = on
  }
  function playStory() {
    stop()
    dropTow()
    if (parked.clear()) listOthers()
    release()
    moved.clear()
    watch = null
    original = getDeck()
    tractors.reset(true)
    for (const p of Object.values(machinery.parts)) {
      machinery.cancel(p.id)
      if (p.group === 'lifts' || p.id === 'barricade' || p.type === 'wire') machinery.set(p.id, 0)
    }
    for (const n of [1, 2, 3, 4]) machinery.halt(n)
    tractors.ride(height)
    // The flying layout, without the two aircraft at catapult 2.
    layout('flight', true)
    for (const n of [1, 2, 3, 4]) {
      machinery.set('deflector_' + n, 0)
      machinery.set('shuttle_' + n, 0)
    }
    cleared = new Set(['L2'])
    manual.spot = SPOT
    jet.number(fleet.rows().find((r) => r.spot === SPOT).modex)
    jet.root.visible = true
    audio.reset()
    ended = false
    settings = structuredClone(flight.settings)
    Object.assign(flight.settings, { catapult: 2, launch: { mass: 26000, wind: 25 }, landing: { mass: 19500, wind: 25, aim: 0, off: 0, rough: 0.3, pass: 1, waveAt: null } })
    overrides()
    const why = story.start()
    sea = api.time()
    lockDeck(!why)
    $('storyNote').textContent = why
    if (why) {
      $('storyPanel').hidden = false
      story.stop()
      endStory()
      return
    }
    play()
    pending = true
    painted = ''
    mark(modeButtons(), $('story'))
    $('ops').querySelector('footer').hidden = false
    choose(view === 'orbit' ? 'director' : view)
    paintAll()
    paintStory()
    chase()
    shadows.redraw()
  }
  let settings = null,
    sea = 0
  function endStory() {
    Object.assign(flight.settings, settings)
    manual.spot = null
    moved.clear()
    cleared = new Set()
    jet.root.visible = false
    layout(original)
    overrides()
  }
  $('story').onclick = () => (story.on ? stop() : playStory())
  function stop() {
    if (story?.on) {
      director.release()
      audio.reset()
      audio.engine?.setVolume(0)
      story.stop()
      endStory()
      lockDeck(false)
      conditions(shown)
      play()
      c.enabled = true
      $('ops').querySelector('footer').hidden = true
      mark(modeButtons(), $('explore'))
      cameraView($('camera').value)
      paintAll()
      return
    }
    if (!flight.mode()) return
    director.release()
    audio.reset()
    flight.stop()
    play()
    cleared = new Set()
    $('catNote').hidden = true
    layout(original)
    c.enabled = true
    $('ops').querySelector('footer').hidden = true
    mark(modeButtons(), $('explore'))
    cameraView($('camera').value)
    paintAll()
  }
  function start(key, again) {
    if (story.on) stop()
    dropTow()
    if (parked.clear()) listOthers()
    $('otherNote').textContent = ''
    release()
    moved.clear()
    watch = null
    if (!flight.mode()) original = getDeck()
    tractors.reset(true)
    layout('flight', true)
    cleared = new Set()
    if (key === 'launch') cleared = obstructions(flight.settings.catapult)
    // The wings of the E-2D reach 12.3 m to each side.
    if (key === 'hawk') cleared = obstructions(flight.settings.catapult, 16.5)
    if (key === 'helo') cleared = padClear(flight.settings.helo.type)
    const count = cleared.size
    if (key === 'hawk') for (const s of same('E2D')) cleared.add(s)
    if (key === 'helo') for (const s of same(flight.settings.helo.type)) cleared.add(s)
    overrides()
    $('catNote').hidden = !CATS.includes(key) || !count
    $('catNote').textContent =
      `${count} parked aircraft removed to clear this catapult.`
    ended = false
    play()
    audio.reset()
    pending = true
    flight.aid.hand(false)
    flight.start(key, again)
    $('lso').hidden = key !== 'landing'
    paintAll()
    conditions(key)
    choose(view === 'orbit' || (view === 'prop' && !flight.guest()) ? 'director' : view)
    mark(modeButtons(), $(key === 'landing' ? key : 'launch'))
    $('framing').querySelector('[value=prop]').hidden = !flight.guest()
    $('seek').min = flight.begin()
    $('seek').max = flight.duration()
    $('ops').querySelector('footer').hidden = false
    $('result').textContent = summary()
    chase()
    paintFlight()
    shadows.redraw()
  }
  function seek(x) {
    if (!flight.mode() || story.on) return
    audio.reset()
    pending = true
    flight.seek(x)
    ended = flight.ended()
    chase()
    paintFlight()
    shadows.redraw()
  }
  $('launch').onclick = () => start(takeoff())
  $('landing').onclick = () => start('landing')
  for (const key of ['orbit', 'side', 'follow'])
    $(key).onclick = () => choose(key)
  $('explore').onclick = stop
  $('again').onclick = () => start(flight.mode(), true)
  $('nextPass').onclick = () => {
    flight.settings.landing.pass++
    start('landing')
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
  $('seek').oninput = (e) => scrub(+e.target.value)

  // ------------------------------------------------------------ jet panel
  // name, label, limits, seconds for the full travel
  const CONTROLS = [
    ['Airframe'],
    ['wing_fold', 'Wing fold', 0, 1, 8],
    ['canopy', 'Canopy', 0, 1, 4],
    ['hook', 'Tail hook', 0, 1, 2],
    ['launch_bar', 'Launch bar', 0, 1, 1],
    ['gear', 'Gear retract', 0, 1, 6],
    ['Flight controls'],
    ['flaps', 'Flaps', 0, 1, 3],
    ['pitch', 'Pitch', -1, 1, 0.5],
    ['roll', 'Roll', -1, 1, 0.5],
    ['rudder', 'Rudder', -1, 1, 0.5],
    ['steer', 'Nose wheel', -1, 1, 0.8],
    ['Struts and engines'],
    ['main_compress', 'Main struts', 0, 1, 1.5],
    ['nose_compress', 'Nose strut', 0, 1, 1.5],
    ['throttle', 'Throttle', 0, 1, 1.5],
    ['ab', 'Afterburner', 0, 1, 0.8],
  ]
  const rest = Object.fromEntries(
    CONTROLS.filter((x) => x[1]).map((x) => [x[0], PARKED[x[0]] || 0]),
  )
  const dials = {}
  for (const [name, label, min, max] of CONTROLS) {
    if (!label) {
      $('jetSliders').append(make('h2', { textContent: name }))
      continue
    }
    dials[name] = slider(
      $('jetSliders'),
      label,
      {
        min,
        max,
        step: 0.01,
        value: rest[name],
        format: min < 0 ? (v) => (v > 0 ? '+' : '') + v.toFixed(2) : percent,
      },
      (v) => {
        manual.target[name] = v
        // The afterburner lights only at full military power.
        if (name === 'ab' && v > 0) target({ throttle: 1 })
        if (name === 'throttle' && v < 1) target({ ab: 0 })
      },
    )
  }
  function target(values) {
    Object.assign(manual.target, values)
    for (const k in values) dials[k](values[k])
  }
  const presets = {
    Parked: rest,
    'Ready to launch': {
      ...rest,
      wing_fold: 0,
      flaps: 0.62,
      launch_bar: 1,
    },
    Recovery: { ...rest, wing_fold: 0, flaps: 1, hook: 1 },
    'Pilot boarding': { ...rest, canopy: 1 },
  }
  $('presets').append(
    ...Object.entries(presets).map(([name, p]) =>
      button(name, () => target(p)),
    ),
  )
  // Parked F/A-18F of the current deck layout. The catapult 2 position is always there.
  function spots() {
    const rows = fleet
      .rows()
      .map((r) => ({
        spot: r.spot,
        modex: r.modex,
        x: r.at.x,
        z: r.at.z,
        heading: r.heading * D,
        spread: r.spread,
      }))
    if (!rows.some((r) => r.spot === 'L1'))
      rows.push({
      spot: 'L1',
      modex: L1.modex,
      x: L1.x,
      z: -L1.y,
      heading: L1.heading * D,
      spread: true,
    })
    return rows
  }
  const spotLabel = (s) =>
    s.spot === 'L1'
      ? 'Catapult 2 position'
      : `Aircraft ${s.modex} · spot ${s.spot}`
  function listSpots() {
    const select = $('jetSpot'),
      keep = select.value
    select.replaceChildren(
      ...spots().map((s) => new Option(spotLabel(s), s.spot)),
    )
    if ([...select.options].some((o) => o.value === keep)) select.value = keep
  }
  const chosen = () => spots().find((s) => s.spot === $('jetSpot').value)
  const deckPoint = (x, z) => () => V(x, 20 + height(x, z), z)
  // Put the rigged model in the place of a parked aircraft.
  function swap(s) {
    Object.assign(manual, { spot: s.spot, at: s })
    manual.values = { ...rest, wing_fold: s.spread ? 0 : 1 }
    manual.target = {}
    target(manual.values)
    jet.number(s.modex)
    jet.root.visible = true
    jet.root.quaternion.identity()
    overrides()
    poseManual(0)
  }
  function take() {
    stop()
    const s = chosen()
    // An aircraft on the tow bar already is the rigged model.
    if (towed(s.spot)) manual.open = true
    else {
      dropTow()
      manual.open = true
      swap(s)
    }
    $('jetControls').hidden = false
    $('jetTake').textContent = 'Release'
    $('jetNote').hidden = false
    $('jetNote').textContent =
      'The detailed model stands in for this aircraft. Sliders move it without collision checks.'
    if (!towed(s.spot)) focus(deckPoint(s.x, s.z), s.heading, 27)
  }
  function release() {
    manual.open = false
    manual.lights = manual.taxi = false
    manual.indexer = null
    $('jetIndexer').value = ''
    $('jetLights').setAttribute('aria-pressed', false)
    $('jetTaxi').setAttribute('aria-pressed', false)
    $('jetControls').hidden = $('jetNote').hidden = true
    $('jetTake').textContent = 'Take control'
    if (!manual.spot || towed(manual.spot)) return
    manual.spot = null
    jet.root.visible = false
    audio.engine?.setVolume(0)
    overrides()
  }
  $('jetTake').onclick = () => (manual.open ? release() : take())
  $('jetSpot').onchange = () => {
    if (manual.open) {
      release()
      take()
    }
  }
  $('jetLook').onclick = () => {
    const s = chosen()
    focus(deckPoint(s.x, s.z), s.heading, 27)
  }
  // The three light circuits, used while the exterior lights are on.
  const groupButtons = ['Position', 'Formation', 'Strobe'].map((name, i) => {
    const b = button(name, () => {
      manual.groups[i] = 1 - manual.groups[i]
      b.setAttribute('aria-pressed', !!manual.groups[i])
    })
    b.setAttribute('aria-pressed', true)
    return b
  })
  $('jetGroups').append(...groupButtons)
  $('jetIndexer').onchange = (e) => (manual.indexer = e.target.value || null)
  $('jetLights').onclick = () => {
    manual.lights = !manual.lights
    $('jetLights').setAttribute('aria-pressed', manual.lights)
  }
  $('jetTaxi').onclick = () => {
    manual.taxi = !manual.taxi
    $('jetTaxi').setAttribute('aria-pressed', manual.taxi)
  }
  let clock = 0
  function poseManual(dt) {
    const v = manual.values,
      s = manual.at
    let moving = false
    for (const [name, label, min, max, seconds] of CONTROLS) {
      if (!label || !(name in manual.target)) continue
      const step = ((max - min) / seconds) * dt,
        next = v[name] + clamp(manual.target[name] - v[name], -step, step)
      if (next !== v[name]) moving = true
      v[name] = next
    }
    clock += dt
    const load = towed(manual.spot)
    if (load) {
      // Nose wheels follow the bar.
      v.steer = manual.target.steer = clamp(tow.steer() / (75 * D), -1, 1)
      dials.steer(v.steer)
    }
    jet.root.position.set(s.x, 20.02 + height(s.x, s.z), s.z)
    jet.root.rotation.set(0, s.heading, 0)
    jet.pose(load ? { ...v, roll_m: load.roll, roll_nose: load.nose } : v)
    // The light-off flash: strong at first, gone after half a second.
    manual.kick = v.ab > 0.004 ? (manual.kick ?? 1) * Math.exp(-dt / 0.2) : undefined
    const engine = { ab: v.ab, throttle: v.throttle, kick: manual.kick || 0 }
    jet.engines([engine, engine], clock, flameNight())
    // A towed aircraft keeps the lights that it had while parked.
    const sky = env()
    jet.light(
      manual.lights ? 1 : load ? sky.glow : 0,
      v.wing_fold < 0.5,
      sky,
      cam.fov,
      clock,
      manual.lights,
      manual.lights ? manual.groups : undefined,
    )
    jet.root.updateWorldMatrix(true, true)
    if (moving) shadows.redraw()
    return moving
  }
  function hearManual(paused, v = manual.values, running = v.throttle > 0.01 || v.ab > 0.01) {
    if (!audio.on || !audio.engine) return
    audio.engine.setVolume(running && !paused ? 0.52 : 0)
    const p = V(-6, 2.1, 0)
        .applyMatrix4(jet.root.matrixWorld)
        .sub(cam.position),
      dist = p.length(),
      E = { dry: Math.max(v.throttle ** 0.55, 0.3), ab: v.ab }
    audio.engine.update(
      {
        engines: [E, E],
        dist,
        angle:
          Math.acos(
            clamp(
              -p.dot(V(-1, 0, 0).transformDirection(jet.root.matrixWorld)) /
                Math.max(dist, 0.01),
              -1,
              1,
            ),
          ) / D,
        pan:
          p.dot(V(1, 0, 0).applyQuaternion(cam.quaternion)) / Math.max(dist, 4),
        air: false,
        front: 0.42,
      },
      audio.ctx.currentTime,
    )
  }
  // Clear places for spread Hawkeye wings: along the landing area.
  const openDeck = () => {
    const t = flight.recovery
    return [70, 45, 95, 20, 120, 145].map((s) => {
      const p = V(s, 0, 0).applyAxisAngle(V(0, 1, 0), t.a).add(t.p)
      return { x: p.x, z: p.z, heading: t.a }
    })
  }
  const isHelo = (r) => r.type !== 'E2D'
  const lookOther = (r) => {
    const h = parked.get(r.spot),
      at = h?.at || { x: r.at.x, z: r.at.z, heading: r.heading * D }
    focus(deckPoint(at.x, at.z), at.heading, h && !isHelo(r) ? 40 : r.type === 'E2D' ? 34 : 25)
  }
  // Do something with a parked E-2D or MH-60. act returns false when there is no room.
  function handle(r, act) {
    stop()
    const h = parked.take(r),
      done = act(h) !== false,
      span = isHelo(r) ? 'a rotor 16.4 m wide' : 'wings 24.6 m wide'
    $('otherNote').textContent = !done
      ? `No open deck for ${span}. Lower the barricade, or clear the landing area.`
      : h.moved && !h.wanted
        ? 'There is no room between the parked aircraft, so it stands in the landing area. It goes back when it is folded and released.'
        : ''
    overrides()
    listOthers()
    return h
  }
  function openOther(r) {
    const h = parked.get(r.spot)
    if (h?.open) {
      // Closing puts it back as it was parked.
      parked.release(r.spot)
      $('otherNote').textContent = ''
      overrides()
      return listOthers()
    }
    release()
    for (const o of parked.list()) o.open = o.taxi = false
    handle(r, (x) => void (x.open = true))
    lookOther(r)
  }
  const SURFACES = [
    ['flaps', 'Flaps', 0, 1],
    ['roll', 'Ailerons', -1, 1],
    ['rudder', 'Rudders', -1, 1],
    ['launch_bar', 'Launch bar', 0, 1],
    ['gear', 'Gear retract', 0, 1],
  ]
  function listOthers() {
    const card = (r) => {
      const h = parked.get(r.spot),
        what = isHelo(r) ? 'rotor' : 'wings',
        spread = h ? !h.wanted : r.kind.endsWith('_spread'),
        toggle = (name, on, run) => {
          const b = button(name, run)
          b.setAttribute('aria-pressed', !!on)
          return b
        },
        box = make(
          'div',
          { className: 'card' },
          make(
            'div',
            { className: 'row' },
            make('span', { textContent: `${r.type === 'E2D' ? 'E-2D' : 'MH-60' + r.type.at(-1)} ${r.number}` }),
            button('Look', () => lookOther(r)),
            button(h?.open ? 'Release' : 'Control', () => openOther(r)),
          ),
          make(
            'div',
            { className: 'row' },
            button((spread ? 'Fold ' : 'Spread ') + what, () => {
              const x = handle(r, (o) => parked.fold(o, spread ? 1 : 0, openDeck()))
              if (!x.wanted) lookOther(r)
            }, { className: 'go' }),
            button(h?.engines ? 'Stop engines' : 'Start engines', () => handle(r, (o) => parked.engines(o, !o.engines, openDeck()))),
          ),
        )
      if (!h?.open) return box
      box.append(
        make(
          'div',
          { className: 'row' },
          toggle('Exterior lights', h.lights, () => handle(r, (o) => void (o.lights = !o.lights))),
          toggle(isHelo(r) ? 'Landing light' : 'Taxi light', h.taxi, () => handle(r, (o) => void (o.taxi = !o.taxi))),
        ),
      )
      if (!isHelo(r))
        for (const [name, label, min, max] of SURFACES)
          slider(
            box,
            label,
            { min, max, step: 0.01, value: h.target[name] || 0, format: min < 0 ? (v) => (v > 0 ? '+' : '') + v.toFixed(2) : percent },
            (v) => (h.target[name] = v),
          )
      return box
    }
    $('others').replaceChildren(...squad.rows().map(card))
    if (!$('others').children.length)
      $('others').append(
        make('small', { textContent: 'None on deck in this layout.' }),
      )
  }
  // Propellers and rotors that turn on deck. The nearest one is heard.
  function hearParked(paused) {
    if (!audio.on || !audio.engine) return
    const running = parked.list().filter((h) => h.spool > 0.01)
    if (!running.length || paused) return audio.rotor.hush()
    const p = V(),
      dist = (h) => h.craft.root.getWorldPosition(p).distanceTo(cam.position),
      h = running.sort((a, b) => dist(a) - dist(b))[0],
      d = dist(h)
    p.sub(cam.position)
    audio.engine.setVolume(0.52)
    if (!manual.spot || manual.values.throttle < 0.01) audio.engine.update({ engines: [{ dry: 0, ab: 0 }, { dry: 0, ab: 0 }], dist: 1e7, angle: 90, pan: 0, air: false, front: 0.42 }, audio.ctx.currentTime)
    audio.rotor.update({
      kind: isHelo(h) ? 'rotor' : 'propeller',
      spool: h.spool,
      load: 0.12,
      dist: d,
      pan: p.dot(V(1, 0, 0).applyQuaternion(cam.quaternion)) / Math.max(d, 4),
      inside: false,
    })
  }

  // Everything on deck that makes a sound by itself, once per frame.
  const STANDBY = ['T1', 'T6'], // tractors that wait with a running engine during flight operations
    lastTug = new Map(),
    ear = { cam: V(), right: V(), ahead: V(), turn: new THREE.Quaternion() }
  function hearDeck(dt, paused) {
    if (!audio.on || !audio.world) return
    model.updateWorldMatrix(true, false)
    model.worldToLocal(ear.cam.copy(cam.position))
    model.getWorldQuaternion(ear.turn).invert().multiply(cam.quaternion)
    ear.right.set(1, 0, 0).applyQuaternion(ear.turn)
    ear.ahead.set(0, 0, -1).applyQuaternion(ear.turn)
    const s = story.on ? story.state() : null,
      ops = getDeck() === 'flight',
      pulling = s ? (['towed', 'pushed'].includes(s.state) ? 'T1' : null) : tow.load()?.tractor?.name,
      driven = tractors.current()
    audio.world.frame({
      cam: ear.cam,
      right: ear.right,
      ahead: ear.ahead,
      dt,
      paused,
      rate,
      inside: !!flight.mode() && director.active === 'pilot',
      over: audio.over(),
      speed: +$('speed').value * 0.514,
      storm: env().storm,
      // The two aircraft that wait at catapult 2 with flashing lights have running engines.
      jets: fleet
        .rows()
        .filter((r) => r.active && !shownJets.get(r.spot)?.hidden)
        .map((r) => ({ id: r.spot, x: r.at.x, y: r.at.y, z: r.at.z, heading: r.heading * D })),
      tractors: tractors.list.map((t) => {
        const at = lastTug.get(t.id) || { x: t.x, z: t.z, v: 0 },
          v = dt > 0 ? Math.min(12, Math.hypot(t.x - at.x, t.z - at.z) / dt) : at.v
        lastTug.set(t.id, { x: t.x, z: t.z, v })
        const works = t === driven || !!t.route || v > 0.02 || t.name === pulling
        return { id: t.id, x: t.x, y: t.dy, z: t.z, v, on: works || (ops && STANDBY.includes(t.name)), pull: t.name === pulling }
      }),
      starting: s && s.engines > 0 && s.engines < 1 && s.state === 'starting' ? { x: s.at.x - 2, z: s.at.z + 6, spool: s.engines } : null,
      people: people.places(),
    })
  }

  // ------------------------------------------------------------ deck panel
  const rows = {}
  const title = (s) => s.replace(/^./, (x) => x.toUpperCase())
  for (const { part } of lifts) {
    const name = title(part.id.replace('lift_', '').replace('_', ' ')),
      status = make('small'),
      meter = make('meter', { min: 0, max: part.max }),
      act = button('Lower', () => {
        const down = part.run
          ? part.run.to > part.run.from
          : part.value > part.max / 2
        show()
        machinery.go(part.id, down ? 0 : part.max)
      }),
      show = () =>
        focus(
          () => V(part.rest.x, 18, part.rest.z),
          part.rest.z > 0 ? -Math.PI / 2 : Math.PI / 2,
          52,
          0.75,
        )
    $('lifts').append(
      make(
        'div',
        { className: 'card' },
        make(
          'div',
          { className: 'row' },
          make('span', {}, name, status),
          button('Look', show),
          act,
        ),
        meter,
      ),
    )
    rows[part.id] = () => {
      meter.value = part.value
      status.textContent =
        part.value < 0.01
          ? 'At flight deck'
          : part.value > part.max - 0.01
            ? 'At hangar deck'
            : part.value.toFixed(1) + ' m down'
      const down = part.run
        ? part.run.to > part.run.from
        : part.value > part.max / 2
      act.textContent = down ? 'Raise' : 'Lower'
    }
  }
  $('liftsDown').onclick = () => {
    for (const { part } of lifts) machinery.go(part.id, part.max)
  }
  $('liftsUp').onclick = () => {
    for (const { part } of lifts) machinery.go(part.id, 0)
  }
  for (const n of [1, 2, 3, 4]) {
    const deflector = machinery.parts['deflector_' + n],
      shuttle = machinery.parts['shuttle_' + n],
      status = make('small'),
      look = () => {
        const t = flight.catapults[n]
        focus(
          () =>
            V(20, 20, 0)
              .applyAxisAngle(V(0, 1, 0), t.a)
              .add(t.p)
              .setY(20),
          t.a,
          48,
          0.55,
        )
      },
      raise = button('Raise JBD', () => {
        look()
        machinery.go(deflector.id, deflector.value > 25 ? 0 : deflector.max)
      }),
      fire = button(
        'Shoot',
        () => {
          look()
          machinery.shoot(n)
          paintDeck(shuttle.id)
        },
        { className: 'go' },
      )
    $('cats').append(
      make(
        'div',
        { className: 'card' },
        make(
          'div',
          { className: 'row' },
          make('span', {}, 'Catapult ' + n, status),
          raise,
          fire,
        ),
      ),
    )
    rows[deflector.id] = rows[shuttle.id] = () => {
      const flying = CATS.includes(flight?.mode()) && flight.catapult() === n,
        busy = machinery.shooting(n)
      raise.disabled = fire.disabled = flying || busy
      raise.textContent = deflector.value > 25 ? 'Lower JBD' : 'Raise JBD'
      status.textContent = flying
        ? 'In use by the launch'
        : shuttle.value > 0.1
          ? `Shuttle at ${shuttle.value.toFixed(0)} m`
          : deflector.value < 0.5
            ? 'Deflector down'
            : `Deflector ${deflector.value.toFixed(0)}°`
    }
  }
  // Barricade and arresting wires
  const landingLook = (s, distance) => () => {
    const t = flight.recovery
    focus(
      () => V(s, 20, 0).applyAxisAngle(V(0, 1, 0), t.a).add(t.p).setY(20),
      t.a,
      distance,
      0.5,
    )
  }
  for (const [id, name, act, back, look] of [
    ['barricade', 'Barricade', 'Raise', 'Lower', landingLook(24, 52)],
    ...[1, 2, 3].map((n) => ['wire_' + n, 'Wire ' + n, 'Pull out', 'Retract', landingLook(40, 80)]),
  ]) {
    const part = machinery.parts[id]
    if (!part) continue
    const status = make('small'),
      meter = make('meter', { min: 0, max: part.max }),
      up = () => (part.run ? part.run.to > part.run.from : part.value > part.max / 2),
      act_ = button(act, () => {
        const down = up()
        let hit = ''
        if (id === 'barricade' && !down)
          [hit] = links.obstacles.hits([links.obstacles.wall], { part: 'high' })
        $('deckNote').hidden = !hit
        if (hit) {
          $('deckNote').textContent = `The barricade stays down: ${hit} is in the way.`
          return
        }
        look()
        machinery.go(id, down ? 0 : part.max)
      })
    act_.className = 'go'
    $('recovery').append(
      make(
        'div',
        { className: 'card' },
        make('div', { className: 'row' }, make('span', {}, name, status), button('Look', look), act_),
        meter,
      ),
    )
    rows[id] = () => {
      const flying = !!flight?.mode()
      meter.value = part.value
      act_.disabled = flying
      act_.textContent = up() ? back : act
      status.textContent = flying
        ? 'In use by the flight'
        : id === 'barricade'
          ? part.value < 0.5
            ? 'Stowed in the deck'
            : `${part.value.toFixed(0)}°`
          : part.value < 0.1
            ? 'Ready across the deck'
            : `${part.value.toFixed(0)} m pulled out`
    }
  }
  // The landing aid with its red lights flashing, without an aircraft.
  const aidLook = () => {
      const p = machinery.parts.landing_ball.rest
      focus(() => V(p.x, p.y, p.z), flight.recovery.a + Math.PI, 13, 0.5)
    },
    aidNote = make('small'),
    aidButton = button('Wave off', () => {
      flight.aid.hand(!flight.aid.byHand())
      if (flight.aid.byHand()) aidLook()
      rows.landing_ball()
    })
  aidButton.className = 'go'
  $('recovery').append(
    make(
      'div',
      { className: 'card' },
      make('div', { className: 'row' }, make('span', {}, 'Landing aid', aidNote), button('Look', aidLook), aidButton),
    ),
  )
  rows.landing_ball = () => {
    const on = flight?.aid.byHand(),
      flying = !!flight?.mode()
    aidButton.disabled = flying
    aidButton.textContent = on ? 'Clear' : 'Wave off'
    aidNote.textContent = flying ? 'In use by the flight' : on ? 'Red lights flashing' : 'Green and amber lights'
  }
  function paintDeck(id) {
    rows[id]?.()
  }
  const paintAll = () => Object.values(rows).forEach((f) => f())

  // ------------------------------------------------------------ tractors
  const tractors = createTractors({
    gear,
    supported,
    links,
    changed: () => {
      shadows.redraw()
      paintTug()
    },
  })
  const tow = (links.tow = createTow({
    model,
    nose: jet.axle,
    supported,
    links,
  }))
  links.obstacles = createObstacles({
    model,
    machinery,
    tracks: flight.catapults,
    tractors: () => tractors.list,
    // Aircraft on deck, in ship coordinates.
    rows: () => {
      return [
        ...fleet.rows().map((r) => ({
          r,
          kind: r.spread ? 'F18F_spread' : 'F18F_folded',
          label: 'aircraft ' + r.modex,
        })),
        ...squad.rows().map((r) => ({ r, kind: r.kind, label: r.type + ' ' + r.number, h: parked?.get(r.spot) })),
      ]
        .filter(({ r }) => !cleared.has(r.spot))
        .map(({ r, kind, label, h }) => ({
          kind: h ? h.type + (h.wanted && h.fold > 0.98 ? '_folded' : '_spread') : kind,
          label,
          spot: r.spot,
          x: h ? h.at.x : r.at.x,
          z: h ? h.at.z : r.at.z,
          dy: r.at.y - 20,
          heading: h ? h.at.heading : r.heading * D,
        }))
    },
  })
  parked = createParked({
    airwing,
    free: (spot) => links.obstacles.around({ part: 'high', spot }),
  })
  const story = createStory({
    flight,
    machinery,
    tractors,
    tow,
    links,
    jet,
    supported,
    overlap,
    changed: () => paintAll(),
    moved: (dt) => dt && shadows.redraw(),
    // Where the aircraft of the story is parked in this layout.
    spot() {
      const r = placement.layouts.B[SPOT]
      return { x: r.x, z: -r.y, heading: r.heading * D }
    },
    // Tell the rest of the deck where it stands. null: it is in the air.
    hero(p) {
      if (p) {
        moved.set(SPOT, { x: p.x, z: p.z, heading: p.heading / D })
        cleared.delete(SPOT)
      } else cleared.add(SPOT)
      overrides()
    },
    pose(at, v, { engines, tilt }) {
      jet.root.position.set(at.x, 20.02, at.z)
      jet.root.rotation.set(0, at.heading, tilt)
      jet.pose(v)
      const engine = { ab: v.ab, throttle: v.throttle * engines }
      jet.engines([engine, engine], clock, flameNight())
      jet.root.updateWorldMatrix(true, true)
    },
  })
  $('tug').append(
    new Option('Select a tractor…', ''),
    ...tractors.list.map((t) => new Option('Tractor ' + t.name, t.id)),
  )
  const people = await createDeckCrew({ model, supported: onDeck, flight, machinery, tractors, links, lifts, deck: getDeck })
  links.people = people
  // Where the launch crew is in its script: seconds of the launch, or null when it waits.
  function script() {
    if (!story.on) return CATS.includes(flight.mode()) ? flight.time() : null
    const s = story.state(),
      p = story.plans()
    if (s.state === 'taxi_out') return Math.min(-0.5, s.t - p.pace.taxiOut.seconds)
    if (s.state === 'spreading') return -0.01
    if (s.state === 'launching') return flight.time()
    return s.state === 'circuit' && s.t < 12 ? p.off + s.t : null
  }
  function crowd(dt) {
    const time = script(),
      on = flight.mode() || story.on
    // The deck story always uses catapult 3, whatever the launch panel says.
    people.catapult(story.on || time == null ? 2 : flight.catapult())
    people.update({
      clock: on && !story.on ? api.time() : story.on ? sea : clock,
      dt,
      script: time,
      watch: on && (flight.mode() || story.rolling()) ? flight.subject().root : null,
      plans: story.on ? story.plans() : null,
      ...env(),
    })
  }
  for (const b of $('crewCount').children)
    b.onclick = () => {
      people.count(+b.dataset.n)
      mark($('crewCount').children, b)
      crowd(0)
    }
  $('crewLook').onclick = () => {
    if (flight.mode() || story.on) return choose('marshal')
    if (!people.count()) $('crewCount').children[0].click()
    const p = people.spot('director')
    if (p) follow(() => people.spot('director').at.clone().setY(innerWidth < innerHeight ? 19.2 : 21.2), -p.heading + 125 * D, 9)
  }
  const tugPoint = () => {
    const t = tractors.current()
    return V(t.x, 20 + t.dy, t.z)
  }
  let tugFollows = true
  function followTug() {
    const t = tractors.current()
    if (!t) return
    if (!tugFollows) watch = null
    else if (tow.load()?.tractor === t)
      follow(towPoint, tow.load().heading + Math.PI - 6 * D, 34)
    else follow(tugPoint, t.heading + Math.PI - 38 * D, 17)
  }
  function drive(id) {
    stop()
    if (tow.load() && tow.load().tractor?.id !== id) dropTow()
    tractors.select(id)
    followTug()
  }

  // ------------------------------------------------------------ towing
  // idle, coming (a tractor is on its way), hooking, hooked, unhooking
  const job = { state: 'idle', t: 0, tractor: null, note: '', still: 9 }
  links.busy = () => job.state === 'hooking' || job.state === 'unhooking'
  // The load, if this spot is the aircraft on the bar.
  function towed(spot) {
    const load = tow?.load()
    return load && spot && load.spot === spot && job.state !== 'coming' ? load : null
  }
  const towPoint = () => {
    const a = tow.load()
    return V(a.x + Math.cos(a.heading) * 5, 20 + a.dy, a.z - Math.sin(a.heading) * 5)
  }
  function listTow() {
    const select = $('towSpot'),
      keep = tow.load()?.spot || select.value,
      here = fleet.rows()
    select.replaceChildren(
      ...spots()
        .filter((s) => here.some((r) => r.spot === s.spot))
        .map((s) => new Option(spotLabel(s), s.spot)),
    )
    if ([...select.options].some((o) => o.value === keep)) select.value = keep
    paintTow()
  }
  function paintTow() {
    const { state } = job,
      free = state === 'idle'
    $('towGo').textContent = { idle: 'Send tractor', coming: 'Cancel', hooking: 'Hooking up…', hooked: 'Unhook', unhooking: 'Unhooking…' }[state]
    $('towGo').disabled = links.busy() || !$('towSpot').options.length
    $('towSpot').disabled = !free
    $('towSkip').hidden = state !== 'coming'
    $('towBack').hidden = !free || !moved.size
    $('towNote').textContent =
      job.note ||
      {
        idle: $('towSpot').options.length
          ? 'The nearest free tractor drives there and takes the tow bar.'
          : 'No F/A-18F on deck in this layout.',
        coming: `Tractor ${job.tractor?.name} is on its way.`,
        hooking: 'The crew lifts the bar onto the hook.',
        hooked: 'Drive with the arrows. In reverse, an arrow moves the tail to that side.',
        unhooking: '',
      }[state]
    $('padNote').textContent =
      state === 'hooked'
        ? 'Towing speed is limited to 2 m/s, a brisk walk.'
        : 'Hold the arrows, or use W A S D / arrow keys.'
    $('pad').parentElement.classList.toggle('towing', state === 'hooked')
    for (const b of $('pad').querySelectorAll('button'))
      b.disabled = !tractors.current() || state === 'coming' || links.busy()
    $('tugReset').disabled = !tractors.current() || !free
  }
  function towState(state, note = '') {
    Object.assign(job, { state, note, t: 0 })
    paintTow()
  }
  // Leave the aircraft where it stands.
  function dropTow() {
    if (job.state === 'idle') return
    const load = tow.load(),
      { spot } = load
    if (job.state === 'coming') tractors.halt(job.tractor)
    else {
      moved.set(spot, { x: load.x, z: load.z, heading: load.heading / D })
      manual.spot = null
      jet.root.visible = false
    }
    // Keep the camera where it is, and let it go on with the tractor.
    if (watch === towPoint) {
      watch = tractors.current() ? tugPoint : null
      if (watch) last.copy(watch())
    }
    tow.detach()
    job.tractor = null
    towState('idle')
    release()
    overrides()
    listSpots()
  }
  function sendTug() {
    stop()
    release()
    const s = spots().find((q) => q.spot === $('towSpot').value),
      craft = {
        spot: s.spot,
        kind: s.spread ? 'F18F_spread' : 'F18F_folded',
        x: s.x,
        z: s.z,
        heading: s.heading,
        dy: height(s.x, s.z),
      }
    if (craft.dy) return towState('idle', 'Raise the lift under this aircraft first.')
    const mine = tractors.current(),
      free = tractors.list
        .filter((t) => !t.dy)
        .sort((a, b) => (b === mine) - (a === mine) || Math.hypot(a.x - s.x, a.z - s.z) - Math.hypot(b.x - s.x, b.z - s.z))
    // Is there room for the bar, and for a tractor at its end?
    const line = [tow.footprint(craft)],
      end = tow.berth(craft, free[0]),
      block = obstacleAt([...line, box(end.x, end.z, end.heading, free[0].back, 1.85, 0.95)], craft)
    if (block) return towState('idle', `No room for a tractor: ${block} is in front of the nose.`)
    // Back up to the bar in a straight line, as long as there is room for it.
    const run = (t, d) => [3, 1.5, 0].filter((k) => k <= d).map((k) => tow.berth(craft, t, k))
    for (const [t, d] of [3, 1.5, 0].flatMap((d) => free.slice(0, 4).map((t) => [t, d])))
      if (tractors.send(t, run(t, d), line, arrived)) {
        tractors.select(t.id)
        tow.attach(craft)
        job.tractor = t
        towState('coming')
        followTug()
        return
      }
    towState('idle', 'No tractor finds a clear way to this aircraft. Move what stands around it first.')
  }
  const obstacleAt = (boxes, craft) =>
    [...links.obstacles.hits(boxes, { part: 'low', dy: craft.dy, spot: craft.spot })].find((k) => !k.startsWith('tractor'))
  function arrived() {
    const s = spots().find((q) => q.spot === tow.load().spot)
    towState('hooking')
    swap(s)
  }
  // One step of the job. True while something moves that casts a shadow.
  function work(dt) {
    if (job.state === 'idle' || !dt) return false
    const load = tow.load()
    job.t += dt
    if (job.state === 'hooking') {
      load.lift = clamp(job.t / 1.6, 0, 1)
      if (job.t >= 1.6) {
        load.tractor = job.tractor
        towState('hooked')
        followTug()
      }
      tow.draw()
      return true
    }
    if (job.state === 'unhooking') {
      load.tractor = null
      load.lift = 1 - clamp(job.t, 0, 1)
      // The nose wheels run straight, as on every parked aircraft.
      const turn = tow.steer()
      load.bar -= Math.sign(turn) * Math.min(Math.abs(turn), 1.1 * dt)
      tow.draw()
      if (job.t >= 1 && Math.abs(turn) < 1e-3) dropTow()
      return true
    }
    if (job.state === 'hooked') Object.assign(manual.at, { x: load.x, z: load.z, heading: load.heading })
    job.still = Math.abs(load.speed) > 0.05 ? 0 : job.still + dt
    return false
  }
  $('towGo').onclick = () => {
    if (job.state === 'idle') sendTug()
    else if (job.state === 'coming') dropTow()
    else if (job.state === 'hooked') towState('unhooking')
  }
  $('towSkip').onclick = () => {
    tractors.skip(job.tractor)
    followTug()
  }
  $('towBack').onclick = () => {
    moved.clear()
    dirtyRiders = true
    overrides()
    listTow()
  }
  $('towSpot').onchange = () => {
    if (job.state !== 'idle') return
    towState('idle')
    const s = spots().find((q) => q.spot === $('towSpot').value)
    focus(deckPoint(s.x, s.z), s.heading, 30)
  }
  function paintTug() {
    const t = tractors.current()
    $('tug').value = t?.id || ''
    paintTow()
  }
  $('tug').onchange = (e) => drive(e.target.value)
  $('tugFollow').onclick = () => {
    tugFollows = !tugFollows
    $('tugFollow').setAttribute('aria-pressed', tugFollows)
    followTug()
  }
  $('tugReset').onclick = () => {
    tractors.reset(false)
    followTug()
  }
  $('tugAll').onclick = () => {
    watch = null
    dropTow()
    moved.clear()
    overrides()
    tractors.reset(true)
    dirtyRiders = true
  }
  // Held buttons and keys add up to one drive and one steer value.
  const held = new Map()
  function input() {
    for (const axis of ['drive', 'steer'])
      tractors.input[axis] = clamp(
        [...held.values()]
          .filter((h) => h.axis === axis)
          .reduce((s, h) => s + h.value, 0),
        -1,
        1,
      )
  }
  const hold = (key, axis, value) => {
    held.set(key, { axis, value })
    input()
  }
  const let_go = (key) => {
    held.delete(key)
    input()
  }
  for (const b of $('pad').querySelectorAll('button')) {
    const axis = b.dataset.drive ? 'drive' : 'steer',
      value = +(b.dataset.drive || b.dataset.steer)
    b.onpointerdown = (e) => {
      b.setPointerCapture(e.pointerId)
      hold(b, axis, value)
    }
    b.onpointerup = b.onpointercancel = b.onlostpointercapture = () => let_go(b)
    b.oncontextmenu = (e) => e.preventDefault()
  }
  const KEYS = {
    w: ['drive', 1],
    arrowup: ['drive', 1],
    s: ['drive', -1],
    arrowdown: ['drive', -1],
    a: ['steer', 1],
    arrowleft: ['steer', 1],
    d: ['steer', -1],
    arrowright: ['steer', -1],
  }
  addEventListener('keydown', (e) => {
    const k = KEYS[e.key.toLowerCase()]
    if (!k || !tractors.current() || /INPUT|SELECT/.test(e.target.tagName))
      return
    e.preventDefault()
    hold(e.key.toLowerCase(), ...k)
  })
  addEventListener('keyup', (e) => let_go(e.key.toLowerCase()))
  addEventListener('blur', () => {
    held.clear()
    input()
  })

  // ------------------------------------------------------------ dock and tabs
  $('pauseSlot').replaceWith($('pause'))
  $('cameraSlot').append($('camera'))
  const speed = $('speed').parentElement
  speed.className = 'slide'
  speed.prepend('Ship speed')
  $('speedSlot').append(speed)
  slider(
    $('speedSlot'),
    'Sound volume',
    { min: 0, max: 1, step: 0.05, value: 1, format: percent },
    (v) => audio.volume(v),
  )
  $('weatherSlot').append($('weather'))
  const sections = [...$('panels').querySelectorAll('[data-tab]')]
  const tabs = sections.map((s) =>
    button(s.dataset.tab, () => tab(s.dataset.tab), { role: 'tab' }),
  )
  $('tabs').append(...tabs)
  let active = 'Flight'
  function fold(min) {
    $('ops').classList.toggle('min', min)
    $('fold').textContent = min ? '▴' : '▾'
    $('fold').setAttribute('aria-expanded', !min)
  }
  function tab(name) {
    if (name === active && !$('ops').classList.contains('min'))
      return fold(true)
    fold(false)
    active = name
    sections.forEach((s, i) => {
      s.hidden = s.dataset.tab !== name
      tabs[i].setAttribute('aria-selected', s.dataset.tab === name)
    })
    if (name === 'Tractors') listTow()
    if (name === 'Jet') {
      listSpots()
      listOthers()
    }
  }
  $('fold').onclick = () => fold(!$('ops').classList.contains('min'))
  sections.forEach((s, i) => {
    s.hidden = i > 0
    tabs[i].setAttribute('aria-selected', i === 0)
  })
  // The deck layout buttons of the sea viewer change what can be controlled.
  for (const b of document.querySelectorAll('[data-deck]')) {
    const original = b.onclick
    b.onclick = () => {
      stop()
      dropTow()
      release()
      parked.clear()
      $('otherNote').textContent = ''
      moved.clear()
      original()
      machinery.set('deflector_2', b.dataset.deck === 'flight' ? 50 : 0)
      dirtyRiders = true
      cleared = new Set()
      overrides()
      listSpots()
      listOthers()
      listTow()
    }
  }
  $('camera').addEventListener('change', () => (watch = null))
  const nav = document.querySelector('nav')
  new MutationObserver(() => ($('ops').hidden = nav.hidden)).observe(nav, {
    attributes: true,
    attributeFilter: ['hidden'],
  })
  $('ops').hidden = nav.hidden
  machinery.set('deflector_2', getDeck() === 'flight' ? 50 : 0)
  choosePlane('F18F')
  paintAll()
  listTow()
  paintTug()

  if (location.search.includes('qa'))
    window.flightQA = {
      audio,
      // Put the camera at a place on the ship, looking at another.
      stand(from, to) {
        const [p, q] = [from, to].map((v) => model.localToWorld(V(...v)))
        cam.position.copy(p)
        c.target.copy(q)
        cam.lookAt(q)
        cam.updateMatrixWorld()
      },
      start,
      choose,
      stop,
      seek,
      story: playStory,
      tell: story,
      parts: machinery.parts,
      root: jet.root,
      people: () => people.state(),
      refresh: () => tick(0, false),
      crowd: (n) => (people.count(n), crowd(0), people.state()),
      state: () => ({
        mode: flight.mode(),
        t: flight.time(),
        view,
        active: director.active,
        eye: cam.position.toArray(),
        rate,
        quality,
        nodes: jet.count,
        jet: jet.root.position.toArray(),
        slide: machinery.parts['shuttle_' + flight.catapult()].value,
        audio: audio.ctx?.state,
        sound: audio.world?.state(),
        parts: Object.fromEntries(
          Object.values(machinery.parts).map((p) => [p.id, p.value]),
        ),
        manual: manual.spot && { ...manual.values },
        tug: tractors.current() && {
          x: tractors.current().x,
          z: tractors.current().z,
          dy: tractors.current().dy,
          note: tractors.note(),
        },
        tow: tow.load() && {
          state: job.state,
          spot: tow.load().spot,
          x: tow.load().x,
          z: tow.load().z,
          heading: tow.load().heading / D,
          steer: tow.steer() / D,
          note: job.note,
        },
        taxi: jet.lit(),
        burner: jet.burner.state(),
        signal: jet.signal(),
        aid: flight.aid.state(),
        ball: flight.ball(),
        hawkeyes: squad
          .rows()
          .map((r) => parked.get(r.spot))
          .filter(Boolean)
          .map((h) => ({ type: h.type, fold: h.fold, spool: h.spool, lights: h.lights, blurred: h.craft.blurred(), ...h.at })),
        guest: flight.guest() && { type: flight.guest().type, number: flight.guest().number, blurred: flight.guest().blurred(), taxi: flight.guest().lit(), at: flight.guest().root.getWorldPosition(V()).toArray() },
        cleared: [...cleared],
      }),
      // Where the controlled subject is drawn, -1..1 on both axes.
      screen: () => {
        const p = manual.spot
          ? jet.root.getWorldPosition(V())
          : model.localToWorld(tugPoint())
        p.project(cam)
        return [p.x, p.y]
      },
      step: (dt) => {
        for (let t = 0; t < dt - 1e-9; t += 0.05)
          tick(Math.min(0.05, dt - t), false)
      },
    }

  // dt is already scaled by the replay speed here, as the sea is.
  function tellStory(dt, paused) {
    clock += dt
    story.step(dt)
    if (!dt) {
      // Follow the ship, which may still settle in the waves.
      if (flight.mode()) flight.apply()
      else story.draw()
    }
    if (dirtyRiders) {
      dirtyRiders = false
      tractors.ride(height)
      overrides()
    }
    const s = story.state(),
      sky = env(),
      flying = flight.mode()
    jet.light(sky.glow, s.v.wing_fold < 0.5, sky, cam.fov, clock, s.engines > 0)
    jet.taxi(story.rolling(), dt, sky, cam)
    const slow = flying === 'circuit' && s.v.gear < 0.01 && (flight.shown().vair > 72 ? 'fast' : 'onspeed')
    jet.indexer(slow || (flying ? flight.indexer() : null), dt, sky, cam)
    flight.aid.update()
    paintStory()
    crowd(dt)
    chase()
    if (audio.on && audio.engine) {
      const quiet = paused || !!s.fault
      if (['launch', 'landing'].includes(flying)) {
        if (quiet) audio.reset()
        audio.engine.setVolume(quiet ? 0 : 0.52)
        if (!quiet) flight.hear(cam, director.active, rate)
      } else {
        flight.hush(cam)
        hearManual(quiet, s.v, s.engines > 0.05)
      }
    }
    hearDeck(dt, paused || !!s.fault)
  }
  function tick(dt, paused, advanced = false) {
    if (story.on) return tellStory(dt, paused)
    machinery.step(dt)
    if (tractors.step(dt)) shadows.redraw()
    if (work(dt)) shadows.redraw()
    const flap = dt ? parked.step(dt, height) : ''
    if (flap === 'home') {
      $('otherNote').textContent = ''
      overrides()
      listOthers()
    } else if (flap) shadows.redraw()
    if (dirtyRiders) {
      dirtyRiders = false
      tractors.ride(height)
      overrides()
    }
    const note = tractors.note()
    $('tugNote').hidden = !note
    $('tugNote').textContent = note
    if (flight.mode()) {
      if (!ended && dt) {
        if (!advanced) flight.advance(dt * rate)
        ended = flight.ended()
        shadows.redraw()
        flight.apply()
        paintFlight()
      } else flight.apply()
      crowd(paused ? 0 : dt)
      chase()
      if (audio.on && audio.engine) {
        if (paused || ended) audio.reset()
        audio.engine.setVolume(paused || ended ? 0 : 0.52)
        if (!paused && !ended) flight.hear(cam, director.active, rate)
      }
    } else {
      if (manual.spot) {
        poseManual(dt)
        hearManual(paused)
      }
      hearParked(paused)
    }
    // The taxi light is on while the wheels roll on deck, and a moment longer.
    const rolls = flight.mode()
      ? flight.rolling()
      : !!manual.spot && (manual.taxi || (job.state === 'hooked' && job.still < 1.5))
    const sky = env(),
      real = paused && !dt ? 0 : dt
    if (flight.mode())
      // In flight the lights follow the evening, as on the parked aircraft.
      flight.guest()
        ? flight.guest().light(sky.glow, sky, cam.fov, flight.time(), flight.running())
        : jet.light(sky.glow, flight.spread(), sky, cam.fov, flight.time())
    jet.taxi(jet.root.visible && rolls, real, sky, cam)
    // One beam serves all: the aircraft that flies, or the one whose panel is open.
    flight.guest()?.taxi(rolls || flight.landingLight(), real, sky, cam)
    for (const h of parked.list()) {
      h.craft.light(h.lights ? 1 : sky.glow, sky, cam.fov, clock, h.lights || h.spool > 0.05)
      if (h.open) h.craft.taxi(h.taxi, real, sky, cam)
    }
    jet.indexer(jet.root.visible && (flight.mode() ? flight.indexer() : manual.indexer), real, sky, cam)
    flight.aid.update()
    if (!flight.mode()) {
      if (!paused) clock += manual.spot ? 0 : dt
      crowd(paused ? 0 : dt)
    }
    if (watch && !flight.mode()) {
      // Keep the chosen orbit while the subject moves, in ship coordinates.
      const now = watch(),
        shift = now
          .clone()
          .sub(last)
          .applyQuaternion(model.getWorldQuaternion(new THREE.Quaternion()))
      last.copy(now)
      cam.position.add(shift)
      c.target.add(shift)
      cam.lookAt(c.target)
    }
    hearDeck(dt, paused)
  }

  return {
    stop: () => {
      stop()
      dropTow()
      release()
    },
    free: () => {
      watch = null
      choose('orbit')
    },
    // The camera is final now, and the picture not drawn yet.
    before: (scene) => {
      people.draw(api.renderer, cam, env().pixels, env())
      jet.burner.before(api.renderer, scene, cam)
    },
    finish(time, storm) {
      // Drops on the lens start with the rain, not with the gentle swell.
      grade(
        quality,
        time,
        THREE.MathUtils.smoothstep(storm, 0.28, 1),
        jet.burner.haze(cam),
      )
      if (capture) {
        capture = false
        api.renderer.domElement.toBlob((blob) => {
          if (!blob) return
          const filename = `Ford-${story.on ? 'Story' : flight.mode() || 'Sea'}-${flight.time().toFixed(2)}.png`
          // A hosted page saves through its host. The offline file uses a link.
          if (store) return void store.save({ filename, data: blob }).catch(() => {})
          const a = document.createElement('a')
          a.href = URL.createObjectURL(blob)
          a.download = filename
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        })
      }
    },
    locked: () => (flight.mode() || story.on) && view !== 'orbit',
    near: () =>
      ['pilot', 'gear', 'nose', 'belly'].includes(director.active)
        ? 0.025
        : 0.14,
    advance(dt, paused) {
      if (story.on) {
        // One clock for ship, sea, aircraft and sound.
        const delta = paused || story.state().fault ? 0 : Math.min(1, dt * rate)
        sea += delta
        return { dt: delta, time: sea, jump: false }
      }
      if (!flight.mode()) return
      const delta =
        paused || ended || pending
          ? 0
          : Math.min(flight.duration() - flight.time(), dt * rate)
      const jump = pending
      pending = false
      if (delta) flight.advance(delta)
      if (flight.ended()) {
        ended = true
        api.pause(true)
        paintFlight()
      }
      if (jump || delta) shadows.redraw()
      return { dt: delta, time: 4 + flight.time() - flight.begin(), jump }
    },
    // Close views need a near plane close to the camera.
    tracking: () =>
      ((flight.mode() || story.on) && view !== 'orbit') ||
      cam.position.distanceTo(c.target) < 60,
    tick,
  }
})
