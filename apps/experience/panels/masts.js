// Navigation radars, folding antennas and the searchlight.
import * as THREE from 'three'
import { $, make, button, slider } from './ui.js'

const V = () => new THREE.Vector3(),
  D = Math.PI / 180,
  degrees = (v) => Math.round(v) + '°'

export function mastsPanel(app) {
  const { model, machinery, focus } = app,
    { parts } = machinery,
    radars = [parts.radar_starboard, parts.radar_port],
    lamp = parts.searchlight
  // from: where the camera stands, in degrees from the bow to port
  const view = (list, from, distance) => () => {
    const p = V()
    for (const part of list) p.add(model.worldToLocal(part.node.getWorldPosition(V())).divideScalar(list.length))
    p.y -= 1.6
    focus(() => p, (from - 38) * D, distance, 0.3)
  }
  const card = (name, status, ...buttons) =>
    make('div', { className: 'card' }, make('div', { className: 'row' }, make('span', {}, name, status), ...buttons))

  // They turn from the start, unless the device asks for less motion.
  let turning = !matchMedia('(prefers-reduced-motion: reduce)').matches
  const pace = make('small'),
    turn = button('Turn', () => {
      turning = !turning
      paintRadars()
    })
  function paintRadars() {
    turn.textContent = turning ? 'Stop' : 'Turn'
    pace.textContent = turning ? '24 turns a minute' : 'Stopped'
  }
  paintRadars()
  $('radars').append(card('Navigation radars', pace, button('Look', view(radars, 180, 19)), turn))

  const rows = {}
  for (const [id, name] of [
    ['whip_aft', 'Aft antenna'],
    ['whip_forward', 'Forward antenna'],
  ]) {
    const part = parts[id],
      status = make('small'),
      down = () => (part.run ? part.run.to > part.run.from : part.value > part.max / 2),
      look = view([part], 128, 40),
      act = button('Fold', () => {
        look()
        machinery.go(id, down() ? 0 : part.max)
      })
    $('antennas').append(card(name, status, button('Look', look), act))
    rows[id] = () => {
      act.textContent = down() ? 'Raise' : 'Fold'
      status.textContent =
        part.value < 0.5 ? 'Upright' : part.value > part.max - 0.5 ? 'Folded outward' : degrees(part.value)
    }
    rows[id]()
  }

  let goal = 0
  const where = make('small'),
    box = card('Searchlight', where, button('Look', view([lamp], 228, 9)))
  slider(box, 'Bearing', { min: lamp.min, max: lamp.max, step: 1, value: 0, format: degrees }, (v) => (goal = v))
  $('searchlight').append(box)
  rows.searchlight = () => (where.textContent = 'At ' + degrees(lamp.value))
  rows.searchlight()

  Object.assign(app, {
    paintMasts: (id) => rows[id]?.(),
    // Once per step of the scene.
    stepMasts(dt) {
      if (!dt) return
      if (turning) for (const r of radars) machinery.set(r.id, (r.value + (dt * 360) / r.duration) % 360)
      const left = goal - lamp.value,
        most = ((lamp.max - lamp.min) / lamp.duration) * dt
      if (left) machinery.set('searchlight', Math.abs(left) <= most ? goal : lamp.value + Math.sign(left) * most)
    },
  })
}
