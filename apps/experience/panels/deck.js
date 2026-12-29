// Lifts, deflectors, catapults, barricade, wires and landing aid.
import * as THREE from 'three'
import { $, make, mark, button } from './ui.js'

const V = (...args) => new THREE.Vector3(...args)

export function deckPanel(app) {
  const { machinery, flight, lifts, links, focus, CATS } = app

  const rows = {}
  const title = (s) => s.replace(/^./, (x) => x.toUpperCase())
  for (const { part } of lifts) {
    const name = title(part.id.replace('lift_', '').replace('_', ' ')),
      status = make('small'),
      meter = make('meter', { min: 0, max: part.max }),
      act = button('Lower', () => {
        const down = part.run
          ? part.run.to > part.run.from
          : part.value > part.max / 2
        show()
        machinery.go(part.id, down ? 0 : part.max)
      }),
      show = () =>
        focus(
          () => V(part.rest.x, 18, part.rest.z),
          part.rest.z > 0 ? -Math.PI / 2 : Math.PI / 2,
          52,
          0.75,
        )
    $('lifts').append(
      make(
        'div',
        { className: 'card' },
        make(
          'div',
          { className: 'row' },
          make('span', {}, name, status),
          button('Look', show),
          act,
        ),
        meter,
      ),
    )
    rows[part.id] = () => {
      meter.value = part.value
      status.textContent =
        part.value < 0.01
          ? 'At flight deck'
          : part.value > part.max - 0.01
            ? 'At hangar deck'
            : part.value.toFixed(1) + ' m down'
      const down = part.run
        ? part.run.to > part.run.from
        : part.value > part.max / 2
      act.textContent = down ? 'Raise' : 'Lower'
    }
  }
  $('liftsDown').onclick = () => {
    for (const { part } of lifts) machinery.go(part.id, part.max)
  }
  $('liftsUp').onclick = () => {
    for (const { part } of lifts) machinery.go(part.id, 0)
  }
  const loads = [['Mixed', 'mixed'], ['All armed', 'all'], ['None', 'none']].map(([text, mode]) =>
    button(text, () => {
      app.weapons.mode = mode
      mark(loads, loads.find((b) => b.textContent === text))
    }),
  )
  $('loads').append(...loads)
  mark(loads, loads[0])
  // The Ford launches with electric motors. The steam is there for the look of it.
  const steams = [['Off', 0], ['Light', 0.45], ['Full', 1]].map(([name, v]) =>
      button(name, () => {
        app.steam.amount = v
        paintSteam()
      }),
    ),
    paintSteam = () => steams.forEach((b, i) => b.setAttribute('aria-pressed', app.steam.amount === [0, 0.45, 1][i]))
  $('cats').append(
    make('h2', {}, 'Steam'),
    make('div', { className: 'seg', role: 'group', ariaLabel: 'Steam from the catapults' }, ...steams),
    make('p', { className: 'muted' }, 'As on a Nimitz-class ship. The real Ford has electric catapults without steam.'),
  )
  paintSteam()
  for (const n of [1, 2, 3, 4]) {
    const deflector = machinery.parts['deflector_' + n],
      shuttle = machinery.parts['shuttle_' + n],
      status = make('small'),
      look = () => {
        const t = flight.catapults[n]
        focus(
          () =>
            V(20, 20, 0)
              .applyAxisAngle(V(0, 1, 0), t.a)
              .add(t.p)
              .setY(20),
          t.a,
          48,
          0.55,
        )
      },
      raise = button('Raise JBD', () => {
        look()
        machinery.go(deflector.id, deflector.value > 25 ? 0 : deflector.max)
      }),
      fire = button(
        'Shoot',
        () => {
          look()
          machinery.shoot(n)
          paintDeck(shuttle.id)
        },
        { className: 'go' },
      )
    $('cats').append(
      make(
        'div',
        { className: 'card' },
        make(
          'div',
          { className: 'row' },
          make('span', {}, 'Catapult ' + n, status),
          raise,
          fire,
        ),
      ),
    )
    rows[deflector.id] = rows[shuttle.id] = () => {
      const flying = CATS.includes(flight?.mode()) && flight.catapult() === n,
        busy = machinery.shooting(n)
      raise.disabled = fire.disabled = flying || busy
      raise.textContent = deflector.value > 25 ? 'Lower JBD' : 'Raise JBD'
      status.textContent = flying
        ? 'In use by the launch'
        : shuttle.value > 0.1
          ? `Shuttle at ${shuttle.value.toFixed(0)} m`
          : deflector.value < 0.5
            ? 'Deflector down'
            : `Deflector ${deflector.value.toFixed(0)}°`
    }
  }
  // Barricade and arresting wires
  const landingLook = (s, distance) => () => {
    const t = flight.recovery
    focus(
      () => V(s, 20, 0).applyAxisAngle(V(0, 1, 0), t.a).add(t.p).setY(20),
      t.a,
      distance,
      0.5,
    )
  }
  for (const [id, name, act, back, look] of [
    ['barricade', 'Barricade', 'Raise', 'Lower', landingLook(24, 52)],
    ...[1, 2, 3].map((n) => ['wire_' + n, 'Wire ' + n, 'Pull out', 'Retract', landingLook(40, 80)]),
  ]) {
    const part = machinery.parts[id]
    if (!part) continue
    const status = make('small'),
      meter = make('meter', { min: 0, max: part.max }),
      up = () => (part.run ? part.run.to > part.run.from : part.value > part.max / 2),
      act_ = button(act, () => {
        const down = up()
        let hit = ''
        if (id === 'barricade' && !down)
          [hit] = links.obstacles.hits([links.obstacles.wall], { part: 'high' })
        $('deckNote').hidden = !hit
        if (hit) {
          $('deckNote').textContent = `The barricade stays down: ${hit} is in the way.`
          return
        }
        look()
        machinery.go(id, down ? 0 : part.max)
      })
    act_.className = 'go'
    $('recovery').append(
      make(
        'div',
        { className: 'card' },
        make('div', { className: 'row' }, make('span', {}, name, status), button('Look', look), act_),
        meter,
      ),
    )
    rows[id] = () => {
      const flying = !!flight?.mode()
      meter.value = part.value
      act_.disabled = flying
      act_.textContent = up() ? back : act
      status.textContent = flying
        ? 'In use by the flight'
        : id === 'barricade'
          ? part.value < 0.5
            ? 'Stowed in the deck'
            : `${part.value.toFixed(0)}°`
          : part.value < 0.1
            ? 'Ready across the deck'
            : `${part.value.toFixed(0)} m pulled out`
    }
  }
  // The landing aid with its red lights flashing, without an aircraft.
  const aidLook = () => {
      const p = machinery.parts.landing_ball.rest
      focus(() => V(p.x, p.y, p.z), flight.recovery.a + Math.PI, 13, 0.5)
    },
    aidNote = make('small'),
    aidButton = button('Wave off', () => {
      flight.aid.hand(!flight.aid.byHand())
      if (flight.aid.byHand()) aidLook()
      rows.landing_ball()
    })
  aidButton.className = 'go'
  $('recovery').append(
    make(
      'div',
      { className: 'card' },
      make('div', { className: 'row' }, make('span', {}, 'Landing aid', aidNote), button('Look', aidLook), aidButton),
    ),
  )
  rows.landing_ball = () => {
    const on = flight?.aid.byHand(),
      flying = !!flight?.mode()
    aidButton.disabled = flying
    aidButton.textContent = on ? 'Clear' : 'Wave off'
    aidNote.textContent = flying ? 'In use by the flight' : on ? 'Red lights flashing' : 'Green and amber lights'
  }
  function paintDeck(id) {
    rows[id]?.()
  }
  const paintAll = () => Object.values(rows).forEach((f) => f())

  Object.assign(app, { paintDeck, paintAll })
}
