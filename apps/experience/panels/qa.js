// window.flightQA for the browser tests, with ?qa.
import * as THREE from 'three'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180

export function qaPanel(app) {
  const {
    model, cam, env, squad, jet, audio, machinery, flight, manual, director, choose, playStory, stop,
    start, seek, tractors, tow, story, people, crowd, tugPoint, job,
  } = app

  if (location.search.includes('qa'))
    window.flightQA = {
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
        contact: flight.contact.wheels.map((w) => [w.loaded, w.gap, w.mesh.visible]),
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
          .map((r) => app.parked.get(r.spot))
          .filter(Boolean)
          .map((h) => ({ type: h.type, fold: h.fold, spool: h.spool, lights: h.lights, blurred: h.craft.blurred(), pose: { ...h.craft.values }, ...h.at })),
        guest: flight.guest() && { type: flight.guest().type, number: flight.guest().number, blurred: flight.guest().blurred(), taxi: flight.guest().lit(), pose: { ...flight.guest().values }, at: flight.guest().root.getWorldPosition(V()).toArray() },
        cleared: [...app.cleared],
        lamps: structuredClone(app.lamps.state),
        deckLamps: app.deckLamps.state(),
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
          app.tick(Math.min(0.05, dt - t), false)
      },
    }
}
