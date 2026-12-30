// What the benchmark shows, one scenario at a time. Each starts from the same state.
import * as THREE from 'three'
import { $ } from '../panels/ui.js'

const D = Math.PI / 180
const click = (selector) => document.querySelector(selector).click()

// Back to: parked aircraft, sunset, gentle swell, golden camera, nothing moving.
export function reset(app) {
  const { api, cam } = app
  app.film.end()
  if (app.live.on || app.story.on || app.flight.mode()) app.stop()
  app.film.setLook(false)
  app.watch = null
  click('[data-deck=parked]')
  click('#crewCount [data-n="60"]')
  $('sunset').click()
  $('swell').click()
  app.lamps.mode('all', 'auto')
  app.speed(1)
  api.play()
  app.choose('orbit')
  app.c.enabled = true
  // Before the view: it chooses its lens by the shape of the picture.
  cam.aspect = 16 / 9
  cam.clearViewOffset()
  cam.up.set(0, 1, 0)
  cam.near = 0.25
  app.cameraView('Golden')
}

// The nose wheel of the first parked F/A-18F, seen from a few metres away.
function wheel(app) {
  const r = app.fleet.rows()[0],
    h = r.heading * D,
    ahead = new THREE.Vector3(Math.cos(h), 0, -Math.sin(h)),
    target = new THREE.Vector3(r.at.x, r.at.y + 0.6, r.at.z).addScaledVector(ahead, 5.6).add(app.model.position),
    side = new THREE.Vector3(Math.cos(h + 65 * D), 0, -Math.sin(h + 65 * D)),
    eye = target.clone().addScaledVector(side, 4.5)
  eye.y += 0.5
  app.api.stand(eye, target, 34)
}

export const scenarios = [
  { id: 'ship', name: 'Whole ship', all: true, setup: () => {} },
  { id: 'deck', name: 'Flight deck, parked aircraft', all: true, setup: (app) => app.cameraView('Deck') },
  { id: 'wheel', name: 'Close-up of a nose wheel', setup: wheel },
  {
    id: 'launch',
    name: 'Launch with afterburner',
    all: true,
    setup(app) {
      app.start('launch')
      app.seek(4)
      app.choose('director')
    },
  },
  {
    id: 'landing',
    name: 'Landing approach',
    setup(app) {
      app.start('landing')
      app.seek(app.flight.solve('landing').sum.td - 9)
      app.choose('director')
    },
  },
  {
    id: 'living',
    name: 'Living deck',
    async setup(app, until) {
      app.startLive()
      await until(() => app.live.ready, 60)
      app.live.go(app.live.zero - 5)
    },
  },
  {
    id: 'night',
    name: 'Night, all lights',
    setup(app) {
      app.cameraView('Deck')
      $('night').click()
      app.lamps.mode('all', 'on')
    },
  },
  {
    id: 'storm',
    name: 'Storm',
    setup(app) {
      app.cameraView('Low')
      $('gale').click()
    },
  },
  { id: 'film', name: 'The film, eight shots', kind: 'film', seconds: 15, setup: (app) => app.film.play() },
]

// Everything on medium, three scenarios also on light and high, and the first once more.
export function plan() {
  const runs = scenarios.map((s) => ({ ...s, quality: 'medium' }))
  for (const quality of ['light', 'high']) runs.push(...scenarios.filter((s) => s.all).map((s) => ({ ...s, quality })))
  runs.push({ ...scenarios[0], quality: 'medium', again: true })
  return runs
}

// Find what limits a slow view: the same scenario with one thing changed at a time.
// scale: share of the width and height. parts: taken away by Ocean/experiments.js.
export const experiments = [
  { id: 'base', name: 'as it is' },
  { id: 'pixels75', name: '75% of the width and height', scale: 0.75 },
  { id: 'pixels66', name: '66% of the width and height', scale: 2 / 3 },
  { id: 'pixels50', name: '50% of the width and height', scale: 0.5 },
  { id: 'pixels35', name: '35% of the width and height', scale: 0.35 },
  { id: 'light', name: 'Light quality', quality: 'light' },
  { id: 'high', name: 'High quality', quality: 'high' },
  { id: 'lens', name: 'no lens effects', lens: 'mobile' },
  { id: 'mirror', name: 'no sea reflection', parts: ['mirror'] },
  { id: 'shadows', name: 'no sun shadows', parts: ['shadows'] },
  { id: 'hard', name: 'hard-edged shadows', parts: ['hardShadows'] },
  { id: 'environment', name: 'no surrounding light', parts: ['environment'] },
  { id: 'filtering', name: 'no anisotropic filtering', parts: ['filtering'] },
  { id: 'lambert', name: 'simple materials, no textures', parts: ['lambert'] },
  { id: 'flat', name: 'unlit materials, no textures', parts: ['flat'] },
  { id: 'sea', name: 'no sea', parts: ['sea'] },
  { id: 'sky', name: 'no sky', parts: ['sky'] },
  { id: 'ship', name: 'no ship', parts: ['ship'] },
  { id: 'aircraft', name: 'no aircraft', parts: ['aircraft'] },
  { id: 'people', name: 'no people', crew: 0 },
  { id: 'lamps', name: 'no lamps', lamps: 'off' },
  { id: 'paused', name: 'time stands still', paused: true },
  { id: 'combined', name: 'combined: 75% size, no sun shadows, simple materials', scale: 0.75, parts: ['shadows', 'lambert'] },
  { id: 'again', name: 'as it is (again)' },
]
export function limitPlan(only = experiments) {
  return ['deck', 'launch', 'night'].flatMap((id) => {
    const s = scenarios.find((x) => x.id === id)
    return only.map((w) => ({ ...s, quality: w.quality ?? 'medium', seconds: 5, off: w.id, change: w, name: `${s.name}: ${w.name}` }))
  })
}
// The page was loaded without antialiasing: the same three scenes as they are.
export const noaaPlan = () => limitPlan([{ id: 'noaa', name: 'no antialiasing' }])

// What each layer of secondary motion of the crew costs, in the same four shots of First Light: ?bench=secondary.
// Everything on, one layer left out at a time, all left out, and everything on again.
const LAYERS = ['wind', 'jet', 'straps', 'recovery']
export const secondaryPlan = () => [['full_fl_tracking', '04'], ['full_fl_fire', '11'], ['full_fl_silhouette', '13'], ['paddles', '36']].flatMap(([id, n]) => [
  { id: 'base', name: 'secondary motion on', secondary: 'on' },
  ...LAYERS.slice(0, 3).map((k) => ({ id: 'no-' + k, name: 'without ' + k, secondary: LAYERS.filter((q) => q !== k).join() })),
  { id: 'off', name: 'secondary motion off', secondary: 'off' },
  { id: 'again', name: 'secondary motion on (again)', secondary: 'on' },
].map((w) => ({ id: 'shot' + n, kind: 'film', quality: 'medium', seconds: 6, off: w.id, change: w, name: `Shot ${n}: ${w.name}`, setup: (app) => app.film.play(0, app.film.loop(id)) })))
