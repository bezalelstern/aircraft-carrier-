// First-person deck walk, with separate player state and camera presentation.
// No new physics engine, meshes or collision scans: reuse the ship-local deck grid,
// existing obstacle outlines and the ship's model transform.
import * as THREE from 'three'
import { outline } from './shapes.js'
import { createWalker, WALK } from './walk-motion.js'
import { createWalkUI } from './walk-ui.js'

const V = () => new THREE.Vector3()
const movement = new Set(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight', 'KeyC', 'Space'])
const editable = (target) => target?.matches?.('input,select,textarea,[contenteditable=true]')

export function createDeckWalk(app, { supported }) {
  const { model, cam, c, api, links, height } = app
  const canvas = api.renderer.domElement, keys = new Set(), touch = {}
  const local = V(), direction = V(), target = V(), world = V(), rotation = new THREE.Quaternion()
  let active = false, before, wallDT, drag = null, locked = false
  let lastRespawns = 0, message = '', inland = false

  // Ground lookups are in the same metre coordinate system as tractors. Bound the
  // grid first (the existing grid lookup assumes its inputs are in range).
  const walkable = (x, z) =>
    x >= -20 && x < 360 && z >= -60 && z < 60 && height(x, z) > -0.02 && supported(x, z)
  // Several metres from every edge, the deck hides the water beside the hull.
  const around = [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [3, -3], [-3, 3], [-3, -3]]
  function shelter(on) {
    inland = on
    api.shelter(on)
  }
  function obstacles() {
    const list = links.obstacles.around({ part: 'high', dy: 0 }).map((o) => ({
      ...o, kind: o.spot != null || /^(aircraft |E2D |MH60S )/.test(o.label) ? 'aircraft' : 'equipment',
    }))
    // The shared parked rows know about live F/A-18Fs and tractors. The living
    // E-2D/MH-60 guests instead use their own rig, so replace their parked outline.
    for (const g of app.live?.on ? app.live.guests() : []) {
      const label = g.type + ' ' + g.id
      const i = list.findIndex((o) => o.label === label)
      if (i >= 0) list.splice(i, 1)
      if (Math.abs(g.p.y) < 1.8) {
        const kind = g.type + (g.p.fold > 0.98 ? '_folded' : '_spread')
        list.push({ label, kind: 'aircraft', boxes: outline(kind, 'high', g.p.x, g.p.z, g.p.heading) })
      }
    }
    // The manually flown rig isn't always in the parked rows. Block it while it
    // is low enough to reach the player. The same conservative wing rectangles apply.
    if (app.flight.mode()) {
      const guest = app.flight.guest(), root = app.flight.subject()?.root
      if (root?.visible) {
        model.updateWorldMatrix(true, false)
        model.worldToLocal(root.getWorldPosition(world))
        if (Math.abs(world.y - WALK.deckY) < 2) {
          model.getWorldQuaternion(rotation).invert().multiply(root.getWorldQuaternion(new THREE.Quaternion()))
          direction.set(1, 0, 0).applyQuaternion(rotation)
          const heading = Math.atan2(-direction.z, direction.x)
          const kind = guest ? guest.type + '_spread' : 'F18F_' + (app.flight.spread() ? 'spread' : 'folded')
          list.push({ label: 'moving aircraft', kind: 'aircraft', boxes: outline(kind, 'high', world.x, world.z, heading) })
        }
      }
    }
    const solid = list.flatMap(({ label, kind, boxes }) => boxes.map((box) => ({ label, kind, box })))
    // places() exposes ship-local positions owned by the crew. Read only, and
    // take a numeric snapshot once per player step, never mutate their vectors.
    const people = app.people?.count?.() === 0 ? [] : app.people?.places?.() || []
    for (const { x, z } of people) {
      if (Number.isFinite(x) && Number.isFinite(z))
        solid.push({ label: 'crew member', kind: 'person', circle: { x, z, radius: WALK.personRadius } })
    }
    return solid
  }
  const motion = createWalker({ supported: walkable, obstacles })
  const s = motion.state
  function clear() {
    keys.clear()
    Object.assign(touch, { forward: 0, side: 0, run: false, crouch: false, jump: false, jumpQueued: false })
    drag = null
  }
  function releaseInput() {
    ui.resetInput()
    s.vx = s.vz = 0
  }
  function aim() {
    model.updateWorldMatrix(true, false)
    local.set(s.x, s.y + s.eye + s.bob, s.z)
    cam.position.copy(model.localToWorld(local))
    const cp = Math.cos(s.pitch)
    direction.set(Math.cos(s.yaw) * cp, Math.sin(s.pitch), Math.sin(s.yaw) * cp)
    direction.transformDirection(model.matrixWorld)
    target.copy(cam.position).addScaledVector(direction, 8)
    c.target.copy(target)
    c.enabled = false
    cam.up.set(0, 1, 0) // Keep the ocean horizon level; the feet still ride with the deck.
    cam.lookAt(target)
    const fov = cam.aspect < 0.8 ? 78 : 65
    if (cam.fov !== fov) { cam.fov = fov; cam.updateProjectionMatrix() }
    cam.updateMatrixWorld()
    shelter(!s.falling && around.every(([dx, dz]) => walkable(s.x + dx, s.z + dz)))
  }
  function enter(event) {
    if (active) return leave(true)
    if (app.film?.on) return
    if (!motion.respawn(undefined, false)) {
      ui.entry.textContent = 'No clear deck position — try again'
      return
    }
    before = { key: app.view, pos: cam.position.clone(), target: c.target.clone(), up: cam.up.clone(), fov: cam.fov, near: cam.near, skipQuiet: app.live?.skipQuiet }
    app.choose('orbit')
    app.watch = null
    app.fold(true)
    c.enabled = false
    active = true
    clear()
    if (app.tractors?.input) Object.assign(app.tractors.input, { drive: 0, steer: 0 })
    if (app.live) app.live.skipQuiet = false
    lastRespawns = s.respawns
    message = ''
    ui.show(true)
    aim()
    // Pointer lock is optional: touch and embedded/offline viewers can use drag.
    if (event?.isTrusted && matchMedia('(pointer:fine)').matches && canvas.requestPointerLock) {
      try { const p = canvas.requestPointerLock(); p?.catch?.(() => {}) } catch {}
    }
    canvas.tabIndex = -1
    canvas.focus({ preventScroll: true })
  }
  function leave(restore = true) {
    if (!active) return
    active = false
    shelter(false)
    if (app.live && before.skipQuiet !== undefined) app.live.skipQuiet = before.skipQuiet
    wallDT = undefined
    locked = false
    if (document.pointerLockElement === canvas) document.exitPointerLock?.()
    ui.show(false)
    cam.up.copy(before.up)
    cam.fov = before.fov
    cam.near = before.near
    cam.position.copy(before.pos)
    c.target.copy(before.target)
    cam.updateProjectionMatrix()
    c.enabled = true
    if (restore) app.choose(before.key || 'orbit')
    if (c.enabled) c.update()
  }
  function reset() {
    if (!active) return
    if (motion.respawn()) { message = 'Returned to a clear deck spot'; aim() }
    else message = 'No clear deck position — try again'
  }

  const ui = createWalkUI({ enter, exit: () => leave(true), reset, input: touch, clear })
  clear()
  addEventListener('keydown', (event) => {
    if (!active || editable(event.target) || event.ctrlKey || event.metaKey || event.altKey) return
    const code = event.code
    if (!movement.has(code) && code !== 'Escape' && code !== 'KeyR') return
    event.preventDefault()
    event.stopImmediatePropagation() // Don't drive a tractor or step the flight timeline.
    if (code === 'Escape') leave(true)
    else if (code === 'KeyR' && !event.repeat) reset()
    else {
      if (code === 'Space' && !keys.has(code)) touch.jumpQueued = true
      keys.add(code)
    }
  }, true)
  // Keyup can also clear a pre-existing held tractor key.
  addEventListener('keyup', (event) => keys.delete(event.code), true)
  addEventListener('blur', releaseInput)
  document.addEventListener('visibilitychange', () => { if (document.hidden) releaseInput() })
  document.addEventListener('pointerlockchange', () => {
    if (!active) return
    if (document.pointerLockElement === canvas) locked = true
    else if (locked) leave(true)
  })
  document.addEventListener('mousemove', (event) => {
    if (active && document.pointerLockElement === canvas)
      motion.look(event.movementX * 0.0024, -event.movementY * 0.0024)
  })
  canvas.addEventListener('pointerdown', (event) => {
    if (!active || document.pointerLockElement === canvas || drag || event.button !== 0) return
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY }
    canvas.setPointerCapture(event.pointerId)
    event.preventDefault()
  })
  canvas.addEventListener('pointermove', (event) => {
    if (!active || drag?.id !== event.pointerId) return
    motion.look((event.clientX - drag.x) * 0.004, -(event.clientY - drag.y) * 0.004)
    drag.x = event.clientX; drag.y = event.clientY
  })
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(k, (event) => { if (drag?.id === event.pointerId) drag = null })
  const held = (...codes) => codes.some((key) => keys.has(key))
  const axis = (positive, negative) => Number(held(...positive)) - Number(held(...negative))
  function update(simDT = 0) {
    const dt = wallDT ?? simDT
    wallDT = undefined
    if (!active) return
    if (app.film?.on) return leave(false)
    motion.step(dt, {
      forward: touch.forward + axis(['KeyW', 'ArrowUp'], ['KeyS', 'ArrowDown']),
      side: touch.side + axis(['KeyD', 'ArrowRight'], ['KeyA', 'ArrowLeft']),
      run: touch.run || held('ShiftLeft', 'ShiftRight'),
      crouch: touch.crouch || held('KeyC'),
      jump: touch.jumpQueued || touch.jump || held('Space'),
      reducedMotion: matchMedia('(prefers-reduced-motion: reduce)').matches,
    })
    if (dt > 0) touch.jumpQueued = false
    if (s.respawns !== lastRespawns) {
      message = 'Returned to a clear deck spot'
      lastRespawns = s.respawns
    }
    aim()
    ui.note(s.falling ? 'Overboard — returning to deck…' : s.block ? 'Blocked by ' + s.block : message)
    if (s.block || s.falling || Math.hypot(s.vx, s.vz) > 0.1) message = ''
  }
  return {
    get active() { return active },
    enter, leave, reset, update,
    clock: (dt) => { wallDT = active ? dt : undefined },
    // Read-only diagnostics, used by the browser test via the existing QA app.
    state: () => ({ ...s, active, eyeWorld: cam.position.toArray(), support: walkable(s.x, s.z), inland }),
  }
}
