// The deck map: plays the deck story from above, much faster than real time.
import map from './Map.json'
import { createDeck, play } from './host.js'
import { SPOT } from '../experience/story.js'
import { createDrawing, COLOR } from './draw.js'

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
  rows = []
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
const moment = (s) => {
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
  if (!frames.length) return
  const r = canvas.width / canvas.clientWidth,
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    f = moment(t),
    up = upright(),
    texts = []
  if ($('follow').checked) Object.assign(view, { x: f.at.x, z: f.at.z })
  g.setTransform(r, 0, 0, r, 0, 0)
  g.fillStyle = COLOR.sea
  g.fillRect(0, 0, w, h)
  g.translate(w / 2, h / 2)
  if (up) g.rotate(-Math.PI / 2)
  g.scale(view.scale, view.scale)
  g.translate(-view.x, -view.z)
  const from = Math.max(0, Math.floor((t - 25) / 0.25)),
    trail = $('trail').checked && frames.slice(from, Math.floor(t / 0.25) + 1).map((q) => [q.at.x, q.at.z])
  draw(g, f, rows, { boxes: $('boxes').checked, names: $('names').checked, path: trail, text: (...a) => texts.push(a) })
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
  const away = Math.hypot(f.at.x - 166, f.at.z)
  if (away > 260) chart(f, w)
  $('clock').textContent = time(t)
  $('state').textContent = f.text
  $('why').textContent = f.why ? 'Waits: ' + f.why : f.strip === 'clear' ? 'Landing area clear' : 'Landing area foul'
  if (document.activeElement !== $('seek') || playing) $('seek').value = t
  $('seek').setAttribute('aria-valuetext', `${time(t)}, ${f.text}`)
  let now = -1
  log.forEach(([s], i) => s <= t + 1e-6 && (now = i))
  ;[...$('log').children].forEach((li, i) => (i === now ? li.setAttribute('aria-current', 'step') : li.removeAttribute('aria-current')))
}
function chart(f, w) {
  const n = Math.min(210, w * 0.42),
    x = w - n - 12,
    y = 12
  g.fillStyle = 'rgba(10,24,32,.86)'
  g.fillRect(x, y, n, n)
  g.save()
  g.beginPath()
  g.rect(x, y, n, n)
  g.clip()
  const flown = frames.filter((q) => ['Flight', 'Landing', 'Launch'].includes(GROUP[q.state])).map((q) => [q.at.x, q.at.z]),
    lo = [0, 1].map((i) => Math.min(...flown.map((p) => p[i]))),
    hi = [0, 1].map((i) => Math.max(...flown.map((p) => p[i]))),
    k = (n - 34) / Math.max(hi[0] - lo[0], hi[1] - lo[1]),
    X = (p) => x + n / 2 + (p[0] - (lo[0] + hi[0]) / 2) * k,
    Y = (p) => y + n / 2 + (p[1] - (lo[1] + hi[1]) / 2) * k
  g.strokeStyle = 'rgba(255,210,63,.4)'
  g.lineWidth = 1.5
  g.beginPath()
  flown.forEach((p, i) => (i ? g.lineTo(X(p), Y(p)) : g.moveTo(X(p), Y(p))))
  g.stroke()
  g.fillStyle = '#eef0ee'
  g.fillRect(X([0, 0]), Y([0, -39]), Math.max(8, 333 * k), Math.max(3, 78 * k))
  g.fillStyle = COLOR.hero
  g.beginPath()
  g.arc(X([f.at.x]), Y([0, f.at.z]), 5, 0, 7)
  g.fill()
  g.restore()
  g.fillStyle = '#eef0ee'
  g.font = '500 13px system-ui, sans-serif'
  g.textAlign = 'left'
  g.fillText(`${Math.round((f.at.y - 20) / 0.3048)} ft`, x + 8, y + 13)
}
const redraw = () => (mask ||= requestAnimationFrame(paint))

let last = 0
function tick(now) {
  if (!playing) return
  t = Math.min(end, t + (Math.min(100, now - last) / 1000) * +$('rate').value)
  last = now
  if (t >= end) t = 0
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
for (const id of ['boxes', 'names', 'trail', 'follow']) $(id).onchange = () => (id === 'follow' && !$('follow').checked && fit(), redraw())
$('fit').onclick = () => (($('follow').checked = false), fit(), redraw())
addEventListener('keydown', (e) => {
  if (/INPUT|SELECT|BUTTON/.test(e.target.tagName) && e.key === ' ') return
  if (e.key === ' ') toggle()
  else if (e.target !== $('seek') && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) t = Math.max(0, Math.min(end, t + (e.key === 'ArrowRight' ? 1 : -1)))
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
canvas.onpointerdown = (e) => (canvas.setPointerCapture(e.pointerId), fingers.set(e.pointerId, [e.offsetX, e.offsetY]))
canvas.onpointerup = canvas.onpointercancel = (e) => fingers.delete(e.pointerId)
canvas.onpointermove = (e) => {
  const old = fingers.get(e.pointerId)
  if (!old) return
  const now = [e.offsetX, e.offsetY],
    other = [...fingers].find(([id]) => id !== e.pointerId)?.[1]
  fingers.set(e.pointerId, now)
  if (other) return zoom(Math.hypot(now[0] - other[0], now[1] - other[1]) / Math.max(1, Math.hypot(old[0] - other[0], old[1] - other[1])), other[0], other[1])
  $('follow').checked = false
  const dx = now[0] - old[0],
    dy = now[1] - old[1],
    [u, v] = upright() ? [-dy, dx] : [dx, dy]
  view.x -= u / view.scale
  view.z -= v / view.scale
  redraw()
}
new ResizeObserver(() => (size(), fit(), redraw())).observe(canvas)

function start() {
  const deck = createDeck(map),
    began = performance.now(),
    it = play(deck)
  rows = deck.rows.filter((r) => r.spot !== SPOT).map((r) => ({ ...r }))
  size()
  fit()
  const more = () => {
    const { value, done } = it.next()
    if (!done) {
      $('state').textContent = `Computing the deck: ${time(value.seconds)}`
      return setTimeout(more)
    }
    ;({ frames, log } = value)
    end = value.seconds
    const took = (performance.now() - began) / 1000
    $('seek').max = end
    $('total').textContent = time(end)
    $('took').textContent = value.fault ? 'Stopped: ' + value.fault : `${time(end)} min of deck work computed in ${took.toFixed(1)} s`
    if (!frames.length) return
    log = [[0, 'parked'], ...log].slice(0, -1)
    const name = Object.fromEntries(frames.map((f) => [f.state, f.text]))
    $('log').replaceChildren(
      ...log.map(([s, state]) => {
        const li = document.createElement('li'),
          b = document.createElement('button'),
          i = document.createElement('i')
        i.textContent = time(s)
        i.style.setProperty('--c', TONE[GROUP[state]])
        b.append(i, name[state] || state)
        b.onclick = () => ((t = s + 0.01), redraw())
        li.append(b)
        return li
      }),
    )
    $('bands').replaceChildren(
      ...log.map(([s, state], i) => {
        const e = document.createElement('i')
        e.style.cssText = `flex:${(log[i + 1]?.[0] ?? end) - s};background:${TONE[GROUP[state]]}`
        e.title = name[state]
        return e
      }),
    )
    redraw()
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) toggle(true)
    if (location.search.includes('qa')) window.mapQA = { frames, log, seconds: end, fault: value.fault, go: (s) => ((t = s), toggle(false), paint()) }
  }
  more()
}
start()
