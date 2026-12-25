// What is heard from the deck itself: running aircraft, tractors, people, sea and wind.
import * as THREE from 'three'
import { $ } from './ui.js'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180

export function soundPanel(app) {
  const {
    model, cam, fleet, env, getDeck, audio, flight, director, story, tow, tractors, people,
  } = app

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
    const live = app.live?.on && app.live.ready ? app.live : null,
      hauls = (t) => (live ? live.at(t.id).state === 'tow' : t.name === pulling),
      s = story.on ? story.state() : null,
      ops = getDeck() === 'flight',
      pulling = s ? (['towed', 'pushed'].includes(s.state) ? 'T1' : null) : tow.load()?.tractor?.name,
      driven = tractors.current()
    audio.world.frame({
      cam: ear.cam,
      right: ear.right,
      ahead: ear.ahead,
      dt,
      paused,
      rate: app.rate,
      inside: !!flight.mode() && director.active === 'pilot',
      over: audio.over(),
      speed: +$('speed').value * 0.514,
      storm: env().storm,
      // The two aircraft that wait at catapult 2 with flashing lights have running engines.
      jets: fleet
        .rows()
        .filter((r) => r.active && (live ? r.at.y < 60 && r.spot !== live.flight()?.jet : !app.shownJets.get(r.spot)?.hidden))
        .map((r) => ({ id: r.spot, x: r.at.x, y: r.at.y, z: r.at.z, heading: r.heading * D })),
      tractors: tractors.list.map((t) => {
        const at = lastTug.get(t.id) || { x: t.x, z: t.z, v: 0 },
          v = dt > 0 ? Math.min(12, Math.hypot(t.x - at.x, t.z - at.z) / dt) : at.v
        lastTug.set(t.id, { x: t.x, z: t.z, v })
        const works = t === driven || !!t.route || v > 0.02 || hauls(t)
        return { id: t.id, x: t.x, y: t.dy, z: t.z, v, on: works || (ops && STANDBY.includes(t.name)), pull: hauls(t) }
      }),
      starting: s && s.engines > 0 && s.engines < 1 && s.state === 'starting' ? { x: s.at.x - 2, z: s.at.z + 6, spool: s.engines } : null,
      people: people.places(),
    })
  }

  Object.assign(app, { hearDeck })
}
