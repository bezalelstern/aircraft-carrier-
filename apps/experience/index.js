import { cameras, lenses } from './camera.js'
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
    gear,
    env,
  } = api
  const jet = await createJet(model),
    audio = createAudio($('audio'))
  const onDeck = createGround(model)
  let dirtyRiders = true,
    machinery,
    flight
  machinery = createMachinery(model, move, (id) => {
    if (id.startsWith('lift_')) dirtyRiders = true
    shadows.redraw()
    paintDeck(id)
  })
  flight = createFlight({ model, jet, machinery, audio, supported: onDeck })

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

  // Ground for tractors: the deck, and any lift that is up.
  const supported = (x, z) =>
    onDeck(x, z) ||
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
  const manual = { spot: null, at: null, values: {}, target: {}, lights: false }
  let cleared = new Set()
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
            cleared.has(r.spot) || (map === jets && r.spot === manual.spot),
          dy: height(r.at.x, r.at.z),
        })
    fleet.override(jets)
    squad.override(wing)
    shadows.redraw()
  }
  // Parked aircraft that stand in the way of a launch from catapult n.
  function obstructions(n) {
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
      if (along > -12 && along < end && Math.abs(across) < 12) found.add(r.spot)
    }
    return found
  }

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
    jetRoot: jet.root,
    canvas: api.renderer.domElement,
  })
  const grade = lens(api.renderer)
  let quality = innerWidth < 720 ? 'mobile' : 'cinema',
    capture = false,
    pending = false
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
    ],
  }
  let shown = 'launch'
  function conditions(key) {
    shown = key
    const box = $('conditions')
    box.textContent = ''
    $('condTitle').textContent =
      key === 'launch' ? 'Launch conditions' : 'Landing conditions'
    $('launchSetup').hidden = key !== 'launch'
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
      if (flight.mode() === 'launch') start('launch')
    }),
  )
  $('catPick').append(...catButtons)
  mark(catButtons, catButtons[1])
  const rateButtons = [0.1, 0.25, 0.5, 1, 2].map((r) =>
    button(r + '×', () => {
      audio.reset()
      rate = r
      mark(rateButtons, rateButtons[[0.1, 0.25, 0.5, 1, 2].indexOf(r)])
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
    if (flight.mode() === 'launch')
      return `Catapult ${flight.catapult()}: ${(s.endAir / 0.514444).toFixed(0)} kn airspeed needed at the end, ${s.peak.toFixed(1)} g peak, settles ${Math.max(0, -s.minZ).toFixed(1)} m below deck level off the edge.`
    if (s.bolter)
      return `Bolter: the hook passes all three wires and the jet goes around. Touch down earlier to trap.`
    return `Catches wire ${s.wire + 1}. The arresting gear is tuned to stop it in ${s.stopRun.toFixed(0)} m, ${s.peak.toFixed(1)} g peak.`
  }
  function paintFlight() {
    const t = flight.time(),
      r = flight.readings()
    $('phase').textContent = flight.phase()
    $('stamp').textContent =
      t.toFixed(1) + ' / ' + flight.duration().toFixed(1) + ' s'
    $('seek').value = t
    gauges[0].textContent = r.speed.toFixed(0)
    const tenth = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)
    gauges[1].textContent = tenth(r.height)
    gauges[2].textContent = tenth(r.g)
    gauges[3].textContent = tenth(r.pitch)
  }
  function chase() {
    if (!flight.mode()) return
    director.aim(
      view,
      flight.time(),
      flight.mode(),
      flight.solve(flight.mode()).sum,
      quality,
    )
    $('now').textContent = lenses[director.active] || 'Free orbit'
  }
  function choose(key) {
    director.release()
    view = key
    $('framing').value = key
    c.enabled = !flight.mode() || view === 'orbit'
    mark(['follow', 'pilot', 'side', 'orbit', 'director'].map($), $(key))
    chase()
  }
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
      key: flight.mode() ? view : null,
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
    if (flight.mode() && saved.key && saved.key !== 'orbit') choose(saved.key)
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
    if (flight.mode()) scrub((Math.round(flight.time() * 30) + n) / 30)
  }
  $('backFrame').onclick = () => frameStep(-1)
  $('nextFrame').onclick = () => frameStep(1)
  addEventListener('keydown', (e) => {
    if (e.target.matches('input,select,button') || e.ctrlKey || e.metaKey)
      return
    if (e.key === 'p') capture = true
    if (!flight.mode()) return
    if (e.key === ' ') {
      e.preventDefault()
      $('pause').click()
    }
    if (e.key === ',') frameStep(-1)
    if (e.key === '.') frameStep(1)
    if (e.key === 'd') choose('director')
    if (e.key === 'c') choose('pilot')
  })
  const modeButtons = () => [$('explore'), $('launch'), $('landing')]
  function stop() {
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
  function start(key) {
    release()
    watch = null
    if (!flight.mode()) original = getDeck()
    tractors.reset(true)
    layout('flight', true)
    cleared =
      key === 'launch' ? obstructions(flight.settings.catapult) : new Set()
    overrides()
    const count = cleared.size
    $('catNote').hidden = key !== 'launch' || !count
    $('catNote').textContent =
      `${count} parked aircraft removed to clear this catapult.`
    ended = false
    play()
    audio.reset()
    pending = true
    flight.start(key)
    paintAll()
    conditions(key)
    choose(view === 'orbit' ? 'director' : view)
    mark(modeButtons(), $(key))
    $('seek').max = flight.duration()
    $('ops').querySelector('footer').hidden = false
    $('result').textContent = summary()
    chase()
    paintFlight()
    shadows.redraw()
  }
  function seek(x) {
    if (!flight.mode()) return
    audio.reset()
    pending = true
    flight.seek(x)
    ended = flight.ended()
    chase()
    paintFlight()
    shadows.redraw()
  }
  for (const key of ['launch', 'landing']) $(key).onclick = () => start(key)
  for (const key of ['orbit', 'side', 'follow'])
    $(key).onclick = () => choose(key)
  $('explore').onclick = stop
  $('again').onclick = () => start(flight.mode())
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
  // Parked F/A-18F of the current deck layout, plus the catapult 2 position.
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
      .filter((r) => r.spot !== 'L1')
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
  function take() {
    stop()
    const s = chosen()
    Object.assign(manual, { spot: s.spot, at: s })
    manual.values = { ...rest, wing_fold: s.spread ? 0 : 1 }
    manual.target = {}
    target(manual.values)
    jet.root.visible = true
    jet.root.quaternion.identity()
    jet.root.rotation.set(0, s.heading, 0)
    overrides()
    poseManual(0)
    $('jetControls').hidden = false
    $('jetTake').textContent = 'Release'
    $('jetNote').hidden = false
    $('jetNote').textContent =
      'The detailed model stands in for this aircraft. It always carries number 202. Sliders move it without collision checks.'
    focus(deckPoint(s.x, s.z), s.heading, 27)
  }
  function release() {
    if (!manual.spot) return
    manual.spot = null
    jet.root.visible = false
    manual.lights = false
    $('jetLights').setAttribute('aria-pressed', false)
    $('jetControls').hidden = $('jetNote').hidden = true
    $('jetTake').textContent = 'Take control'
    audio.engine?.setVolume(0)
    overrides()
  }
  $('jetTake').onclick = () => (manual.spot ? release() : take())
  $('jetSpot').onchange = () => {
    if (manual.spot) {
      release()
      take()
    }
  }
  $('jetLook').onclick = () => {
    const s = chosen()
    focus(deckPoint(s.x, s.z), s.heading, 27)
  }
  $('jetLights').onclick = () => {
    manual.lights = !manual.lights
    $('jetLights').setAttribute('aria-pressed', manual.lights)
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
    jet.root.position.set(s.x, 20.02 + height(s.x, s.z), s.z)
    jet.pose(v)
    jet.engines(v.ab, v.throttle, clock)
    jet.petals(v.ab > 0.01 ? 1 : 1 - 2 * v.throttle)
    jet.light(manual.lights ? 1 : 0, v.wing_fold < 0.5, env(), cam.fov, clock)
    jet.root.updateWorldMatrix(true, true)
    if (moving) shadows.redraw()
    return moving
  }
  function hearManual(paused) {
    if (!audio.on || !audio.engine) return
    const v = manual.values,
      running = v.throttle > 0.01 || v.ab > 0.01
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
  // E-2D and Seahawks have parked models only.
  function listOthers() {
    $('others').replaceChildren(
      ...squad.rows().map((r) =>
        make(
          'div',
          { className: 'card' },
          make(
            'div',
            { className: 'row' },
            make('span', {
              textContent: `${r.type === 'E2D' ? 'E-2D Hawkeye' : 'MH-60' + r.type.at(-1) + ' Seahawk'} ${r.number}`,
            }),
            button('Look', () =>
              focus(
                deckPoint(r.at.x, r.at.z),
                r.heading * D,
                r.type === 'E2D' ? 34 : 25,
              ),
            ),
          ),
        ),
      ),
    )
    if (!$('others').children.length)
      $('others').append(
        make('small', { textContent: 'None on deck in this layout.' }),
      )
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
      const flying = flight?.mode() === 'launch' && flight.catapult() === n,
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
  function paintDeck(id) {
    rows[id]?.()
  }
  const paintAll = () => Object.values(rows).forEach((f) => f())

  // ------------------------------------------------------------ tractors
  const tractors = createTractors({
    gear,
    model,
    supported,
    // Footprints of the aircraft on deck, in ship coordinates.
    aircraft: () => {
      const boxes = [
        ...fleet.rows().map((r) => ({
          a: r,
          nose: 10,
          tail: -8,
          half: r.spread ? 7 : 4.8,
          label: 'aircraft ' + r.modex,
        })),
        ...squad.rows().map((r) => ({
          a: r,
          nose: r.type === 'E2D' ? 8 : 7,
          tail: r.type === 'E2D' ? -10 : -9,
          half: r.type === 'E2D' ? 4.6 : 2.4,
          label: r.type + ' ' + r.number,
        })),
      ]
      return boxes
        .filter((b) => !cleared.has(b.a.spot))
        .map((b) => ({
          ...b,
          x: b.a.at.x,
          z: b.a.at.z,
          dy: b.a.at.y - 20,
          heading: b.a.heading * D,
        }))
    },
    changed: () => {
      shadows.redraw()
      paintTug()
    },
  })
  $('tug').append(
    new Option('Select a tractor…', ''),
    ...tractors.list.map((t) => new Option('Tractor ' + t.name, t.id)),
  )
  const tugPoint = () => {
    const t = tractors.current()
    return V(t.x, 20 + t.dy, t.z)
  }
  let tugFollows = true
  function followTug() {
    const t = tractors.current()
    if (!t) return
    if (tugFollows) follow(tugPoint, t.heading + Math.PI - 38 * D, 17)
    else watch = null
  }
  function drive(id) {
    stop()
    tractors.select(id)
    followTug()
  }
  function paintTug() {
    const t = tractors.current()
    $('tug').value = t?.id || ''
    $('tugReset').disabled = !t
    for (const b of $('pad').querySelectorAll('button')) b.disabled = !t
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
      release()
      original()
      machinery.set('deflector_2', b.dataset.deck === 'flight' ? 50 : 0)
      dirtyRiders = true
      cleared = new Set()
      overrides()
      listSpots()
      listOthers()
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
  conditions('launch')
  paintAll()
  paintTug()

  if (location.search.includes('qa'))
    window.flightQA = {
      start,
      choose,
      stop,
      seek,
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

  function tick(dt, paused, advanced = false) {
    machinery.step(dt)
    if (tractors.step(dt)) shadows.redraw()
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
      chase()
      if (audio.on && audio.engine) {
        if (paused || ended) audio.reset()
        audio.engine.setVolume(paused || ended ? 0 : 0.52)
        if (!paused && !ended) flight.hear(cam, director.active, rate)
      }
    } else if (manual.spot) {
      poseManual(dt)
      hearManual(paused)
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
  }

  return {
    stop: () => {
      stop()
      release()
    },
    free: () => {
      watch = null
      choose('orbit')
    },
    finish(time, storm) {
      // Drops on the lens start with the rain, not with the gentle swell.
      grade(quality, time, THREE.MathUtils.smoothstep(storm, 0.28, 1))
      if (capture) {
        capture = false
        api.renderer.domElement.toBlob((blob) => {
          if (!blob) return
          const a = document.createElement('a')
          a.href = URL.createObjectURL(blob)
          a.download =
            'Ford-' +
            (flight.mode() || 'Sea') +
            '-' +
            flight.time().toFixed(2) +
            '.png'
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        })
      }
    },
    locked: () => flight.mode() && view !== 'orbit',
    near: () =>
      ['pilot', 'gear', 'nose', 'belly'].includes(director.active)
        ? 0.025
        : 0.14,
    advance(dt, paused) {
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
      return { dt: delta, time: 4 + flight.time(), jump }
    },
    // Close views need a near plane close to the camera.
    tracking: () =>
      (flight.mode() && view !== 'orbit') ||
      cam.position.distanceTo(c.target) < 60,
    tick,
  }
})
