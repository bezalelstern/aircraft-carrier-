// window.flightQA for the browser tests, with ?qa.
import * as THREE from 'three'
import { renderer } from '../../film/offline.js'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180

export function qaPanel(app) {
  const {
    model, cam, c, env, squad, jet, audio, machinery, flight, manual, director, choose, playStory, stop,
    start, seek, tractors, tow, story, people, crowd, tugPoint, job,
  } = app

  if (location.search.includes('qa'))
    window.flightQA = {
      // The film renderer, made when render.py asks for it
      film: () => renderer(app, { start, stop, seek, refresh: () => app.tick(0, false), root: jet.root, people: () => people.state() }),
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
      app, // for tools/deck-map.py
      parts: machinery.parts,
      root: jet.root,
      people: () => people.state(),
      refresh: () => app.tick(0, false),
      live: app.live,
      startLive: app.startLive,
      crowd: (n) => (people.count(n), crowd(0), people.state()),
      state: () => ({
        mode: flight.mode(),
        t: flight.time(),
        view: app.view,
        active: director.active,
        eye: cam.position.toArray(),
        rate: app.rate,
        quality: app.quality,
        nodes: jet.count,
        jet: jet.root.position.toArray(),
        wet: env().wet,
        spray: flight.spraying(),
        smoke: flight.smoking(),
        // Wheels of the E-2D or MH-60 that flies.
        guestContact: flight.guest()?.shades.wheels.map((w) => [w.loaded, w.gap, w.mesh.visible]),
        contact: flight.contact.wheels.map((w) => [w.loaded, w.gap, w.mesh.visible]),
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
        signal: jet.signal() || flight.guest()?.signal(),
        identified: jet.identified(),
        shows: flight.shows(),
        aid: flight.aid.state(),
        ball: flight.ball(),
        hawkeyes: squad
          .rows()
          .map((r) => app.parked.get(r.spot))
          .filter(Boolean)
          .map((h) => ({ type: h.type, fold: h.fold, spool: h.spool, lights: h.lights, blurred: h.craft.blurred(), pose: { ...h.craft.values }, ...h.at })),
        guest: flight.guest() && { type: flight.guest().type, number: flight.guest().number, blurred: flight.guest().blurred(), taxi: flight.guest().lit(), pose: { ...flight.guest().values }, at: flight.guest().root.getWorldPosition(V()).toArray() },
        cleared: [...app.cleared],
        lamps: structuredClone(app.lamps.state),
        deckLamps: app.deckLamps.state(),
      }),
      td: () => flight.solve(flight.mode()).sum.td,
      smoking: () => flight.smoking(),
      // The first parked aircraft of a type: 'F18F', 'E2D' or 'MH60'.
      row: (type) => {
        const r = type === 'F18F' ? app.fleet.rows().find((q) => /^H/.test(q.spot)) || app.fleet.rows()[0] : squad.rows().find((q) => q.type.startsWith(type))
        return { spot: r.spot, x: r.at.x, z: r.at.z, heading: r.heading * D }
      },
      // Put the camera anywhere: eye and target in metres ahead, up and to starboard of the
      // aircraft that flies or is under control, or of a point on the ship.
      look: (eye, to, fov = 40, from) => {
        const base = from ? model : flight.mode() ? flight.subject().root : manual.spot ? jet.root : app.parked.list()[0]?.craft.root || model,
          o = V(...(from || [0, 0, 0]))
        choose('orbit')
        base.updateWorldMatrix(true, false)
        cam.position.copy(base.localToWorld(V(...eye).add(o)))
        app.c.target.copy(base.localToWorld(V(...to).add(o)))
        cam.fov = fov
        cam.near = 0.05
        cam.lookAt(app.c.target)
        cam.updateProjectionMatrix()
      },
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
          app.tick(Math.min(0.05, dt - t), false)
      },
    }
}
