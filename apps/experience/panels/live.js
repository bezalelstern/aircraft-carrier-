// The living deck: flight plan, clock, list of orders, cameras. It runs from the start.
import { createLiveDeck, HAWK } from '../livedeck.js'
import { $, mark, make } from './ui.js'

const PLANS = { preset: 'day', waves: 2, jets: 8, hawkeye: true, rescue: true, exchange: 2 },
  LOCKED = ['Aircraft', 'Ship', 'Tractors'],
  stamp = (s) => {
    const a = Math.floor(Math.abs(s)),
      h = Math.floor(a / 3600)
    return (s < 0 ? '−' : '+') + (h ? h + ':' : '') + String(Math.floor(a / 60) % 60).padStart(h ? 2 : 1, '0') + ':' + String(a % 60).padStart(2, '0')
  }

export function livePanel(app) {
  const { cam, shadows, play, fleet, squad, jet, audio, machinery, tractors, flight, layout, height, manual, moved, director, choose, modeButtons, stop, model, env, api } = app
  const live = (app.live = createLiveDeck({ model, jet, flight, crafts: app.crafts, fleet, squad, machinery, tractors, shadows, lamps: app.lamps, changed: () => paint(true) }))
  const plan = { ...PLANS }

  // ------------------------------------------------------------ flight plan
  const field = (text, box) => $('livePlan').append(make('label', { className: 'field' }, make('span', { textContent: text }), box)),
    pick = (key, options) => {
      const box = make('select', {}, ...options.map(([v, text]) => new Option(text, v)))
      box.value = plan[key]
      box.onchange = () => (plan[key] = isNaN(box.value) ? box.value : +box.value)
      return box
    },
    tick = (key) => {
      const box = make('input', { type: 'checkbox', checked: plan[key] })
      box.onchange = () => (plan[key] = box.checked)
      return box
    }
  field('Flying', pick('preset', [['day', 'Day, good weather'], ['night', 'Night or bad weather'], ['surge', 'Surge']]))
  field('Waves', pick('waves', [1, 2, 3, 4].map((n) => [n, n])))
  field('F/A-18F', pick('jets', [4, 5, 6, 7, 8, 9, 10, 12, 14, 16].map((n) => [n, n + ' in each wave'])))
  field('Broken', pick('exchange', [0, 1, 2, 3].map((n) => [n, n ? n + ' exchanged by lift' : 'none'])))
  field('E-2D', tick('hawkeye'))
  field('Rescue', tick('rescue'))
  const standard = () => Object.keys(PLANS).every((k) => plan[k] === PLANS[k])
  $('liveRun').onclick = () => start()

  // ------------------------------------------------------------ start and end
  let settings = null
  function start() {
    stop()
    app.dropTow()
    if (app.parked.clear()) app.listOthers()
    app.release()
    moved.clear()
    app.watch = null
    app.original = app.getDeck()
    tractors.reset(true)
    for (const p of Object.values(machinery.parts)) {
      machinery.cancel(p.id)
      if (p.group === 'lifts' || p.id === 'barricade' || p.type === 'wire') machinery.set(p.id, 0)
    }
    for (const n of [1, 2, 3, 4]) machinery.halt(n)
    tractors.ride(height)
    layout('flight', true)
    app.cleared = new Set()
    manual.spot = null
    settings = structuredClone(flight.settings)
    audio.reset()
    app.ended = false
    app.sea = api.time()
    // The recorded day is there at once. Another plan is decided now, in the background.
    live.start(standard() ? null : { waves: Array.from({ length: plan.waves }, () => ({ F18F: plan.jets, E2D: +plan.hawkeye })), rescue: plan.rescue, exchange: plan.exchange, preset: plan.preset })
    lock(true)
    play()
    app.pending = true
    look = { id: null, since: -99, shot: 0 }
    list()
    choose('director')
    paint(true)
  }
  function end() {
    live.stop()
    Object.assign(flight.settings, settings)
    layout(app.original)
    tractors.reset(true)
    app.overrides()
    lock(false)
  }
  // Controls that would change the deck rest while it runs by itself.
  function lock(on) {
    for (const s of $('panels').querySelectorAll('[data-tab]')) if (LOCKED.includes(s.dataset.tab)) s.inert = on
    $('livePanel').hidden = !on
    $('lso').hidden = true
    $('live').textContent = on ? 'Stop the living deck' : 'Start the living deck'
    $('ops').classList.toggle('living', on)
    mark(modeButtons(), $(on ? 'live' : 'explore'))
    if (on) $('ops').querySelector('footer').hidden = false
    for (const id of ['backFrame', 'nextFrame', 'again', 'result', 'take', 'gauges']) $(id).hidden = on
    for (const b of $('rates').children) if (b.dataset.far) b.hidden = !on
    if (on && cam.aspect < 0.8) app.fold(true)
  }
  $('live').onclick = () => (live.on ? stop() : start())
  $('liveTake').onclick = () => stop()

  // ------------------------------------------------------------ what one reads
  const say = (d) => (d.jet.startsWith('Wave') ? `${d.jet}: ${d.what}` : `${d.jet} ${d.what[0].toLowerCase()}${d.what.slice(1)}`)
  let painted = '',
    note = '',
    noteTill = 0,
    listed = -1
  function paint(all) {
    if (!live.on) return
    const s = live.clock,
      gone = live.skipped()
    if (gone > 60) {
      note = `${Math.round(gone / 60)} min without movement skipped`
      noteTill = performance.now() + 5000
    }
    const orders = live.decisions(),
      now = orders.findLastIndex((d) => d.t <= live.t),
      late = performance.now() < noteTill,
      key = Math.floor(s) + '|' + now + late + live.ready
    if (!all && key === painted) return
    painted = key
    $('phase').textContent = !live.ready ? 'The handler looks at the deck' : late ? note : now >= 0 ? say(orders[now]) : 'Ready'
    $('stamp').textContent = live.ready ? 'T' + stamp(s) : ''
    const [from, to] = live.range()
    $('seek').min = from
    $('seek').max = to
    $('seek').value = s
    if (all || now !== listed) {
      listed = now
      $('liveLog').replaceChildren(
        ...orders.slice(Math.max(0, now - 4), now + 4).map((d) => make('li', { ariaCurrent: d === orders[now] ? 'step' : null }, make('time', { textContent: stamp(d.t - live.zero) }), make('span', { textContent: say(d) }))),
      )
      const r = live.report()
      $('liveNote').textContent = !live.ready ? '' : r ? `${r.launched} launches, ${r.landed} landings, ${r.towed} tows, ${r.lifted} exchanged by lift.${r.fault ? ' Stopped: ' + r.fault : ''}` : 'The handler is still deciding what comes later.'
    }
  }

  // ------------------------------------------------------------ cameras
  let look = { id: null, since: -99, shot: 0 }
  function list() {
    $('liveWho').replaceChildren(new Option('Follow what happens', ''), ...['613', HAWK, ...Array.from({ length: 27 }, (_, i) => String(200 + i)).filter((n) => live.ids().includes(n))].map((id) => new Option('Follow ' + id, id)))
  }
  $('liveWho').onchange = () => {
    look = { id: null, since: -99, shot: 0 }
    if (app.view === 'orbit') choose('director')
  }
  // The aircraft that is worth a look. It stays for a while, a launch or a landing goes first.
  const real = () => performance.now() / 1000
  function subject() {
    const chosen = $('liveWho').value
    if (chosen) return chosen
    const f = live.flight(),
      list = live.events(),
      held = list.find((e) => e.id === look.id),
      best = list[0],
      age = real() - look.since
    if (f) return f.jet
    const soon = live.soon(12)
    if (soon) return soon
    if (held && (age < 9 || !best || (best.worth <= held.worth && age < 16))) return look.id
    if (!best) return look.id
    // Something else of the same worth next time.
    const others = list.filter((e) => e.worth >= best.worth - 1 && e.id !== look.id)
    return (others[0] || best).id
  }
  const CUTS = ['quarter', 'high', 'bow3', 'side', 'quarter', 'tower', 'bow3', 'edge']
  function chase() {
    if (!live.ready) return
    const id = subject()
    if (!id) return
    if (id !== look.id) look = { id, since: real(), shot: look.shot + 1 }
    else if (real() - look.since > 14 && !live.flight()) look = { id, since: real(), shot: look.shot + 1 }
    const f = live.flight(),
      flies = f?.jet === id
    app.liveSubject = flies ? null : live.focus(id)
    if (flies) return director.aim(app.view, flight.time(), f.key, f.run.sum, app.quality)
    const p = live.at(id)
    app.liveBay = live.bay(id)
    const far = p.y > 30 || ['away', 'guard flight', 'guard'].includes(p.state)
    director.aim(app.view === 'director' ? (app.liveBay ? (look.shot % 2 ? 'bay' : 'hangar') : far ? 'ship' : CUTS[look.shot % CUTS.length]) : ['pilot', 'signal', 'marshal', 'officer', 'hook', 'belly', 'gear', 'nose'].includes(app.view) ? 'quarter' : app.view, live.t, 'landing', { td: -99, t0: -99 }, app.quality)
  }
  app.liveSubject = null
  // Dragging the picture takes the camera.
  api.renderer.domElement.addEventListener('pointerdown', () => {
    if (live.on && app.view !== 'orbit') choose('orbit')
  })

  // ------------------------------------------------------------ one step
  function step(dt, paused) {
    app.clock += dt
    app.stepMasts(dt)
    app.stepLights()
    const sky = env(),
      { lamps } = app
    live.hears = audio.on
    live.step(dt, cam)
    const set = lamps.aircraft('F18F'),
      f = live.flight(),
      mine = f && !flight.guest()
    jet.light(mine && f.lit ? set.on : 0, true, sky, cam.fov, app.clock, true, set.groups)
    jet.taxi(!!mine && set.taxi && flight.rolling(), dt, sky, cam)
    jet.indexer(!!mine && set.approach && flight.indexer(), dt, sky, cam)
    jet.identify(!!mine && set.approach && flight.identifies(set.on > 0.05), dt, sky, cam)
    for (const g of live.guests()) {
      const own = lamps.aircraft(g.type)
      g.craft.light(g.lit ? own.on : 0, sky, cam.fov, app.clock, g.hot || own.every, own.groups)
      g.craft.indexer(own.approach && f && flight.guest() === g.craft && flight.indexer(), dt, sky, cam)
    }
    flight.aid.update()
    paint()
    app.crowd(dt)
    app.chase()
    if (audio.on && audio.engine) {
      // Faster than four times nothing sounds right.
      if (f && app.rate <= 4) {
        if (paused) audio.reset()
        audio.engine.setVolume(paused ? 0 : 0.52)
        if (!paused) flight.hear(cam, director.active, app.rate, true)
      } else {
        audio.engine.setVolume(0)
        flight.hush(cam)
      }
    }
    app.hearDeck(dt, paused || app.rate > 4)
  }

  Object.assign(app, { startLive: start, endLive: end, stepLive: step, chaseLive: chase })
}
