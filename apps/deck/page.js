// The deck map from above. Four programs: the handler that runs a wave by the rulebook
// (handler.js), the event of eight aircraft, which was planned
// before (cycle.js), a deck that takes orders and finds each way at once (live.js), and the
// deck story with one aircraft, computed here faster than real time.
import map from './Map.json'
import event from './Cycle.json'
import { moment as eventMoment, look } from './tracks.js'
import { createDeck, play } from './host.js'
import { SPOT } from '../experience/story.js'
import { createDrawing, COLOR } from './draw.js'
import { createLivePage } from './livepage.js'
import { LIMITS, RULES, PRESETS } from './rulebook.js'

const $ = (id) => document.getElementById(id),
  canvas = $('map'),
  g = canvas.getContext('2d'),
  draw = createDrawing(map),
  // Where each state belongs on the time bar.
  GROUP = { parked: 'Tractor', hooking: 'Tractor', unhooking: 'Tractor', waiting: 'Tractor', towed: 'Tow', pushed: 'Tow', starting: 'Engines', stopping: 'Engines', taxi_out: 'Taxi', taxi_in: 'Taxi', spreading: 'Launch', launching: 'Launch', circuit: 'Flight', go_around: 'Flight', landing: 'Landing' },
  TONE = { Tractor: '#77858c', Tow: '#c79a1e', Engines: '#b48be8', Taxi: '#5aa5e8', Launch: '#f2665c', Flight: '#2f5a70', Landing: '#4fbf73' }
let frames = [],
  log = [],
  end = 0,
  t = 0,
  playing = false,
  view = null, // {x, z, scale}: the ship point in the middle, pixels a metre
  rows = [],
  eight = true,
  live = null, // the program that takes orders, when it is on
  chosen = '',
  wave = null, // the handler's run: {zero, decisions, sure, ...}
  seed = 1,
  nextRandom = 0,
  fault = ''
const time = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`,
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a))

// Upright screens show the ship with her bow up.
const upright = () => canvas.clientHeight > canvas.clientWidth * 1.15
function fit() {
  const w = canvas.clientWidth,
    h = canvas.clientHeight,
    [long, wide] = upright() ? [h, w] : [w, h]
  view = { x: 166, z: 0, scale: Math.min(long / 352, wide / 92) }
}
function size() {
  const r = Math.min(3, devicePixelRatio || 1)
  canvas.width = canvas.clientWidth * r
  canvas.height = canvas.clientHeight * r
}
// Seconds on the time bar to seconds from the first launch. The hour in the air is left out.
const { start: BEGIN, skip: SKIP } = event,
  real = (s) => (s + BEGIN < SKIP[0] ? s + BEGIN : s + BEGIN + SKIP[1] - SKIP[0]),
  bar = (c) => (c <= SKIP[0] ? c - BEGIN : c - BEGIN - SKIP[1] + SKIP[0]),
  stamp = (c) => (c < 0 ? '−' : '+') + (Math.abs(c) >= 3600 ? Math.floor(Math.abs(c) / 3600) + ':' + time(Math.abs(c) % 3600).padStart(5, '0') : time(Math.abs(c)))
const moment = (s) => {
  if (live) return live.frame(s)
  if (eight) {
    const f = eventMoment(event, real(s)),
      last = event.landings.findLast((l) => real(s) >= l.t - 15)
    return { ...f, strip: last && real(s) < last.clear ? 'foul' : 'clear' }
  }
  const u = Math.max(0, Math.min(frames.length - 1.001, s / 0.25)),
    i = Math.floor(u),
    k = u - i,
    a = frames[i],
    b = frames[Math.min(frames.length - 1, i + 1)],
    mix = (p, q) => p + (q - p) * k,
    turn = (p, q) => p + wrap(q - p) * k
  return {
    ...a,
    at: { ...a.at, x: mix(a.at.x, b.at.x), y: mix(a.at.y, b.at.y), z: mix(a.at.z, b.at.z), heading: turn(a.at.heading, b.at.heading) },
    fold: mix(a.fold, b.fold),
    bar: a.bar && { x: mix(a.bar.x, b.bar.x), z: mix(a.bar.z, b.bar.z), bar: turn(a.bar.bar, b.bar.bar) },
    tractors: a.tractors.map((p, j) => [mix(p[0], b.tractors[j][0]), mix(p[1], b.tractors[j][1]), turn(p[2], b.tractors[j][2])]),
    ...Object.fromEntries(['deflectors', 'shuttles', 'wires', 'lifts'].map((n) => [n, a[n].map((v, j) => mix(v, b[n][j]))])),
  }
}
let mask = 0
function paint() {
  mask = 0
  if (!eight && !live && !frames.length) return
  const r = canvas.width / canvas.clientWidth,
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    f = moment(t),
    up = upright(),
    texts = []
  const pick = eight ? event.jets.findIndex((j) => j.id === $('which').value) : live && !wave ? live.ids.indexOf(chosen) : -1,
    mark = wave ? f.jets.findIndex((j) => j.id === chosen) : pick,
    lead = eight ? f.jets[pick] : !live && $('follow').checked && f.at
  if (lead) Object.assign(view, { x: lead.x, z: lead.z })
  g.setTransform(r, 0, 0, r, 0, 0)
  g.fillStyle = COLOR.sea
  g.fillRect(0, 0, w, h)
  g.translate(w / 2, h / 2)
  if (up) g.rotate(-Math.PI / 2)
  g.scale(view.scale, view.scale)
  g.translate(-view.x, -view.z)
  const from = Math.max(0, Math.floor((t - 25) / 0.25)),
    paths = !$('trail').checked
      ? []
      : live
        ? f.paths
        : eight
        ? event.jets.filter((_, i) => f.jets[i].y < 400).map((j) => Array.from({ length: 26 }, (_, i) => look(j.track, real(Math.max(0, t - 25 + i)))))
        : [frames.slice(from, Math.floor(t / 0.25) + 1).map((q) => [q.at.x, q.at.z])]
  draw(g, f, rows, { boxes: $('boxes').checked, names: $('names').checked, paths, goals: f.goals, chosen: mark, text: (...a) => texts.push(a) })
  // Words stay upright and keep their size.
  g.setTransform(r, 0, 0, r, 0, 0)
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  g.font = `600 ${Math.max(10, Math.min(15, view.scale * 3))}px system-ui, sans-serif`
  for (const [s, x, z, c] of texts) {
    const u = (x - view.x) * view.scale,
      v = (z - view.z) * view.scale
    g.fillStyle = c
    g.fillText(s, w / 2 + (up ? v : u), h / 2 + (up ? -u : v))
  }
  // Far from the ship: a small chart of the circuit.
  if (eight) {
    const up_ = f.jets.filter((a) => a.y > 2 && ['initial', 'downwind', 'final'].includes(a.state) && Math.hypot(a.x - 166, a.z) < 6500)
    if (up_.length) chart(up_.map((a) => [a.x, a.z, a.id]), [[[-5600, -2600], [2400, 700]]], w)
    const c = real(t),
      step = event.steps.findLast((q) => q[0] <= c && c - q[0] < 40)
    $('clock').textContent = 'T' + stamp(c)
    $('state').textContent = step ? step[1] + ': ' + step[2] : c < 0 ? 'Aircraft get ready' : 'Deck at work'
    const busy = f.jets.filter((a) => !['parked', 'away', 'waiting'].includes(a.state)).length
    $('why').textContent = `${f.jets.filter((a) => a.y > 2 || a.state === 'away').length} in the air, ${busy} at work, landing area ${f.strip}`
  } else if (wave) {
    $('clock').textContent = 'T' + stamp(t - wave.zero)
    paintWave(f)
    const up = f.jets.filter((a) => a.y > 2 && a.state !== 'away' && Math.hypot(a.x - 166, a.z) < 6500)
    if (up.length) chart(up.map((a) => [a.x, a.z, a.id]), [[[-5600, -2600], [2400, 700]]], w)
  } else if (live) {
    $('clock').textContent = time(t)
    $('why').textContent = f.working ? `${f.working} on the move` : ''
  } else {
    if (Math.hypot(f.at.x - 166, f.at.z) > 260) chart([[f.at.x, f.at.z, `${Math.round((f.at.y - 20) / 0.3048)} ft`]], null, w)
    $('clock').textContent = time(t)
    $('state').textContent = f.text
    $('why').textContent = f.why ? 'Waits: ' + f.why : f.strip === 'clear' ? 'Landing area clear' : 'Landing area foul'
  }
  if (live) return
  if (document.activeElement !== $('seek') || playing) $('seek').value = t
  $('seek').setAttribute('aria-valuetext', `${$('clock').textContent}, ${$('state').textContent}`)
  let now = -1
  log.forEach(([s], i) => s <= t + 1e-6 && (now = i))
  ;[...$('log').children].forEach((li, i) => {
    if ((i === now) === li.hasAttribute('aria-current')) return
    if (i !== now) return li.removeAttribute('aria-current')
    li.setAttribute('aria-current', 'step')
    if (li.parentElement.parentElement.clientHeight) li.scrollIntoView({ block: 'nearest' })
  })
}
// dots: [x, z, name]. range: corners in metres, or null for the circuit of the story.
function chart(dots, range, w) {
  const flown = range ? range[0] : frames.filter((q) => ['Flight', 'Landing', 'Launch'].includes(GROUP[q.state])).map((q) => [q.at.x, q.at.z]),
    lo = [0, 1].map((i) => Math.min(...flown.map((p) => p[i]))),
    hi = [0, 1].map((i) => Math.max(...flown.map((p) => p[i]))),
    n = Math.min(range ? 340 : 210, w * 0.5),
    m = range ? ((n - 20) * (hi[1] - lo[1])) / (hi[0] - lo[0]) + 24 : n,
    x = w - n - 12,
    y = 12,
    k = (n - (range ? 20 : 34)) / Math.max(hi[0] - lo[0], hi[1] - lo[1]),
    X = (p) => x + n / 2 + (p[0] - (lo[0] + hi[0]) / 2) * k,
    Y = (p) => y + m / 2 + (p[1] - (lo[1] + hi[1]) / 2) * k
  g.fillStyle = 'rgba(10,24,32,.86)'
  g.fillRect(x, y, n, m)
  g.save()
  g.beginPath()
  g.rect(x, y, n, m)
  g.clip()
  if (!range) {
    g.strokeStyle = 'rgba(255,210,63,.4)'
    g.lineWidth = 1.5
    g.beginPath()
    flown.forEach((p, i) => (i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))))
    g.stroke()
  }
  g.fillStyle = '#eef0ee'
  g.fillRect(X([0, 0]), Y([0, -39]), Math.max(12, 333 * k), Math.max(4, 78 * k))
  g.font = '500 12px system-ui, sans-serif'
  g.textAlign = 'center'
  for (const [a, b, name] of dots) {
    g.fillStyle = COLOR.hero
    g.beginPath()
    g.arc(X([a]), Y([0, b]), 4.5, 0, 7)
    g.fill()
    g.fillStyle = '#eef0ee'
    g.fillText(name, Math.min(x + n - 24, Math.max(x + 24, X([a]))), Math.min(y + m - 8, Y([0, b]) + 13))
  }
  g.restore()
}
const redraw = () => (mask ||= requestAnimationFrame(paint))

let last = 0
function tick(now) {
  if (!playing) return
  const ahead = t + (Math.min(100, now - last) / 1000) * +$('rate').value
  last = now
  // An order counts from a moment ahead. Without its answer the clock waits there.
  if (wave) playWave(ahead)
  else if (live) t = live.waiting ? Math.max(t, Math.min(ahead, live.waiting)) : ahead
  else if ((t = Math.min(end, ahead)) >= end) t = 0
  if (live && !wave && $('random').checked && t >= nextRandom && live.ask({ any: (seed = (seed * 48271 + 11) % 2147483647), clock: soon() })) nextRandom = t + 12
  redraw()
  requestAnimationFrame(tick)
}
function toggle(on = !playing) {
  playing = on
  $('play').textContent = on ? 'Pause' : 'Play'
  last = performance.now()
  if (on) requestAnimationFrame(tick)
}
$('play').onclick = () => toggle()
$('seek').oninput = () => {
  t = +$('seek').value
  redraw()
}
$('which').append(...event.jets.map((j) => new Option('Follow ' + j.id, j.id)))
$('which').onchange = () => {
  if ($('which').value) view.scale = Math.max(view.scale, 7)
  else fit()
  redraw()
}
$('program').onchange = () => (toggle(false), choose())
for (const id of ['boxes', 'names', 'trail', 'follow']) $(id).onchange = () => (id === 'follow' && !$('follow').checked && fit(), redraw())
$('fit').onclick = () => (($('follow').checked = false), ($('which').value = ''), fit(), redraw())
addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|BUTTON/.test(e.target.tagName) && e.key === ' ') return
  if (e.key === ' ') toggle()
  else if (!live && e.target !== $('seek') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) t = Math.max(0, Math.min(end, t + (e.key === 'ArrowRight' ? 1 : -1)))
  else return
  e.preventDefault()
  redraw()
})
// Drag to move, wheel or two fingers to zoom.
const fingers = new Map()
function zoom(k, px, py) {
  const up = upright(),
    dx = px - canvas.clientWidth / 2,
    dy = py - canvas.clientHeight / 2,
    [u, v] = up ? [-dy, dx] : [dx, dy],
    s = Math.max(0.5, Math.min(60, view.scale * k))
  view.x += u / view.scale - u / s
  view.z += v / view.scale - v / s
  view.scale = s
  redraw()
}
canvas.onwheel = (e) => (e.preventDefault(), zoom(Math.exp(-e.deltaY * 0.0015), e.offsetX, e.offsetY))
let press = null // where one finger went down, until it moves: a tap
canvas.onpointerdown = (e) => {
  canvas.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId, [e.offsetX, e.offsetY])
  press = fingers.size === 1 ? [e.offsetX, e.offsetY] : null
}
canvas.onpointerup = (e) => {
  fingers.delete(e.pointerId)
  if (press && live) tap(...press)
  press = null
}
canvas.onpointercancel = (e) => (fingers.delete(e.pointerId), (press = null))
canvas.onpointermove = (e) => {
  const old = fingers.get(e.pointerId)
  if (!old) return
  if (press && Math.hypot(e.offsetX - press[0], e.offsetY - press[1]) < 7) return
  press = null
  const now = [e.offsetX, e.offsetY],
    other = [...fingers].find(([id]) => id !== e.pointerId)?.[1]
  fingers.set(e.pointerId, now)
  if (other) return zoom(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(old[0] - other[0], old[1] - other[1])), other[0], other[1])
  $('follow').checked = false
  $('which').value = ''
  const dx = now[0] - old[0],
    dy = now[1] - old[1],
    [u, v] = upright() ? [-dy, dx] : [dx, dy]
  view.x -= u / view.scale
  view.z -= v / view.scale
  redraw()
}
let width = 0
new ResizeObserver(() => {
  size()
  // Words above the map may change its height. That must not undo a zoom.
  if (!live || width !== canvas.clientWidth) fit()
  width = canvas.clientWidth
  redraw()
}).observe(canvas)

// The list beside the map and the colours on the time bar. entries: [second, clock, text, tone]
function list(entries, bands) {
  $('log').replaceChildren(
    ...entries.map(([s, clock, text, tone]) => {
      const li = document.createElement('li'),
        b = document.createElement('button'),
        i = document.createElement('i')
      i.textContent = clock
      i.style.setProperty('--c', TONE[tone])
      b.append(i, text)
      b.onclick = () => ((t = s + 0.01), redraw())
      li.append(b)
      return li
    }),
  )
  $('bands').replaceChildren(
    ...bands.map(([seconds, tone, title]) => {
      const e = document.createElement('i')
      e.style.cssText = `flex:${seconds};background:${TONE[tone]}`
      e.title = title
      return e
    }),
  )
}
function ready() {
  $('seek').max = end
  $('total').textContent = eight ? 'T' + stamp(event.end) : time(end)
  redraw()
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) toggle(true)
  if (location.search.includes('qa')) window.mapQA = { program: $('program').value, fault, frames, log, event, seconds: end, go: (s) => ((t = s), toggle(false), paint()), bar }
}
// The program that takes orders.
const soon = () => t + +$('rate').value * 0.3,
  say = (text) => ($('state').textContent = text),
  HINT = 'Tap an aircraft, then tap where it should go'
function tap(px, py) {
  const dx = px - canvas.clientWidth / 2,
    dy = py - canvas.clientHeight / 2,
    [u, v] = upright() ? [-dy, dx] : [dx, dy],
    x = view.x + u / view.scale,
    z = view.z + v / view.scale,
    hit = live.hit(x, z, t)
  if (wave) {
    chosen = hit?.id && hit.id !== chosen ? hit.id : ''
    return redraw()
  }
  if (hit?.kind) say(`The ${hit.kind} cannot be sent yet`)
  else if (hit) {
    chosen = chosen === hit.id ? '' : hit.id
    say(chosen ? `${chosen}: tap where it should go` : HINT)
  } else if (!chosen) say(HINT)
  else if (live.ask({ id: chosen, to: { x, z }, clock: soon() })) {
    say(`${chosen}: looking for a way`)
    toggle(true)
  }
  redraw()
}
function told(a) {
  if (!live) return
  const names = (l) => (l.length < 2 ? l.join('') : l.slice(0, -1).join(', ') + ' or ' + l.at(-1)).replaceAll('_', ' ')
  let text = ''
  if (a.how) text = `${a.id} ${a.how === 'taxi' ? 'taxis' : 'goes with a tractor'}, ${Math.round(a.length)} m, there at ${time(a.end)}`
  else if (a.any) return
  else if (a.why === 'no room there') text = `${a.id}: no room there`
  else text = a.blockers?.length ? `${a.id} is blocked. A way opens without ${names(a.blockers)}` : `${a.id} is boxed in, or that place cannot be reached`
  if (!a.how) $('took').textContent = ''
  else $('took').textContent = `Way found in ${a.ms < 1000 ? Math.round(a.ms) + ' ms' : (a.ms / 1000).toFixed(1) + ' s'}`
  if (!a.any) {
    say(text)
    if (a.how) chosen = ''
  }
  const li = document.createElement('li'),
    p = document.createElement('p'),
    i = document.createElement('i')
  i.textContent = time(a.clock)
  i.style.setProperty('--c', a.how ? TONE[a.how === 'taxi' ? 'Taxi' : 'Tow'] : TONE.Launch)
  p.append(i, text)
  li.append(p)
  $('log').prepend(li)
  while ($('log').children.length > 60) $('log').lastChild.remove()
  redraw()
}
let page = null
function orders() {
  const fresh = !page
  page ??= createLivePage(map, told, news)
  live = page
  if (!fresh) {
    live.reset()
    live.ask({ reset: true, clock: 0, any: 0 })
  }
  rows = live.rows
  log = []
  chosen = ''
  nextRandom = 0
  $('log').replaceChildren()
  $('took').textContent = ''
  say(HINT)
  $('names').checked = true
  $('rate').value = '4'
  redraw()
  if (location.search.includes('qa')) window.mapQA = { program: 'live', fault, live, tap, screen: (x, z) => ((u, v) => (upright() ? [canvas.clientWidth / 2 + v, canvas.clientHeight / 2 - u] : [canvas.clientWidth / 2 + u, canvas.clientHeight / 2 + v]))((x - view.x) * view.scale, (z - view.z) * view.scale), get t() { return t } }
}

// ---------------------------------------------------------------- the handler
const own = { off: new Set(), limits: {} }, // what the reader changed in the rulebook
  plan = { waves: 1, jets: 8, hawkeye: true, rescue: true, exchange: 1, preset: 'day' },
  ON = { start: 'Engine start', catapult: 'Which catapult', onto: 'Onto a catapult', launch: 'Who launches next', fire: 'When it launches', land: 'Landing', rescue: 'Rescue helicopter', park: 'Where to park after landing', tow: 'Towing back', drive: 'Tractors', lift: 'Lifts' },
  GRADE = { P: 'published', M: 'measured', E: 'estimate' }
function handle() {
  page ??= createLivePage(map, told, news)
  live = page
  wave = { zero: LIMITS.man.value, decisions: [], sure: 0, shown: -1, began: performance.now() }
  t = 0
  rows = []
  log = []
  chosen = ''
  $('log').replaceChildren()
  $('took').textContent = ''
  say('The handler looks at the deck')
  $('names').checked = true
  live.run({ waves: Array.from({ length: plan.waves }, () => ({ F18F: plan.jets, E2D: +plan.hawkeye })), rescue: plan.rescue, exchange: plan.exchange, preset: plan.preset, off: [...own.off], limits: own.limits })
  toggle(true)
  if (location.search.includes('qa')) window.mapQA = { program: 'handler', fault, live, go: (s) => ((t = s + wave.zero), toggle(false), paint()), get wave() { return wave }, get t() { return t } }
}
function news(n) {
  if (!wave) return
  wave.zero = n.zero
  wave.sure = n.sure
  wave.report = n.report
  wave.values = n
  for (const d of n.decisions) {
    // By time, not in the order in which they were decided.
    const li = document.createElement('li'),
      b = document.createElement('button'),
      i = document.createElement('i')
    i.textContent = stamp(d.t - n.zero)
    i.style.setProperty('--c', TONE[/Launch/.test(d.what) ? 'Launch' : /Lands/.test(d.what) ? 'Landing' : /Tow/.test(d.what) ? 'Tow' : /Chock/.test(d.what) ? 'Tractor' : /room/.test(d.what) ? 'Engines' : 'Taxi'])
    b.append(i, `${d.jet}  ${d.what}${d.why ? ', ' + d.why : ''}`)
    b.onclick = () => ((t = Math.min(wave.sure, d.t + 0.01)), redraw())
    li.append(b)
    const at = wave.decisions.findLastIndex((q) => q.t <= d.t) + 1
    $('log').insertBefore(li, $('log').children[at] || null)
    wave.decisions.splice(at, 0, d)
  }
  wave.shown = -1
  const took = ((performance.now() - wave.began) / 1000).toFixed(0)
  $('took').textContent = !n.done ? `Decided up to T${stamp(n.sure - n.zero)}` : n.report.fault ? 'The handler is stuck: ' + n.report.fault : `${n.report.launched} launches, ${n.report.landed} landings, ${n.report.towed} tows${n.report.lifted ? `, ${n.report.lifted} by lift` : ''}, decided in ${took} s`
  redraw()
}
// The clock of the handler's run: never past what is decided, and not through empty hours.
function playWave(ahead) {
  t = Math.min(ahead, wave.sure)
  const next = live.quietUntil(t)
  if (next && next - t > 12 && next - 3 <= wave.sure && next < Infinity) t = next - 3
  if (next === Infinity && wave.report) toggle(false)
}
function paintWave(f) {
  const now = wave.decisions.findLastIndex((d) => d.t <= t + 0.02),
    d = wave.decisions[now],
    n = wave.values
  if (n) $('why').textContent = `${f.jets.filter((a) => a.y > 2 || a.state === 'away').length} in the air, landing area ${f.strip}`
  if (now === wave.shown) return
  wave.shown = now
  if (d) say(`${d.jet}: ${d.what}${d.why ? ', ' + d.why : ''}`)
  ;[...$('log').children].forEach((li, i) => (i === now ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current')))
  const li = $('log').children[now]
  if (li?.clientHeight) li.scrollIntoView({ block: 'nearest' })
}
// The rulebook as a list to read and change.
function showRules() {
  const el = (tag, text, more = {}) => Object.assign(document.createElement(tag), { textContent: text }, more),
    usual = (id) => PRESETS[plan.preset].limits[id] ?? LIMITS[id].value,
    all = [el('h2', 'Flight plan')]
  // What flies.
  const field = (text, note, box) => {
    const label = el('label', '', { className: 'number' }),
      words = el('span', text)
    if (note) words.append(el('small', note))
    label.append(words, box)
    all.push(label)
  }
  const choice = (key, options, change = () => {}) => {
    const box = el('select', '')
    for (const [value, text] of options) box.append(new Option(text, value))
    box.value = plan[key]
    box.onchange = () => ((plan[key] = isNaN(box.value) ? box.value : +box.value), change())
    return box
  }
  const tick = (key) => {
    const box = el('input', '', { type: 'checkbox', checked: plan[key] })
    box.onchange = () => (plan[key] = box.checked)
    return box
  }
  field('Kind of flying', '', choice('preset', Object.entries(PRESETS).map(([k, p]) => [k, p.text]), showRules))
  field('Waves', 'The next one launches before the last one lands', choice('waves', [1, 2, 3, 4].map((n) => [n, n])))
  field('F/A-18F in each wave', '', choice('jets', Array.from({ length: 13 }, (_, i) => [i + 4, i + 4])))
  field('E-2D in each wave', '', tick('hawkeye'))
  field('Rescue helicopter', 'In the air from the first launch to the last landing', tick('rescue'))
  field('Aircraft that come back broken', 'Exchanged by lift', choice('exchange', [0, 1, 2, 3].map((n) => [n, n])))
  const again = el('button', 'Run this plan', { type: 'button', id: 'run' })
  again.onclick = () => (openRules(false), toggle(false), choose())
  all.push(again, el('p', 'The handler asks the rules below before every decision. Change some, then run again.'))
  for (const on in ON) {
    all.push(el('h2', ON[on]))
    for (const rule of RULES.filter((r) => r.on === on)) {
      const label = el('label', ''),
        box = el('input', '', { type: 'checkbox', checked: !own.off.has(rule.id) })
      box.onchange = () => (box.checked ? own.off.delete(rule.id) : own.off.add(rule.id))
      const words = el('span', rule.text)
      words.append(el('small', `${rule.kind !== 'prefer' ? (rule.bends ? 'Rule, bends when stuck' : 'Rule') : 'Preference'}, ${GRADE[rule.grade]}`))
      label.append(box, words)
      all.push(label)
    }
  }
  all.push(el('h2', 'Numbers'))
  for (const [id, l] of Object.entries(LIMITS)) {
    const label = el('label', '', { className: 'number' }),
      words = el('span', l.text),
      box = el('input', '', { type: 'number', min: 0, step: 'any', value: own.limits[id] ?? usual(id) })
    box.onchange = () => {
      const v = +box.value
      if (!(v > 0)) box.value = own.limits[id] ?? usual(id)
      else if (v === usual(id)) delete own.limits[id]
      else own.limits[id] = v
    }
    words.append(el('small', [l.unit === 's' ? 'Seconds' : l.unit === 'm/s' ? 'Metres a second' : l.unit === 'm' ? 'Metres' : 'How many', GRADE[l.grade]].join(', ')))
    label.append(words, box)
    all.push(label)
  }
  $('book').replaceChildren(...all)
}
const openRules = (on) => {
  document.body.classList.toggle('rules', on)
  $('open').textContent = on ? 'Close' : 'Plan and rules'
  $('open').setAttribute('aria-expanded', on)
}
$('open').onclick = () => openRules(!document.body.classList.contains('rules'))
$('again').onclick = () => (openRules(false), toggle(false), choose())
function choose() {
  eight = $('program').value === 'eight'
  if (wave) page.stop()
  live = wave = null
  const orders_ = $('program').value === 'live',
    handler_ = $('program').value === 'handler'
  document.body.classList.toggle('live', orders_ || handler_)
  document.body.classList.toggle('handler', handler_)
  if (!handler_) openRules(false)
  document.body.classList.toggle('eight', eight)
  t = 0
  size()
  fit()
  if (orders_) return orders()
  if (handler_) return handle()
  if (!eight) return story()
  const flying = new Set(event.jets.map((j) => j.id))
  rows = map.aircraft.filter((r) => !flying.has(r.label.split(' ').pop()))
  end = bar(event.end)
  const tone = (s) => (/Launch/.test(s) ? 'Launch' : /Lands/.test(s) ? 'Landing' : /Comes in/.test(s) ? 'Flight' : /Tow|Push/.test(s) ? 'Tow' : /tractor|Chock/.test(s) ? 'Tractor' : 'Taxi')
  log = event.steps.map((s) => [bar(s[0])])
  const first = event.launches[0].t,
    last = event.landings.at(-1).clear
  list(
    event.steps.map(([c, jet, text]) => [bar(c), stamp(c), `${jet}  ${text}`, tone(text)]),
    [
      [bar(first), 'Taxi', 'Aircraft taxi to the catapults'],
      [bar(SKIP[0]) - bar(first), 'Launch', 'Launch'],
      [bar(last) - bar(SKIP[0]), 'Landing', 'Recovery'],
      [end - bar(last), 'Tow', 'Respot'],
    ],
  )
  $('took').textContent = 'The hour in the air is skipped'
  t = Math.max(0, bar(-60))
  ready()
}
function story() {
  const deck = createDeck(map),
    began = performance.now(),
    it = play(deck)
  rows = deck.rows.filter((r) => r.spot !== SPOT).map((r) => ({ ...r }))
  const more = () => {
    if (eight || live) return // another program was chosen meanwhile
    const { value, done } = it.next()
    if (!done) {
      $('state').textContent = `Computing the deck: ${time(value.seconds)}`
      return setTimeout(more)
    }
    ;({ frames, log } = value)
    end = value.seconds
    const took = (performance.now() - began) / 1000
    $('took').textContent = value.fault ? 'Stopped: ' + value.fault : `${time(end)} min of deck work computed in ${took.toFixed(1)} s`
    fault = value.fault
    if (!frames.length) return
    log = [[0, 'parked'], ...log].slice(0, -1)
    const name = Object.fromEntries(frames.map((f) => [f.state, f.text]))
    list(
      log.map(([s, state]) => [s, time(s), name[state] || state, GROUP[state]]),
      log.map(([s, state], i) => [(log[i + 1]?.[0] ?? end) - s, GROUP[state], name[state]]),
    )
    ready()
  }
  more()
}
showRules()
choose()
