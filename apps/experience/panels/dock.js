// Tabs, fold, and the controls that come from the sea viewer.
import { $, button, slider, percent } from './ui.js'

export function dockPanel(app) {
  const { audio, machinery, moved, overrides, stop, listSpots, release, listOthers, listTow, dropTow } = app

  $('pauseSlot').replaceWith($('pause'))
  $('cameraSlot').append($('camera'))
  const speed = $('speed').parentElement
  speed.className = 'slide'
  speed.prepend('Ship speed')
  $('speedSlot').append(speed)
  slider(
    $('speedSlot'),
    'Sound volume',
    { min: 0, max: 1, step: 0.05, value: 1, format: percent },
    (v) => audio.volume(v),
  )
  $('weatherSlot').append($('weather'))
  const sections = [...$('panels').querySelectorAll('[data-tab]')]
  const tabs = sections.map((s) =>
    button(s.dataset.tab, () => tab(s.dataset.tab), { role: 'tab' }),
  )
  $('tabs').append(...tabs)
  let active = 'Flight'
  function fold(min) {
    $('ops').classList.toggle('min', min)
    $('fold').textContent = min ? '▴' : '▾'
    $('fold').setAttribute('aria-expanded', !min)
  }
  function tab(name) {
    if (name === active && !$('ops').classList.contains('min'))
      return fold(true)
    fold(false)
    active = name
    sections.forEach((s, i) => {
      s.hidden = s.dataset.tab !== name
      tabs[i].setAttribute('aria-selected', s.dataset.tab === name)
    })
    if (name === 'Tractors') listTow()
    if (name === 'Jet') {
      listSpots()
      listOthers()
    }
  }
  $('fold').onclick = () => fold(!$('ops').classList.contains('min'))
  sections.forEach((s, i) => {
    s.hidden = i > 0
    tabs[i].setAttribute('aria-selected', i === 0)
  })
  // The deck layout buttons of the sea viewer change what can be controlled.
  for (const b of document.querySelectorAll('[data-deck]')) {
    const original = b.onclick
    b.onclick = () => {
      stop()
      dropTow()
      release()
      app.parked.clear()
      $('otherNote').textContent = ''
      moved.clear()
      original()
      machinery.set('deflector_2', b.dataset.deck === 'flight' ? 50 : 0)
      app.dirtyRiders = true
      app.cleared = new Set()
      overrides()
      listSpots()
      listOthers()
      listTow()
    }
  }
  $('camera').addEventListener('change', () => (app.watch = null))
  const nav = document.querySelector('nav')
  new MutationObserver(() => ($('ops').hidden = nav.hidden)).observe(nav, {
    attributes: true,
    attributeFilter: ['hidden'],
  })
  $('ops').hidden = nav.hidden

  Object.assign(app, { fold })
}
