// The rigged F/A-18F in the place of a parked one, moved by hand.
import { SINK } from '../../../Ocean/tires.js'
import { PARKED } from '../jet.js'
import * as THREE from 'three'
import placement from '../../../Aircraft/Layout/Placement.json'
import { $, make, button, slider, percent } from './ui.js'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180
const { clamp } = THREE.MathUtils
const L1 = placement.active_in_B.L1

export function jetPanel(app) {
  const { cam, shadows, fleet, env, jet, flameNight, audio, height, manual, overrides, focus, stop } = app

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
    if (app.towed(s.spot)) manual.open = true
    else {
      app.dropTow()
      manual.open = true
      swap(s)
    }
    $('jetControls').hidden = false
    $('jetTake').textContent = 'Release'
    $('jetNote').hidden = false
    $('jetNote').textContent =
      'The detailed model stands in for this aircraft. Sliders move it without collision checks.'
    if (!app.towed(s.spot)) focus(deckPoint(s.x, s.z), s.heading, 27)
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
    if (!manual.spot || app.towed(manual.spot)) return
    manual.spot = null
    jet.root.visible = false
    app.flight.contact.hide()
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
  app.clock = 0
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
    app.clock += dt
    const load = app.towed(manual.spot)
    if (load) {
      // Nose wheels follow the bar.
      v.steer = manual.target.steer = clamp(app.tow.steer() / (75 * D), -1, 1)
      dials.steer(v.steer)
    }
    jet.root.position.set(s.x, 20 - SINK.F18F + height(s.x, s.z), s.z)
    jet.root.rotation.set(0, s.heading, 0)
    jet.pose(load ? { ...v, roll_m: load.roll, roll_nose: load.nose } : v)
    app.flight.contact.stand(s.heading, height(s.x, s.z))
    // The light-off flash: strong at first, gone after half a second.
    manual.kick = v.ab > 0.004 ? (manual.kick ?? 1) * Math.exp(-dt / 0.2) : undefined
    const engine = { ab: v.ab, throttle: v.throttle, kick: manual.kick || 0 }
    jet.engines([engine, engine], app.clock, flameNight())
    // Without its own switch it shows what the Lights tab says for every F/A-18F.
    const sky = env(),
      set = app.lamps.aircraft('F18F')
    jet.light(
      manual.lights ? 1 : set.parked,
      v.wing_fold < 0.5,
      sky,
      cam.fov,
      app.clock,
      manual.lights || set.every,
      manual.lights ? manual.groups : set.groups,
    )
    jet.root.updateWorldMatrix(true, true)
    if (moving) shadows.redraw()
    return moving
  }
  function hearManual(paused, v = manual.values, running = v.throttle > 0.01 || v.ab > 0.01, spool = [1, 1]) {
    if (!audio.on || !audio.engine) return
    audio.engine.setVolume(running && !paused ? 0.52 : 0)
    const p = V(-6, 2.1, 0)
        .applyMatrix4(jet.root.matrixWorld)
        .sub(cam.position),
      dist = p.length(),
      E = { dry: Math.max(v.throttle ** 0.55, 0.3), ab: v.ab }
    audio.engine.update(
      {
        engines: spool.map((n) => ({ ...E, n })),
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

  Object.assign(app, { spots, spotLabel, listSpots, deckPoint, swap, release, poseManual, hearManual })
}
