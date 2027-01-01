// What is heard from the deck itself: running aircraft, tractors, people, sea and wind.
import { machinePositions } from '../sound/machines.js'
import * as THREE from 'three'
import { $ } from './ui.js'
import { collectPropulsion } from '../sound/propulsion.js'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180

export function soundPanel(app) {
  const {
    model, cam, fleet, env, getDeck, audio, flight, director, story, tow, tractors, people, jet, manual, flyers,
  } = app

  // Everything on deck that makes a sound by itself, once per frame.
  const positions = machinePositions(app)
  const STANDBY = ['T1', 'T6'], // tractors that wait with a running engine during flight operations
    lastTug = new Map(),
    ear = { at: V(), cam: V(), right: V(), ahead: V(), turn: new THREE.Quaternion() }
  function hearDeck(dt, paused) {
    if (!audio.on || !audio.world) return
    model.updateWorldMatrix(true, false)
    model.worldToLocal(ear.cam.copy(cam.position))
    model.getWorldQuaternion(ear.turn).invert().multiply(cam.quaternion)
    ear.right.set(1, 0, 0).applyQuaternion(ear.turn)
    ear.ahead.set(0, 0, -1).applyQuaternion(ear.turn)
    const live = app.live?.on && app.live.ready ? app.live : null,
      hauls = (t) => (live ? live.at(t.id).state === 'tow' : t.name === pulling),
      s = story.on ? story.state() : null,
      ops = getDeck() === 'flight',
      pulling = s ? (['towed', 'pushed'].includes(s.state) ? 'T1' : null) : tow.load()?.tractor?.name,
      driven = tractors.current()
    const sky = env()
    // Rigged guest aircraft and static/instanced jets use the same spatial mixer.
    // The main flight remains on flight.hear; its modex is excluded from this bed.
    const parked = live ? [] : app.parked.list().filter(h => h.craft.root.visible && h.craft !== flight.guest()).map(h => {
      const p = model.worldToLocal(h.craft.root.getWorldPosition(ear.at))
      return { id: h.row.spot, type: h.type, x: p.x, y: p.y + h.craft.sink, z: p.z, heading: h.craft.root.rotation.y, spool: h.spool }
    })
    const jets = collectPropulsion({
      rows: fleet.rows(), live, flightId: live?.flight()?.jet,
      guests: live?.guests() || [], parked,
      hidden: spot => app.shownJets.get(spot)?.hidden,
    })
    audio.world.frame({
      cam: ear.cam,
      right: ear.right,
      ahead: ear.ahead,
      dt,
      paused: paused || document.hidden,
      machines: positions(), live, jump: app.jumped,
      rate: app.rate,
      inside: !!flight.mode() && director.active === 'pilot',
      over: audio.over(),
      speed: +$('speed').value * 0.514,
      storm: sky.storm, flash: sky.flash, lightning: sky.lightning, skyTime: app.api.time(),
      jets,
      tractors: tractors.list.map((t) => {
        const at = lastTug.get(t.id) || { x: t.x, z: t.z, v: 0 },
          v = dt > 0 ? Math.min(12, Math.hypot(t.x - at.x, t.z - at.z) / dt) : at.v
        lastTug.set(t.id, { x: t.x, z: t.z, v })
        const works = t === driven || !!t.route || v > 0.02 || hauls(t)
        return { id: t.id, x: t.x, y: t.dy, z: t.z, v, on: works || (ops && STANDBY.includes(t.name)), pull: hauls(t) }
      }),
      starting: s && s.engines > 0 && s.engines < 1 && s.state === 'starting' ? { x: s.at.x - 2, z: s.at.z + 6, spool: s.engines } : null,
      call: flight.called(),
      people: people.places(),
      crew: people.soundRows(ear.cam),
    })
    const jump = app.jumped
    hearCrafts(dt, paused, live)
    // The loudspeaker of the island: metres forward, up and to starboard.
    const horn = ear.at.set(85, 35, 19).sub(ear.cam),
      far = horn.length()
    audio.pa.update(far, horn.dot(ear.right) / Math.max(1, far), paused || document.hidden || (!!flight.mode() && director.active === 'pilot'),
      { live, dt, rate: app.rate, jump })
  }

  // Wing fold, gear, hook, canopy and flaps of every aircraft that is drawn with moving parts.
  // The sound follows the pose, so a jump of the clock must not sound like a movement.
  let source = null,
    second = 0
  function hearCrafts(dt, paused, live) {
    const now = live ? 'live' : story.on ? 'story' : flight.mode() || manual.spot,
      jumped = app.jumped || now !== source || (live && Math.abs(live.t - second - dt) > 0.5)
    source = now
    second = live ? live.t : 0
    app.jumped = false
    if (jumped || paused || (!live && flight.mode() && app.ended)) audio.mechanisms.reset()
    if (paused) return
    const crafts = new Map()
    if (live) for (const { id, craft } of live.rigged()) crafts.set(id, craft)
    else for (const craft of [...(flight.mode() || manual.spot || story.on ? [jet] : []), ...Object.values(flyers), ...app.parked.list().map((h) => h.craft)]) crafts.set(craft.root, craft)
    const mine = director.active === 'pilot' && flight.mode() ? flight.subject().root : null,
      rows = []
    for (const [id, craft] of crafts) {
      if (!craft.root.visible) continue
      const at = model.worldToLocal(craft.root.getWorldPosition(ear.at)).sub(ear.cam),
        distance = at.length()
      rows.push({ id, type: craft.type || 'F18F', pose: craft.values, distance, pan: at.dot(ear.right) / Math.max(distance, 4), inside: craft.root === mine })
    }
    audio.mechanisms.frame(rows, dt)
  }

  Object.assign(app, { hearDeck })
}
