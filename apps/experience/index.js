import { approach, identifies } from './lightrules.js'
import { SINK } from '../../Ocean/tires.js'
import * as THREE from 'three'
import { registerExperience } from '../../Ocean/main.js'
import placement from '../../Aircraft/Layout/Placement.json'
import { cockpitCulling } from '../../Ocean/cockpit-culling.mjs'
import { cockpit } from './cockpit.js'
import { createJet } from './jet.js'
import { createGround } from './ground.js'
import { createAudio } from './audio.js'
import { createMachinery } from './machinery.js'
import { createSteam } from './steam.js'
import { DECK } from '../../Ocean/layers.js'
import { createFlight } from './flight.js'
import { createTractors } from './tractors.js'
import { createArms } from './arms.js'
import { box, createObstacles, measure, overlap } from './obstacles.js'
import { createTow } from './tow.js'
import { createAirwing } from './airwing.js'
import { createParked } from './parked.js'
import { createStory, SPOT } from './story.js'
import { createDeckCrew } from './crew.js'
import { $ } from './panels/ui.js'
import { viewPanel } from './panels/view.js'
import { flightPanel } from './panels/flight.js'
import { storyPanel } from './panels/story.js'
import { jetPanel } from './panels/jet.js'
import { airwingPanel } from './panels/airwing.js'
import { deckPanel } from './panels/deck.js'
import { crewPanel } from './panels/crew.js'
import { mastsPanel } from './panels/masts.js'
import { towPanel } from './panels/tow.js'
import { lightsPanel } from './panels/lights.js'
import { dockPanel } from './panels/dock.js'
import { createDeckWalk } from './walk.js'
import { soundPanel } from './panels/sound.js'
import { qaPanel } from './panels/qa.js'
import { filmPanel } from './panels/film.js'
import { livePanel } from './panels/live.js'
import { arrival } from '../film/arrival.mjs'
import { benchPanel } from './bench/panel.js'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180
const { clamp } = THREE.MathUtils
const WIND = 12.9 // m/s over the deck, 25 knots, as in the launch

registerExperience(async (api) => {
  // What the panels share. Each panel takes what it needs and adds its own functions, in
  // the order of the calls below. app.name in the code is a value that changes, or a
  // function of a panel that comes later.
  const app = {}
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
    weapons,
    lights,
    gear,
    env,
    lamps,
  } = api
  const jet = await createJet(
      model,
      fleet.badge,
      [1, 2, 3, 4].map((n) => model.getObjectByName('JBD_' + n)),
      fleet.dress,
    ),
    // How dark it is for a flame: some at sunset, all at night.
    flameNight = () => {
      const e = env()
      return Math.min(1, 0.5 * Math.max(e.dusk, 0.6 * e.storm) + 0.5 * e.night)
    },
    audio = createAudio($('audio')),
    airwing = await createAirwing({ model, squad, glow: jet.glow, beam: jet.beam })
  // The weapons under the wings follow the number of the aircraft that a rigged one stands for.
  // The copies for the living deck take the parts over from this first one.
  const armed = (craft) => {
    const load = weapons.hang(craft.root, '202'),
      number = craft.number
    craft.number = (modex) => { number(modex); load.set(modex) }
    return craft
  }
  armed(jet)
  const { double } = jet
  jet.double = () => armed(double())
  const onDeck = createGround(model)
  const front = cockpit(jet.root)
  const inFrontSeat = () => jet.root.visible && !!flight.mode() && !flight.guest() &&
    !app.film.on && app.view !== 'orbit' && app.director.active === 'pilot'
  app.dirtyRiders = true
  const machinery = createMachinery(model, move, (id) => {
    if (id.startsWith('lift_')) app.dirtyRiders = true
    shadows.redraw()
    app.paintDeck(id)
    app.paintMasts?.(id)
  })
  // Steam as on a Nimitz-class ship. The real Ford has none.
  const steam = (app.steam = createSteam({ model, machinery, layer: DECK }))
  // The E-2D and MH-60 that fly. Each type is made once and hidden between flights.
  const NUMBER = { E2D: '600', MH60R: '701', MH60S: '613' },
    flyers = {}
  const crafts = (type) => {
    const f = (flyers[type] ??= airwing.craft(type, NUMBER[type]))
    f.here = () => (f.root.visible = true)
    f.away = () => (f.root.visible = f.shades.group.visible = false)
    return f
  }
  const flight = createFlight({
    crafts,
    night: flameNight,
    lights,
    model,
    jet,
    machinery,
    audio,
    env,
    supported: onDeck,
  })

  // The holdback bars lie where the nose gear of an F/A-18F stops.
  weapons.rig([1, 2, 3, 4].map((n) => {
    const { p, a } = flight.catapults[n]
    return { x: p.x + Math.cos(a) * 5.71, z: p.z - Math.sin(a) * 5.71, a }
  }))

  // arrange() raises deflector 2 for flight operations; keep the panel in step.
  function layout(name, flying) {
    arrange(name, flying)
    machinery.set('deflector_2', name === 'flight' ? 50 : 0)
    app.dirtyRiders = true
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
  app.cleared = new Set()
  app.shownJets = new Map()
  // Aircraft that were towed away from their spot: spot -> {x, z, heading in degrees}
  const moved = new Map()
  app.parked = null // E-2D and MH-60 under control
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
            app.cleared.has(r.spot) ||
            (map === jets ? r.spot === manual.spot : !!app.parked?.get(r.spot)),
          dy: height(r.at.x, r.at.z),
          pose: map === jets ? moved.get(r.spot) : undefined,
        })
    app.shownJets = jets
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
  // Parked aircraft that reach into the way of wide wings along the landing line.
  function stripClear(half) {
    const { p, a } = flight.recovery,
      way = box(p.x, p.z, a, -70, 135, half),
      found = new Set()
    for (const o of links.obstacles.around({ part: 'high' }))
      if (o.spot && o.boxes.some((x) => overlap(x, way))) found.add(o.spot)
    return found
  }
  const same = (type) => squad.rows().filter((r) => r.type === type && r.number === NUMBER[type]).map((r) => r.spot)

  // ------------------------------------------------------------ camera
  app.watch = null // () => ship position that the free camera keeps in view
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
    app.watch = null
    cameraTaken()
    lookAt(point(), heading, distance, lift)
  }
  function follow(point, heading, distance) {
    focus(point, heading, distance, 0.5)
    app.watch = point
    last.copy(point())
  }

  Object.assign(app, {
    lamps, model, cam, c, cameraView, shadows, getDeck, play, fleet, squad, weapons, env, jet, flameNight, audio,
    machinery, flight, layout, lifts, height, links, manual, moved, overrides, obstructions,
    padClear, stripClear, same, last, focus, follow, api, crafts, flyers,
  })
  viewPanel(app)
  flightPanel(app)
  storyPanel(app)
  jetPanel(app)
  airwingPanel(app)
  deckPanel(app)
  mastsPanel(app)

  const { paintAll } = app

  // ------------------------------------------------------------ tractors
  const tractors = createTractors({
    gear,
    supported,
    links,
    changed: () => {
      shadows.redraw()
      app.paintTug()
    },
  })
  const tow = (links.tow = createTow({
    model,
    nose: jet.axle,
    supported,
    links,
  }))
  const fixed = measure({ model, machinery, tracks: flight.catapults })
  links.obstacles = createObstacles({
    fixed,
    machinery,
    carts: () => weapons.carts,
    tanks: weapons.tanks.map((c) => ({ name: c.id, x: c.x, z: -c.y, heading: c.heading * D })),
    tractors: () => tractors.list,
    // Aircraft on deck, in ship coordinates.
    rows: () => {
      return [
        ...fleet.rows().map((r) => ({
          r,
          kind: r.spread ? 'F18F_spread' : 'F18F_folded',
          label: 'aircraft ' + r.modex,
        })),
        ...squad.rows().map((r) => ({ r, kind: r.kind, label: r.type + ' ' + r.number, h: app.parked?.get(r.spot) })),
      ]
        .filter(({ r }) => !app.cleared.has(r.spot))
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
  app.parked = createParked({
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
        app.cleared.delete(SPOT)
      } else app.cleared.add(SPOT)
      overrides()
    },
    pose(at, v, { engines, tilt }) {
      jet.root.position.set(at.x, 20 - SINK.F18F, at.z)
      jet.root.rotation.set(0, at.heading, tilt)
      jet.pose(v)
      flight.contact.update(at.heading, v.main_compress, v.nose_compress, 0)
      const engine = { ab: v.ab, throttle: v.throttle * engines }
      jet.engines([engine, engine], app.clock, flameNight())
      jet.root.updateWorldMatrix(true, true)
    },
  })
  $('tug').append(
    new Option('Select a tractor…', ''),
    ...tractors.list.map((t) => new Option('Tractor ' + t.name, t.id)),
  )
  const people = await createDeckCrew({ model, supported: onDeck, flight, machinery, tractors, links, lifts, deck: getDeck })
  links.people = people

  Object.assign(app, { tractors, tow, story, people, onDeck, fixed })
  crewPanel(app)
  towPanel(app)
  lightsPanel(app)
  livePanel(app)
  const culling = cockpitCulling([
    fleet.group, squad.group, people.group, model.getObjectByName('Equipment'), ...app.live.hangarBatches,
  ])
  app.cockpitStats = culling.stats
  dockPanel(app)
  soundPanel(app)

  const {
    director, grade, choosePlane, paintStory, paintFlight, chase, choose, stop, release, poseManual,
    hearManual, listOthers, hearParked, stepMasts, stepLights, hearDeck, crowd, job, listTow, dropTow, work, paintTug,
  } = app

  machinery.set('deflector_2', getDeck() === 'flight' ? 50 : 0)
  choosePlane('F18F')
  paintAll()
  listTow()
  paintTug()
  // Who carries what, and where the carts wait
  const arms = createArms({ weapons, fleet, model, rows: links.obstacles.parked, around: (spot, id) => links.obstacles.around({ part: 'low', spot }).filter((o) => o.label !== 'weapons cart ' + id) }),
    plan = () => (app.live?.on && app.live.ready ? app.live.plan() : null)
  app.arm = () => arms.tick(cam, plan(), true)
  app.arm()
  app.tick = (dt, paused, ...rest) => {
    tick(dt, paused, ...rest)
    weapons.hold(dt)
    arms.tick(cam, plan())
    // Steam keeps the pace of the picture: slow motion slows it, a fast deck up to twice.
    const pace = app.live.on ? Math.min(app.rate, 2) : flight.mode() || story.on ? app.rate : 1
    steam.step(paused || (flight.mode() && app.ended) ? 0 : dt * pace, WIND, env(), flight.mode() === 'launch' ? flight.catapult() : 0)
    app.walk?.update(dt)
  }
  filmPanel(app)
  app.walk = createDeckWalk(app, { supported })
  qaPanel(app)
  benchPanel(app)
  // The deck lives from the first moment. The browser tests ask for it by themselves.
  if (!/[?&](qa|bench|live=0)/.test(location.search) || /[?&]live=1/.test(location.search)) app.startLive()
  const intro = arrival(app)

  // dt is already scaled by the replay speed here, as the sea is.
  function tellStory(dt, paused) {
    app.clock += dt
    stepMasts(dt)
    stepLights()
    story.step(dt)
    if (!dt) {
      // Follow the ship, which may still settle in the waves.
      if (flight.mode()) flight.apply()
      else story.draw()
    }
    if (app.dirtyRiders) {
      app.dirtyRiders = false
      tractors.ride(height)
      overrides()
    }
    const s = story.state(),
      sky = env(),
      flying = flight.mode()
    const set = lamps.aircraft('F18F')
    jet.light(lamps.hidden('F18F') && !flight.shows() ? 0 : set.on, s.v.wing_fold < 0.5, sky, cam.fov, app.clock, s.engines > 0 || set.every, set.groups)
    jet.taxi(set.taxi && story.rolling(), dt, sky, cam)
    const down = flying === 'circuit' && s.v.gear < 0.01,
      slow = down && approach(flight.shown().vair > 72 ? 0 : 8.1, 8.1, flight.shown().hook, app.clock)
    jet.indexer(set.approach && (down ? slow : flying ? flight.indexer() : null), dt, sky, cam)
    jet.identify(set.approach && (down ? identifies(true, 0, set.on > 0.05, app.clock) : !!flying && flight.identifies(set.on > 0.05)), dt, sky, cam)
    flight.aid.update()
    paintStory()
    crowd(dt)
    chase()
    if (audio.on && audio.engine) {
      const quiet = paused || !!s.fault
      if (['launch', 'landing'].includes(flying)) {
        if (quiet) audio.reset()
        audio.engine.setVolume(quiet ? 0 : 0.52)
        if (!quiet) flight.hear(cam, director.active, app.rate)
      } else {
        flight.hush(cam)
        hearManual(quiet, s.v, s.engines > 0.05)
      }
    }
    hearDeck(dt, paused || !!s.fault)
  }
  // The approach light under manual control flashes too, until the hook slider is down.
  const blink = () => !!manual.spot && approach(0, 0, manual.values.hook || 0, app.clock) === null
  function tick(dt, paused, advanced = false) {
    if (app.live.on) return app.stepLive(dt, paused)
    if (story.on) return tellStory(dt, paused)
    machinery.step(dt)
    stepMasts(dt)
    stepLights()
    if (tractors.step(dt)) shadows.redraw()
    if (work(dt)) shadows.redraw()
    const flap = dt ? app.parked.step(dt, height) : ''
    if (flap === 'home') {
      $('otherNote').textContent = ''
      overrides()
      listOthers()
    } else if (flap) shadows.redraw()
    if (app.dirtyRiders) {
      app.dirtyRiders = false
      tractors.ride(height)
      overrides()
    }
    const note = tractors.note()
    $('tugNote').hidden = !note
    $('tugNote').textContent = note
    if (flight.mode()) {
      if (!app.ended && dt) {
        if (!advanced) flight.advance(dt * app.rate)
        app.ended = flight.ended()
        shadows.redraw()
        flight.apply()
        paintFlight()
      } else flight.apply()
      crowd(paused ? 0 : dt)
      chase()
      if (audio.on && audio.engine) {
        if (paused || app.ended) audio.reset()
        audio.engine.setVolume(paused || app.ended ? 0 : 0.52)
        if (!paused && !app.ended) flight.hear(cam, director.active, app.rate)
      }
    } else {
      if (manual.spot) {
        poseManual(dt)
        hearManual(paused)
      }
      hearParked(paused)
    }
    // The taxi light is off on deck. It burns by its own switch, or when the Lights tab says On.
    const rolls = flight.mode() ? flight.rolling() : !!manual.spot && job.state === 'hooked' && job.still < 1.5,
      dark = (type) => lamps.hidden(type) && !flight.shows()
    const sky = env(),
      real = paused && !dt ? 0 : dt
    const set = lamps.aircraft('F18F'),
      other = flight.guest() && lamps.aircraft(flight.guest().type)
    if (flight.mode())
      // In the dark they burn from the salute to the trap.
      flight.guest()
        ? flight.guest().light(dark(flight.guest().type) ? 0 : other.on, sky, cam.fov, flight.time(), flight.running() || other.every, other.groups)
        : jet.light(dark('F18F') ? 0 : set.on, flight.spread(), sky, cam.fov, flight.time(), true, set.groups)
    jet.taxi(jet.root.visible && ((!flight.mode() && !!manual.spot && manual.taxi) || (set.taxi && rolls)), real, sky, cam)
    // One beam serves all: the aircraft that flies, or the one whose panel is open.
    flight.guest()?.taxi(other.taxi && (rolls || flight.landingLight()), real, sky, cam)
    for (const h of app.parked.list()) {
      const own = lamps.aircraft(h.type)
      h.craft.light(h.lights ? 1 : own.parked, sky, cam.fov, app.clock, h.lights || h.spool > 0.05 || own.every, own.groups)
      if (h.open) h.craft.taxi(h.taxi, real, sky, cam)
    }
    const seen = flight.mode() ? !flight.guest() && set.approach && flight.indexer() : !blink() && manual.indexer
    jet.indexer(jet.root.visible && seen, real, sky, cam)
    jet.identify(jet.root.visible && !!flight.mode() && !flight.guest() && set.approach && flight.identifies(set.on > 0.05), real, sky, cam)
    flight.guest()?.indexer(other.approach && flight.indexer(), real, sky, cam)
    flight.aid.update()
    if (!flight.mode()) {
      if (!paused) app.clock += manual.spot ? 0 : dt
      crowd(paused ? 0 : dt)
    }
    if (app.watch && !flight.mode()) {
      // Keep the chosen orbit while the subject moves, in ship coordinates.
      const now = app.watch(),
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
      app.watch = null
      choose('orbit')
    },
    // The camera is final now, and the picture not drawn yet.
    prepareInstances() {
      if (!app.film.on && !app.walk.active && app.view !== 'orbit' && director.active === 'pilot')
        return culling.prepare(cam)
      culling.stats.tested = culling.stats.skipped = 0
    },
    before: (scene) => {
      app.film.crop()
      people.draw(api.renderer, cam, env().pixels, env())
      jet.burner.before(api.renderer, scene, cam)
      // Cinematic mode draws into its own picture
      app.film.before(scene)
    },
    // While the loading screen is up: the aircraft that fly besides the F/A-18F, and the sounds if they are wanted.
    async prepare() {
      for (const type of Object.keys(NUMBER)) if (!flyers[type]) crafts(type).away()
      await self.loadingScreen?.sounds?.(audio)
    },
    golden: (draw) => app.film.rehearse(draw),
    // The front seat, which is only built when somebody sits down in it.
    seat(draw) {
      const back = []
      const set = (o, k, v) => (back.push([o, k, o[k]]), (o[k] = v))
      set(jet.root, 'visible', true)
      try {
        front.rehearse(() => {
          api.lights.adopt()
          jet.root.traverse((o) => set(o, 'frustumCulled', false))
        }, draw)
      } finally {
        for (const [o, k, v] of back.reverse()) o[k] = v
      }
    },
    finish(time, storm, rehearsal) {
      // The lens switch only affects the final pass. Rain in the world stays independent.
      if (app.film.active() && !api.mesh()) app.film.finish(time)
      else grade(
        app.quality,
        time,
        app.lensRain ? THREE.MathUtils.smoothstep(storm, 0.28, 1) : 0,
        jet.burner.haze(cam),
      )
      if (rehearsal) return
      intro?.painted()
      if (app.capture) {
        app.capture = false
        api.renderer.domElement.toBlob((blob) => {
          if (!blob) return
          const filename = `Ford-${story.on ? 'Story' : flight.mode() || 'Sea'}-${flight.time().toFixed(2)}.png`
          // A hosted page saves through its host. The offline file uses a link.
          if (app.store) return void app.store.save({ filename, data: blob }).catch(() => {})
          const a = document.createElement('a')
          a.href = URL.createObjectURL(blob)
          a.download = filename
          a.click()
          setTimeout(() => URL.revokeObjectURL(a.href), 30000)
        })
      }
    },
    locked: () => app.walk.active || app.film.on || (flight.mode() || story.on || app.live.on) && app.view !== 'orbit',
    near: () =>
      app.walk.active ? 0.06 : app.film.on ? 0.25 :
      inFrontSeat() ? 0.085 :
      ['pilot', 'gear', 'nose', 'belly'].includes(director.active)
        ? 0.025
        : 0.14,
    advance(dt, paused) {
      app.walk.clock(dt)
      app.film.advance(dt, paused)
      if (app.live.on) {
        // The deck may run fast, but the sea keeps a natural pace.
        const jump = app.pending,
          delta = paused ? 0 : Math.min(2, dt * app.rate)
        app.pending = false
        if (jump) app.jumped = true
        app.sea += paused ? 0 : Math.min(dt * app.rate, dt * 2)
        return { dt: delta, time: app.sea, jump }
      }
      if (story.on) {
        // One clock for ship, sea, aircraft and sound.
        const delta = paused || story.state().fault ? 0 : Math.min(1, dt * app.rate)
        app.sea += delta
        return { dt: delta, time: app.sea, jump: false }
      }
      if (!flight.mode()) return
      const delta =
        paused || app.ended || app.pending
          ? 0
          : Math.min(flight.duration() - flight.time(), dt * app.rate)
      const jump = app.pending
      app.pending = false
      if (jump) app.jumped = true
      if (delta) flight.advance(delta)
      if (flight.ended()) {
        app.ended = true
        api.pause(true)
        paintFlight()
      }
      if (jump || delta) shadows.redraw()
      return { dt: delta, time: 4 + flight.time() - flight.begin(), jump }
    },
    // Close views need a near plane close to the camera.
    tracking: () =>
      app.walk.active || app.film.on ||
      ((flight.mode() || story.on || app.live.on) && app.view !== 'orbit') ||
      cam.position.distanceTo(c.target) < 60,
    tick(dt, paused, advanced) {
      app.tick(dt, paused, advanced)
      intro?.pose()
      if (jet.root.visible) jet.seatView(cam)
      front(inFrontSeat(), flight, env)
    },
  }
})
