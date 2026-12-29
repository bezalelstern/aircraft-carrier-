// Hangs the weapons and sends the carts by the rules of Ocean/loads.js. A load or a cart changes
// at once, without people who do it, so it waits until the camera does not see that place.
// Not after a jump in time, and not once the engines are about to start.
import * as T from 'three'
import { errands, load, still, waves } from '../../Ocean/loads.js'
import { box, overlap } from './shapes.js'

const EVERY = 12, // frames between two looks at the plan
  JUMP = 30, // seconds on deck
  FAR = 450, // metres at which nobody notices
  // Beside the main wheel, the weapons below the inner pylon: metres ahead of the aircraft's
  // origin and to its side.
  AHEAD = 1.95,
  ASIDE = 2.55

export function createArms({ weapons, fleet, model, rows, around }) {
  const view = new T.Frustum(),
    m = new T.Matrix4(),
    ball = new T.Sphere(new T.Vector3(), 9),
    eye = new T.Vector3()
  let frame = 0,
    last,
    plan = [],
    count = -1
  const sees = (x, y, z) => {
    ball.center.set(x, y, z).applyMatrix4(model.matrixWorld)
    return ball.center.distanceTo(eye) < FAR && view.intersectsSphere(ball)
  }
  // The place below an aircraft, on the side where nothing else stands.
  function beside(r, id) {
    const c = Math.cos(r.heading),
      s = -Math.sin(r.heading)
    for (const side of [1, -1]) {
      const p = { x: r.x + c * AHEAD - s * ASIDE * side, z: r.z + s * AHEAD + c * ASIDE * side, heading: r.heading },
        own = [box(p.x, p.z, p.heading, -1.35, 2.6, 0.62)]
      if (!around(r.spot, id).some((o) => o.boxes.some((b) => overlap(own[0], b)))) return p
    }
    return null
  }
  // live: {t, flights, rides} of the living deck, or null for a deck that stands still.
  function tick(cam, live, now = false) {
    if (!now && frame++ % EVERY) return
    const t = live ? live.t : null,
      jump = now || last === undefined || (last === null) !== (t === null) || (t !== null && (t < last || t - last > JUMP))
    last = t
    if (live && (jump || live.flights.length !== count)) (plan = waves(live.flights)), (count = live.flights.length)
    cam.updateMatrixWorld()
    eye.setFromMatrixPosition(cam.matrixWorld)
    view.setFromProjectionMatrix(m.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse))
    const all = new Map(fleet.rows().map((r) => [r.modex, r]))
    let changed = false
    for (const id of new Set([...all.keys(), ...weapons.crafts.map((c) => c.modex)])) {
      const want = live ? load(id, t, { ...live, plan }) : { kind: still(id) },
        r = all.get(id)
      if (weapons.has(id) === want.kind) continue
      if (jump || want.must || !weapons.has(id) || !r || !sees(r.at.x, r.at.y + 2, r.at.z)) changed = weapons.give(id, want.kind) || changed
    }
    if (changed) weapons.refresh()
    const there = new Map(rows().filter((r) => /^aircraft /.test(r.label) && Math.abs(r.dy) < 0.5).map((r) => [r.label.slice(9), r]))
    for (const e of errands(t, plan)) {
      const cart = weapons.cart(e.cart),
        // An aircraft that moves, leaves or already carries its bombs has no cart beside it.
        r = there.get(e.to),
        place = (r && beside(r, e.cart)) || null,
        at = place || cart.home
      const same = Math.hypot(cart.x - at.x, cart.z - at.z) < 0.05 && cart.full === e.full
      if (same) continue
      const gone = cart.to && (!there.get(cart.to) || Math.hypot(there.get(cart.to).x - cart.by.x, there.get(cart.to).z - cart.by.z) > 0.05)
      if (jump || e.must || gone || (!sees(cart.x, 20.5, cart.z) && !sees(at.x, 20.5, at.z))) {
        cart.to = place ? e.to : null
        cart.by = place ? { x: r.x, z: r.z } : null
        weapons.send(cart, at, e.full)
      }
    }
  }
  return { tick }
}
