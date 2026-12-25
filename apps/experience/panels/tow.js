// Tractors: driving by hand and towing an F/A-18F.
import { box } from '../obstacles.js'
import * as THREE from 'three'
import { $ } from './ui.js'
import { TUG } from '../shapes.js'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180
const { clamp } = THREE.MathUtils

export function towPanel(app) {
  const {
    fleet, jet, height, links, manual, moved, overrides, last, focus, follow, stop, spots,
    spotLabel, listSpots, deckPoint, swap, release, tractors, tow,
  } = app

  const tugPoint = () => {
    const t = tractors.current()
    return V(t.x, 20 + t.dy, t.z)
  }
  let tugFollows = true
  function followTug() {
    const t = tractors.current()
    if (!t) return
    if (!tugFollows) app.watch = null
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
    if (app.watch === towPoint) {
      app.watch = tractors.current() ? tugPoint : null
      if (app.watch) last.copy(app.watch())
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
      block = obstacleAt([...line, box(end.x, end.z, end.heading, free[0].back, TUG.front, TUG.half)], craft)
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
    app.dirtyRiders = true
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
    app.watch = null
    dropTow()
    moved.clear()
    overrides()
    tractors.reset(true)
    app.dirtyRiders = true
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

  Object.assign(app, { tugPoint, job, towed, listTow, dropTow, work, paintTug })
}
