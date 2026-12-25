// Draws one moment of the deck from above. Ship coordinates in metres: x forward, z to
// starboard. The camera turns and scales them, so everything here is in metres.
import { ground } from './host.js'
import { box, outline, TUG } from '../experience/shapes.js'

export const COLOR = { sea: '#14313f', deck: '#4a4f51', edge: '#6b7275', paint: '#c9cdca', island: '#8b9497', jet: '#c3cbd0', hero: '#ffd23f', prop: '#aeb9c2', rotor: '#97a7a0', tug: '#f4f5f2', raised: '#f2665c', shuttle: '#ffd23f', wire: '#e7e2cf' }

// Half outlines seen from above: [metres ahead of the origin, half width].
const FUSE = { F18F: [[11.4, 0], [9.5, 0.55], [6, 0.8], [4.5, 1.7], [1, 1.9], [-5, 1.7], [-6.2, 1.2], [-6.2, 0]], E2D: [[8.6, 0], [8, 0.9], [4, 1.3], [-6, 1], [-9.5, 0.4], [-9.5, 0]], MH60: [[6.2, 0], [5.4, 1], [1, 1.25], [-3, 1], [-9, 0.35], [-12, 0.25], [-12, 0]] }
const both = (g, half) => {
  g.beginPath()
  half.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)))
  for (const [x, y] of [...half].reverse()) g.lineTo(x, -y)
  g.closePath()
}
const poly = (g, points) => {
  for (const s of [1, -1]) {
    g.beginPath()
    points.forEach(([x, y], i) => (i ? g.lineTo(x, s * y) : g.moveTo(x, s * y)))
    g.closePath()
    g.fill()
    g.stroke()
  }
}
// fold: 0 wings spread, 1 folded.
function aircraft(g, kind, fold) {
  const type = kind.split('_')[0]
  if (type === 'F18F') {
    const tip = 6.5 - 1.75 * fold
    poly(g, [[2.6, 1.6], [-0.2, tip], [-2.6, tip], [-3, 1.6]])
    poly(g, [[-4.2, 1.3], [-6, 3.6], [-7.1, 3.6], [-6.4, 1.2]])
    both(g, FUSE.F18F)
  } else if (type === 'E2D') {
    poly(g, fold > 0.5 ? [[1.5, 1], [1.2, 4.3], [-9, 4.6], [-9, 3.6], [-1.5, 3.4], [-1.5, 1]] : [[1.5, 1], [0.8, 12.2], [-1.2, 12.2], [-1.6, 1]])
    poly(g, [[-7.6, 0.6], [-8, 4], [-9.8, 4], [-9.6, 0.4]])
    both(g, FUSE.E2D)
    g.beginPath()
    g.arc(-2.4, 0, 3.65, 0, 7)
    g.fill()
    g.stroke()
  } else {
    both(g, FUSE.MH60)
    g.fill()
    g.stroke()
    g.lineWidth = 0.35
    g.beginPath()
    for (let i = 0; i < 4; i++) {
      const a = fold > 0.5 ? Math.PI + (i - 1.5) * 0.16 : Math.PI / 4 + (i * Math.PI) / 2
      g.moveTo(0, 0)
      g.lineTo(Math.cos(a) * 8.2, Math.sin(a) * 8.2)
    }
    g.stroke()
    return
  }
  g.fill()
  g.stroke()
}

export function createDrawing(map) {
  // The deck itself, once, as a picture of its half metre grid.
  const { cell, x0, z0, nx, nz } = map.ground,
    solid = ground(map.ground),
    picture = document.createElement('canvas')
  picture.width = nx
  picture.height = nz
  const p = picture.getContext('2d'),
    data = p.createImageData(nx, nz),
    rgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)),
    deck = rgb(COLOR.deck),
    edge = rgb(COLOR.edge)
  for (let j = 0; j < nz; j++)
    for (let i = 0; i < nx; i++) {
      const at = (a, b) => solid(x0 + (i + a + 0.5) * cell, z0 + (j + b + 0.5) * cell)
      if (!at(0, 0)) continue
      const rim = !at(1, 0) || !at(-1, 0) || !at(0, 1) || !at(0, -1)
      data.data.set([...(rim ? edge : deck), 255], (j * nx + i) * 4)
    }
  p.putImageData(data, 0, 0)

  const rect = (g, b) => {
    g.save()
    g.transform(b.c, b.s, -b.s, b.c, b.x, b.z)
    g.beginPath()
    g.rect(-b.a, -b.b, 2 * b.a, 2 * b.b)
    g.restore()
  }
  const place = (g, x, z, heading, draw) => {
    g.save()
    g.translate(x, z)
    g.rotate(-heading)
    draw()
    g.restore()
  }
  const lines = Object.fromEntries(map.parts.filter((r) => /^(shuttle|wire)_/.test(r.id)).map((r) => [r.id, r]))

  // The aircraft of the deck story with its bar.
  function one(g, f) {
    if (f.bar)
      place(g, f.bar.x, f.bar.z, f.bar.bar, () => {
        g.strokeStyle = f.attached ? COLOR.hero : '#c79a1e'
        g.lineWidth = 0.3
        g.beginPath()
        g.moveTo(0, 0)
        g.lineTo(6, 0)
        g.stroke()
      })
    g.strokeStyle = '#20272a'
    const high = Math.max(0, f.at.y - 20.02)
    if (high > 1) {
      g.globalAlpha = 0.35
      place(g, f.at.x + high * 0.35, f.at.z + high * 0.35, f.at.heading, () => {
        g.fillStyle = '#000'
        aircraft(g, 'F18F', f.fold)
      })
      g.globalAlpha = 1
    }
    g.lineWidth = 0.2
    g.fillStyle = COLOR.hero
    place(g, f.at.x, f.at.z, f.at.heading, () => aircraft(g, 'F18F', f.fold))
  }
  // The aircraft of the event. x, z, heading, y above the deck, fold, state.
  function fleet(g, f, names, chosen, text) {
    for (const [j, t] of f.tows) {
      const a = f.jets[j],
        [x, z, h] = f.tractors[t]
      g.strokeStyle = COLOR.hero
      g.lineWidth = 0.35
      g.beginPath()
      g.moveTo(a.x + Math.cos(a.heading) * map.axle.x, a.z - Math.sin(a.heading) * map.axle.x)
      g.lineTo(x - Math.cos(h) * 2.2, z + Math.sin(h) * 2.2)
      g.stroke()
    }
    g.strokeStyle = '#20272a'
    f.jets.forEach((a, i) => {
      const kind = a.kind || 'F18F'
      if (a.state === 'hangar') return
      // On its way down with a lift.
      if (a.y < -0.3) g.globalAlpha = Math.max(0.15, 1 + a.y / 12)
      if (a.y > 1) {
        g.globalAlpha = 0.35
        place(g, a.x + a.y * 0.35, a.z + a.y * 0.35, a.heading, () => {
          g.fillStyle = '#000'
          aircraft(g, kind, a.fold)
        })
        g.globalAlpha = 1
      }
      g.lineWidth = i === chosen ? 0.5 : 0.2
      if (a.hot && a.y < 2) {
        // Engines run.
        g.fillStyle = 'rgba(255,150,70,.55)'
        place(g, a.x, a.z, a.heading, () => {
          g.beginPath()
          for (const y of [-0.55, 0.55]) g.ellipse(-8, y, 1.5, 0.4, 0, 0, 7)
          g.fill()
        })
      }
      g.fillStyle = a.idle && i !== chosen ? (kind.startsWith('E2D') ? COLOR.prop : kind.startsWith('MH60') ? COLOR.rotor : COLOR.jet) : COLOR.hero
      place(g, a.x, a.z, a.heading, () => aircraft(g, kind, a.fold))
      g.globalAlpha = 1
      if (a.state === 'power') {
        // Full power against the raised deflector.
        g.fillStyle = 'rgba(255,140,60,.7)'
        place(g, a.x, a.z, a.heading, () => {
          g.beginPath()
          for (const y of [-0.5, 0.5]) g.ellipse(-8.6, y, 2.2, 0.35, 0, 0, 7)
          g.fill()
        })
      }
      if (names || i === chosen) text(a.id, a.x, a.z, '#17191a')
    })
  }

  // f: a frame of play(). rows: aircraft that stand still. options: {boxes, names, path}
  return function draw(g, f, rows, { boxes = false, names = false, path = null, paths = path ? [path] : [], goals = [], chosen = -1, text = () => {} } = {}) {
    g.lineJoin = 'round'
    g.imageSmoothingEnabled = false
    g.drawImage(picture, x0, z0, nx * cell, nz * cell)
    // Lifts: darker the lower they are.
    map.lifts.forEach((l, i) => {
      g.fillStyle = COLOR.deck
      g.strokeStyle = '#7d868a'
      g.lineWidth = 0.2
      g.beginPath()
      // The map has each lift one metre smaller on each side, as the viewer uses it.
      g.rect(l.min[0] - 1, l.min[1] - 1, l.max[0] - l.min[0] + 2, l.max[1] - l.min[1] + 2)
      g.fill()
      g.fillStyle = `rgba(8,18,24,${Math.min(0.75, f.lifts[i] / 11)})`
      g.fill()
      g.stroke()
    })
    // The landing line with its foul lines.
    place(g, map.recovery.p.x, map.recovery.p.z, map.recovery.a, () => {
      g.strokeStyle = f.strip === 'clear' ? 'rgba(110,205,140,.8)' : COLOR.raised
      g.lineWidth = 0.35
      g.setLineDash([3, 2])
      g.strokeRect(-55, -10, 180, 20)
      g.setLineDash([])
      g.strokeStyle = COLOR.paint
      g.lineWidth = 0.3
      g.beginPath()
      g.moveTo(-50, 0)
      g.lineTo(122, 0)
      g.stroke()
    })
    for (const n of [1, 2, 3, 4]) {
      const c = map.catapults[n],
        s = lines['shuttle_' + n],
        v = f.shuttles[n - 1]
      place(g, c.p.x, c.p.z, c.a, () => {
        g.strokeStyle = '#2b2f31'
        g.lineWidth = 0.55
        g.beginPath()
        g.moveTo(4, 0)
        g.lineTo(4 + s.max, 0)
        g.stroke()
      })
      g.fillStyle = COLOR.shuttle
      g.beginPath()
      g.arc(s.rest[0] + s.axis[0] * v, s.rest[2] + s.axis[2] * v, 0.9, 0, 7)
      g.fill()
      text(String(n), c.p.x + Math.cos(c.a) * (s.max + 8), c.p.z - Math.sin(c.a) * (s.max + 8), COLOR.paint)
    }
    map.fixed.deflectors.forEach((b, i) => {
      rect(g, b)
      const up = f.deflectors[i] / 50
      g.fillStyle = '#3c4143'
      g.fill()
      g.fillStyle = COLOR.raised
      g.globalAlpha = up > 0.04 ? 0.35 + 0.65 * up : 0
      g.fill()
      g.globalAlpha = 1
    })
    g.lineWidth = 0.22
    g.strokeStyle = COLOR.wire
    for (const n of [1, 2, 3]) {
      const w = lines['wire_' + n],
        run = f.wires[n - 1],
        [a, b] = w.ends
      g.beginPath()
      g.moveTo(a[0], a[2])
      g.lineTo((a[0] + b[0]) / 2 + w.axis[0] * run, (a[2] + b[2]) / 2 + w.axis[2] * run)
      g.lineTo(b[0], b[2])
      g.stroke()
    }
    rect(g, map.fixed.island)
    g.fillStyle = COLOR.island
    g.fill()
    for (const path of paths) {
      g.strokeStyle = 'rgba(255,210,63,.55)'
      g.lineWidth = 0.4
      g.beginPath()
      path.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z)))
      g.stroke()
    }
    // Where the ones under way will stand.
    g.save()
    g.globalAlpha = 0.4
    g.strokeStyle = g.fillStyle = COLOR.hero
    g.lineWidth = 0.2
    for (const p of goals) place(g, p.x, p.z, p.heading, () => aircraft(g, p.kind || 'F18F', 1))
    g.restore()
    g.strokeStyle = '#20272a'
    for (const r of rows) {
      g.lineWidth = 0.18
      g.fillStyle = r.kind.startsWith('F18F') ? COLOR.jet : r.kind.startsWith('E2D') ? COLOR.prop : COLOR.rotor
      place(g, r.x, r.z, r.heading, () => aircraft(g, r.kind, /folded/.test(r.kind) ? 1 : 0))
    }
    f.tractors.forEach(([x, z, h]) =>
      place(g, x, z, h, () => {
        g.fillStyle = COLOR.tug
        g.lineWidth = 0.18
        g.beginPath()
        g.rect(-2, -0.95, 3.85, 1.9)
        g.fill()
        g.stroke()
        g.fillStyle = '#2b2f31'
        g.fillRect(0.9, -0.7, 0.5, 1.4)
      }),
    )
    if (f.jets) fleet(g, f, names, chosen, text)
    else one(g, f)
    if (boxes) {
      g.strokeStyle = '#5fe0ff'
      g.lineWidth = 0.15
      const all = rows.flatMap((r) => outline(r.kind, 'high', r.x, r.z, r.heading, 0))
      const high = f.at ? Math.max(0, f.at.y - 20.02) : 9
      if (f.jets) for (const a of f.jets) if (a.y < 6 && a.y > -1 && a.state !== 'hangar') all.push(...outline((a.kind || 'F18F_folded').replace(/_.*/, a.fold < 0.6 ? '_spread' : '_folded'), 'high', a.x, a.z, a.heading, 0))
      if (high < 1) all.push(...outline(f.fold < 0.5 ? 'F18F_spread' : 'F18F_folded', 'high', f.at.x, f.at.z, f.at.heading, 0))
      for (const [x, z, h] of f.tractors) all.push(box(x, z, h, -2.7, TUG.front, TUG.half))
      for (const b of [...all, map.fixed.island]) {
        rect(g, b)
        g.stroke()
      }
    }
    if (names) for (const r of rows) text(r.label.split(' ').pop(), r.x, r.z, '#0d1417')
  }
}
