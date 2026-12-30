// Tabs, fold, and the controls that come from the sea viewer.
import { $, make, button, slider, percent } from './ui.js'

export function dockPanel(app) {
  const { api, audio, machinery, moved, overrides, stop, listSpots, release, listOthers, listTow, dropTow } = app

  // ---- rows of the sea viewer, each at its place in the drawer
  const row = (label) => $('weather').querySelector(`[aria-label="${label}"]`),
    into = (slot, ...nodes) => $(slot).append(...nodes),
    buttons = (label) => [...row(label).querySelectorAll('button')]
  $('pauseSlot').replaceWith($('pause'))
  into('cameraSlot', $('camera'))
  into('sceneTime', $('day'), $('sunset'), $('night'))
  $('sceneTime').after($('sunsetRow'))
  into('sceneSea', $('calm'), $('swell'), $('gale'))
  into('sceneStorm', make('small', { textContent: 'Roughness' }), $('mix'), $('pc'))
  into('sceneDeck', ...buttons('Aircraft on deck'))
  into('sceneView', ...buttons('View'))
  into('sceneWater', $('old'), $('maps'), $('new'))
  into('qualitySlot', $('quality-open'))
  into('qualityRows', $('quality-rows'))
  into('stormSlot', make('div', { className: 'row' }, $('ramp'), $('light')))
  into('homeSlot', $('home'))
  into('creditSlot', $('credit'))
  $('home').textContent = 'Back to the first view'
  for (const r of $('quality-rows').querySelectorAll('[role=group]')) {
    const choices = make('div', { className: 'seg' }, ...r.querySelectorAll('button')),
      name = r.querySelector('small').textContent
    r.className = 'field'
    r.replaceChildren(make('span', { textContent: name[0] + name.slice(1).toLowerCase() }), choices)
  }
  const speed = $('speed').parentElement
  speed.className = 'slide'
  speed.prepend('Ship speed')
  into('speedSlot', speed)
  slider($('volumeSlot'), 'Sound volume', { min: 0, max: 1, step: 0.05, value: 1, format: percent }, (v) => audio.volume(v))
  // The player has its own pause button, which does and says the same.
  const pauseText = () => ($('play').textContent = $('pause').textContent)
  new MutationObserver(pauseText).observe($('pause'), { childList: true, characterData: true, subtree: true })
  $('play').onclick = () => $('pause').click()

  // ---- rail
  const ICONS = {
    Fly: '<path d="M3 20h18M4 14l3 1 12-6c1-.6.6-2-.6-1.800l-4 .8L8 4 6.500 4.500l4 5-4 1.200L4.500 9 3.500 9.400z"/>',
    Aircraft: '<path d="M12 2.500c.8 1.500 1 3 1 5.500l8 6v2l-8-2.500v4.500l2.500 2V21.500L12 20.500l-3.500 1V20l2.500-2v-4.500L3 16v-2l8-6c0-2.500.2-4 1-5.500z"/>',
    Ship: '<path d="M2 13h20l-2.500 5.500H5z M13 13V8h4v5M15 8V4"/>',
    Tractors: '<path d="M3 15.500V10h11l2-3h3v8.500z"/><circle cx="7" cy="17" r="2"/><circle cx="16.500" cy="17" r="2"/>',
    Lights: '<path d="M9 17c0-2-3-3.500-3-7a6 6 0 0 1 12 0c0 3.500-3 5-3 7zM9.500 20.500h5"/>',
    Scene: '<circle cx="12" cy="8.500" r="3.500"/><path d="M12 2v1M5.500 8.500h-1M19.500 8.500h-1M7.500 4l.6.6M16.500 4l-.6.6M2.500 16c2 0 2 1.500 4.700 1.500S10 16 12 16s2 1.500 4.800 1.500S19.500 16 21.500 16M4 20.500h16"/>',
  }
  const sections = [...$('panels').querySelectorAll('[data-tab]')]
  const tabs = sections.map((s) => {
    const b = button('', () => tab(s.dataset.tab), { role: 'tab' })
    b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[s.dataset.tab]}</svg>`
    b.append(s.dataset.tab)
    return b
  })
  $('tabs').append(...tabs)
  let active = 'Fly'
  function fold(min) {
    $('ops').classList.toggle('min', min)
  }
  function show(name) {
    active = name
    $('drawerTitle').textContent = name
    sections.forEach((s, i) => {
      s.hidden = s.dataset.tab !== name
      tabs[i].setAttribute('aria-selected', s.dataset.tab === name)
    })
  }
  function tab(name) {
    if (name === active && !$('ops').classList.contains('min')) return fold(true)
    fold(false)
    show(name)
    $('panels').scrollTop = 0
    if (name === 'Tractors') listTow()
    if (name === 'Aircraft') {
      listSpots()
      listOthers()
    }
  }
  $('fold').onclick = () => fold(true)
  show('Fly')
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

  // ---- frames a second, counted from the pictures that were really drawn
  const meter = $('fps'),
    line = meter.querySelector('path'),
    past = []
  let count = api.drawn(),
    since = performance.now()
  function measure() {
    const now = performance.now(),
      n = api.drawn()
    // On a very slow computer a frame takes longer than the half second. Wait for it, instead of showing 0.
    if (n === count && now - since < 5000 && !document.hidden) return
    const fps = ((n - count) * 1000) / (now - since)
    count = n
    since = now
    // A hidden page draws nothing, which says nothing about the speed.
    if (document.hidden) return
    past.push(fps)
    if (past.length > 28) past.shift()
    meter.querySelector('b').textContent = fps < 9.5 ? (fps && Math.max(0.1, fps)).toFixed(1) : Math.round(fps)
    meter.classList.toggle('low', fps < 24)
    // One pillar for each half second, 60 frames fill the height.
    line.setAttribute('d', past.map((f, i) => `M${(28 - past.length + i) * 2 + 1} 18v-${Math.max(1, Math.min(1, f / 60) * 18).toFixed(1)}`).join(''))
  }
  setInterval(measure, 500)
  meter.onclick = () => {
    if (active !== 'Scene' || $('ops').classList.contains('min')) tab('Scene')
    $('picture').open = true
    if ($('quality-rows').hidden) $('quality-open').click()
    $('picture').scrollIntoView({ block: 'start' })
  }

  Object.assign(app, { fold })
}
