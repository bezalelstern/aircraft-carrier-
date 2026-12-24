// Parked E-2D and MH-60 under control.
import * as THREE from 'three'
import { $, make, button, slider, percent } from './ui.js'

const V = (...args) => new THREE.Vector3(...args)
const D = Math.PI / 180

export function airwingPanel(app) {
  const { cam, squad, audio, flight, manual, overrides, focus, stop, deckPoint, release } = app

  // Clear places for spread Hawkeye wings: along the landing area.
  const openDeck = () => {
    const t = flight.recovery
    return [70, 45, 95, 20, 120, 145].map((s) => {
      const p = V(s, 0, 0).applyAxisAngle(V(0, 1, 0), t.a).add(t.p)
      return { x: p.x, z: p.z, heading: t.a }
    })
  }
  const isHelo = (r) => r.type !== 'E2D'
  const lookOther = (r) => {
    const h = app.parked.get(r.spot),
      at = h?.at || { x: r.at.x, z: r.at.z, heading: r.heading * D }
    focus(deckPoint(at.x, at.z), at.heading, h && !isHelo(r) ? 40 : r.type === 'E2D' ? 34 : 25)
  }
  // Do something with a parked E-2D or MH-60. act returns false when there is no room.
  function handle(r, act) {
    stop()
    const h = app.parked.take(r),
      done = act(h) !== false,
      span = isHelo(r) ? 'a rotor 16.4 m wide' : 'wings 24.6 m wide'
    $('otherNote').textContent = !done
      ? `No open deck for ${span}. Lower the barricade, or clear the landing area.`
      : h.moved && !h.wanted
        ? 'There is no room between the parked aircraft, so it stands in the landing area. It goes back when it is folded and released.'
        : ''
    overrides()
    listOthers()
    return h
  }
  function openOther(r) {
    const h = app.parked.get(r.spot)
    if (h?.open) {
      // Closing puts it back as it was parked.
      app.parked.release(r.spot)
      $('otherNote').textContent = ''
      overrides()
      return listOthers()
    }
    release()
    for (const o of app.parked.list()) o.open = o.taxi = false
    handle(r, (x) => void (x.open = true))
    lookOther(r)
  }
  const HELO = [['stabilator', 'Tailplane', 0, 1]]
  const SURFACES = [
    ['flaps', 'Flaps', 0, 1],
    ['roll', 'Ailerons', -1, 1],
    ['rudder', 'Rudders', -1, 1],
    ['pitch', 'Elevators', -1, 1],
    ['hook', 'Tail hook', 0, 1],
    ['launch_bar', 'Launch bar', 0, 1],
    ['gear', 'Gear retract', 0, 1],
  ]
  function listOthers() {
    const card = (r) => {
      const h = app.parked.get(r.spot),
        what = isHelo(r) ? 'rotor' : 'wings',
        spread = h ? !h.wanted : r.kind.endsWith('_spread'),
        toggle = (name, on, run) => {
          const b = button(name, run)
          b.setAttribute('aria-pressed', !!on)
          return b
        },
        box = make(
          'div',
          { className: 'card' },
          make(
            'div',
            { className: 'row' },
            make('span', { textContent: `${r.type === 'E2D' ? 'E-2D' : 'MH-60' + r.type.at(-1)} ${r.number}` }),
            button('Look', () => lookOther(r)),
            button(h?.open ? 'Release' : 'Control', () => openOther(r)),
          ),
          make(
            'div',
            { className: 'row' },
            button((spread ? 'Fold ' : 'Spread ') + what, () => {
              const x = handle(r, (o) => app.parked.fold(o, spread ? 1 : 0, openDeck()))
              if (!x.wanted) lookOther(r)
            }, { className: 'go' }),
            button(h?.engines ? 'Stop engines' : 'Start engines', () => handle(r, (o) => app.parked.engines(o, !o.engines, openDeck()))),
          ),
        )
      if (!h?.open) return box
      box.append(
        make(
          'div',
          { className: 'row' },
          toggle('Exterior lights', h.lights, () => handle(r, (o) => void (o.lights = !o.lights))),
          toggle(isHelo(r) ? 'Landing light' : 'Taxi light', h.taxi, () => handle(r, (o) => void (o.taxi = !o.taxi))),
        ),
      )
      for (const [name, label, min, max] of isHelo(r) ? HELO : SURFACES)
        slider(
          box,
          label,
          { min, max, step: 0.01, value: h.target[name] || 0, format: min < 0 ? (v) => (v > 0 ? '+' : '') + v.toFixed(2) : percent },
          (v) => (h.target[name] = v),
        )
      return box
    }
    $('others').replaceChildren(...squad.rows().map(card))
    if (!$('others').children.length)
      $('others').append(
        make('small', { textContent: 'None on deck in this layout.' }),
      )
  }
  // Propellers and rotors that turn on deck. The nearest one is heard.
  function hearParked(paused) {
    if (!audio.on || !audio.engine) return
    const running = app.parked.list().filter((h) => h.spool > 0.01)
    if (!running.length || paused) return audio.rotor.hush()
    const p = V(),
      dist = (h) => h.craft.root.getWorldPosition(p).distanceTo(cam.position),
      h = running.sort((a, b) => dist(a) - dist(b))[0],
      d = dist(h)
    p.sub(cam.position)
    audio.engine.setVolume(0.52)
    if (!manual.spot || manual.values.throttle < 0.01) audio.engine.update({ engines: [{ dry: 0, ab: 0 }, { dry: 0, ab: 0 }], dist: 1e7, angle: 90, pan: 0, air: false, front: 0.42 }, audio.ctx.currentTime)
    audio.rotor.update({
      kind: isHelo(h) ? 'rotor' : 'propeller',
      spool: h.spool,
      load: 0.12,
      dist: d,
      pan: p.dot(V(1, 0, 0).applyQuaternion(cam.quaternion)) / Math.max(d, 4),
      inside: false,
    })
  }

  Object.assign(app, { listOthers, hearParked })
}
