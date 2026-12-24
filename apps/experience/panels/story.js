// The deck story: steps, start and end.
import { SPOT } from '../story.js'
import { $, mark, make } from './ui.js'

export function storyPanel(app) {
  const {
    cam, shadows, getDeck, play, fleet, jet, audio, machinery, flight, layout, height, manual,
    moved, overrides, gauges, chase, choose, modeButtons, stop, api,
  } = app

  // What the seconds of a part of the story mean to the viewer.
  const STEPS = [
    ['Tow out', 'parked', 'hooking', 'towed', 'unhooking'],
    ['Start', 'starting'],
    ['Taxi', 'taxi_out', 'spreading'],
    ['Launch', 'launching'],
    ['Circuit', 'circuit', 'go_around'],
    ['Land', 'landing'],
    ['Clear', 'taxi_in', 'stopping'],
    ['Park', 'waiting', 'pushed'],
  ]
  $('storySteps').append(...STEPS.map(([name]) => make('li', { textContent: name })))
  let painted = ''
  function paintStory() {
    const s = app.story.state(),
      state = ['hooking', 'unhooking'].includes(s.state) && s.sent === 'meet' ? 'pushed' : s.state,
      t = Math.floor(s.clock),
      stamp = `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`
    if (painted !== stamp + s.state + s.why + s.fault) {
      painted = stamp + s.state + s.why + s.fault
      STEPS.forEach(([, ...states], i) => {
        const li = $('storySteps').children[i]
        if (states.includes(state)) li.setAttribute('aria-current', 'step')
        else li.removeAttribute('aria-current')
      })
      $('phase').textContent = s.text
      $('stamp').textContent = `Round ${s.cycle} · ${stamp}`
      $('storyNote').textContent = s.fault
        ? 'Stopped: ' + s.fault
        : s.why
          ? 'Waiting: ' + s.why + '.'
          : s.note
            ? s.note + '.'
          : `Landing area ${s.strip === 'clear' ? 'clear' : 'foul'}. ${s.landed} ${s.landed === 1 ? 'landing' : 'landings'} so far.`
    }
    const r = flight.mode() ? flight.readings() : { speed: 0, height: 0, g: 0, pitch: 0 },
      tenth = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1)
    gauges[0].textContent = r.speed.toFixed(0)
    gauges[1].textContent = tenth(r.height)
    gauges[2].textContent = tenth(r.g)
    gauges[3].textContent = tenth(r.pitch)
  }
  // The viewer only watches the story. Controls that would change the deck rest.
  function lockDeck(on) {
    for (const s of $('panels').querySelectorAll('[data-tab]'))
      if (['Jet', 'Deck', 'Masts', 'Tractors'].includes(s.dataset.tab)) s.inert = on
    $('storyPanel').hidden = !on
    $('lso').hidden = true
    $('story').textContent = on ? 'Stop the deck story' : 'Play the deck story'
    // An upright phone needs its height for the picture.
    if (on && cam.aspect < 0.8) app.fold(true)
    for (const id of ['seek', 'backFrame', 'nextFrame', 'again', 'result', 'launchSetup', 'condTitle', 'conditions']) $(id).hidden = on
  }
  function playStory() {
    stop()
    app.dropTow()
    if (app.parked.clear()) app.listOthers()
    app.release()
    moved.clear()
    app.watch = null
    app.original = getDeck()
    app.tractors.reset(true)
    for (const p of Object.values(machinery.parts)) {
      machinery.cancel(p.id)
      if (p.group === 'lifts' || p.id === 'barricade' || p.type === 'wire') machinery.set(p.id, 0)
    }
    for (const n of [1, 2, 3, 4]) machinery.halt(n)
    app.tractors.ride(height)
    // The flying layout, without the two aircraft at catapult 2.
    layout('flight', true)
    for (const n of [1, 2, 3, 4]) {
      machinery.set('deflector_' + n, 0)
      machinery.set('shuttle_' + n, 0)
    }
    app.cleared = new Set(['L2'])
    manual.spot = SPOT
    jet.number(fleet.rows().find((r) => r.spot === SPOT).modex)
    jet.root.visible = true
    audio.reset()
    app.ended = false
    settings = structuredClone(flight.settings)
    Object.assign(flight.settings, { catapult: 2, launch: { mass: 26000, wind: 25 }, landing: { mass: 19500, wind: 25, aim: 0, off: 0, rough: 0.3, pass: 1, waveAt: null } })
    overrides()
    const why = app.story.start()
    app.sea = api.time()
    lockDeck(!why)
    $('storyNote').textContent = why
    if (why) {
      $('storyPanel').hidden = false
      app.story.stop()
      endStory()
      return
    }
    play()
    app.pending = true
    painted = ''
    mark(modeButtons(), $('story'))
    $('ops').querySelector('footer').hidden = false
    choose(app.view === 'orbit' ? 'director' : app.view)
    app.paintAll()
    paintStory()
    chase()
    shadows.redraw()
  }
  let settings = null
  app.sea = 0
  function endStory() {
    Object.assign(flight.settings, settings)
    manual.spot = null
    moved.clear()
    app.cleared = new Set()
    jet.root.visible = false
    flight.contact.hide()
    layout(app.original)
    overrides()
  }
  $('story').onclick = () => (app.story.on ? stop() : playStory())

  Object.assign(app, { paintStory, lockDeck, playStory, endStory })
}
