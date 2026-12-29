// Lights of every model: automatic, on or off, and each circuit by itself.
import { $, make, button } from './ui.js'
import { createDeckLamps } from '../decklamps.js'

const WHITE = '#fff0d0',
  RED = '#ff4336',
  GREEN = '#45ffa0',
  BLUE = '#5b74ff',
  AMBER = '#ffa02e'
// name in the settings, text, color of the lens
const AIR = [
  ['position', 'Position', GREEN],
  ['formation', 'Formation strips', GREEN],
]
const MODELS = [
  ['ship', 'Ship', [
    ['navigation', 'Navigation', WHITE],
    ['edge', 'Deck edge', BLUE],
    ['landing', 'Landing area', WHITE],
    ['aid', 'Landing aid', GREEN],
    ['status', 'Foul line and island', RED],
    ['amber', 'Amber floodlights', AMBER],
    ['blue', 'Cyan floodlights', '#4fd8f0'],
    ['searchlight', 'Searchlight', WHITE],
  ]],
  ['F18F', 'F/A-18F', [...AIR, ['strobe', 'Strobes', RED], ['taxi', 'Taxi light', WHITE], ['approach', 'Approach light', AMBER]]],
  ['E2D', 'E-2D', [...AIR, ['strobe', 'Beacons', RED], ['taxi', 'Taxi light', WHITE], ['approach', 'Approach light', AMBER]]],
  ['MH60R', 'MH-60R', [...AIR, ['strobe', 'Beacons', RED], ['taxi', 'Landing light', WHITE]]],
  ['MH60S', 'MH-60S', [...AIR, ['strobe', 'Beacons', RED], ['taxi', 'Landing light', WHITE]]],
  ['tractors', 'Tractors', [['head', 'Head lamps', WHITE], ['tail', 'Tail lamps', RED]]],
  ['crew', 'Deck crew', [['wands', 'Yellow shirts’ wands', AMBER]]],
]
const MODES = ['auto', 'on', 'off'],
  title = (s) => s[0].toUpperCase() + s.slice(1)

export function lightsPanel(app) {
  const { lamps, api, env, cam, model, machinery, tractors, tow } = app
  lamps.keep(api.store)
  const deckLamps = createDeckLamps({ model, tractors, searchlight: machinery.parts.searchlight.node })

  const switches = (label, run) => {
    const row = make('div', { className: 'seg' }, ...MODES.map((m) => button(title(m), () => run(m))))
    row.setAttribute('role', 'group')
    row.setAttribute('aria-label', label)
    return row
  }
  const press = (b, on) => b.setAttribute('aria-pressed', on)
  const every = switches('Lights of every model', (m) => lamps.mode('all', m))
  $('lightsAll').append(every)

  const cards = MODELS.map(([key, name, circuits]) => {
    const status = make('small'),
      seg = switches(name + ' lights', (m) => lamps.mode(key, m)),
      box = make('div', { className: 'circuits', hidden: true, id: 'circuits-' + key }),
      more = button('', () => {
        box.hidden = !box.hidden
        more.setAttribute('aria-expanded', !box.hidden)
      }, { className: 'more', title: 'Circuits' }),
      lenses = circuits.map(([id, text, color]) => {
        const lens = make('i')
        lens.style.setProperty('--lens', color)
        const b = button('', () => lamps.circuit(key, id, !lamps.state[key].circuits[id]))
        b.append(lens, text)
        box.append(b)
        return [id, b]
      })
    more.setAttribute('aria-label', `${name}: single circuits`)
    more.setAttribute('aria-expanded', false)
    more.setAttribute('aria-controls', box.id)
    const card = make('div', { className: 'model' }, make('div', { className: 'row' }, more, make('span', {}, name, status), seg), box)
    card.dataset.model = key
    $('lightModels').append(card)
    return () => {
      const s = lamps.state[key],
        lit = burning(key, s)
      ;[...seg.children].forEach((b, i) => press(b, s.mode === MODES[i]))
      const left = lenses.filter(([id]) => !s.circuits[id] && id !== 'searchlight').length
      status.textContent = (s.mode === 'off' ? 'Off' : lit && lamps.hidden(key) ? 'Lit for launch and landing' : lit ? 'Lit' : key === 'tractors' && s.level > 0.05 ? 'Lit while one works' : key === 'crew' ? 'Dark until night' : 'Dark until evening') + (left ? `, ${left} circuit${left > 1 ? 's' : ''} off` : '')
      for (const [id, b] of lenses) {
        press(b, s.circuits[id])
        b.classList.toggle('lit', s.circuits[id] && (id === 'searchlight' ? s.mode !== 'off' : lit && (!/^(landing|aid)$/.test(id) || lamps.landing() > 0.5)))
      }
    }
  })
  const burning = (key, s) =>
    key === 'tractors' ? deckLamps.state().tractors > 0 : key === 'crew' ? s.mode !== 'off' && (s.mode === 'on' || env().night > 0.4) : s.level > 0.05

  let shown = ''
  function paint() {
    ;[...every.children].forEach((b, i) => press(b, MODELS.every(([k]) => lamps.state[k].mode === MODES[i])))
    for (const f of cards) f()
  }
  lamps.onchange(paint)

  // A tractor that drives, waits to be driven or tows has its lamps on in the dark.
  const works = (t) => t === tractors.current() || !!t.route || Math.abs(t.v) > 0.02 || tow.load()?.tractor === t
  Object.assign(app, {
    deckLamps,
    stepLights() {
      // In the dark and in bad weather aircraft on deck show nothing, by the rules in
      // lightrules.js. The landing area waits for a landing.
      const { dusk, storm } = env()
      lamps.dark = dusk > 0.35 || storm > 0.5
      lamps.each = !!app.live?.on
      lamps.recovery = app.live?.on ? app.live.recovering() : app.flight.recovering()
      deckLamps.update(lamps.state, env(), cam.fov, works)
      // The evening changes what is lit without a press.
      const now = MODELS.map(([k]) => +burning(k, lamps.state[k]) + +lamps.hidden(k)).join('') + +(lamps.landing() > 0.5)
      if (now !== shown) {
        shown = now
        paint()
      }
    },
  })
}
