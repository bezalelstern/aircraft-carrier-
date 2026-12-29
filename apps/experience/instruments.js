// Original, illustrative displays. Positions are in a 384-square cell of the
// instrument atlas. Speed is in knots, height in feet relative to the deck.
import * as T from 'three'

const rad = Math.PI / 180
const digits = (n) => String(Math.round(n + 360) % 360).padStart(3, '0')

function surface(size) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace

  const c = canvas.getContext('2d')
  function pen(col, width = 2) {
    c.fillStyle = c.strokeStyle = col
    c.lineWidth = width
  }
  function text(s, x, y, h = 17) {
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.font = 'bold ' + h + 'px monospace'
    c.fillText(s, x, y)
  }
  function line(...points) {
    c.beginPath()
    for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1])
    c.stroke()
  }
  function arc(x, y, r, a = 0, b = 360) {
    c.beginPath()
    c.arc(x, y, r, a * rad, b * rad)
    c.stroke()
  }
  return { c, map, pen, text, line, arc }
}

function attitude({ c, text, line, arc, pen }, s) {
  c.save()
  arc(192, 190, 131)
  c.clip()
  c.translate(192, 190)
  c.rotate(s.bank)
  c.translate(0, s.pitch * 4)
  pen('#14392b')
  c.fillRect(-200, 0, 400, 400)
  pen('#90ffa1', 3)
  line(-160, 0, 160, 0)
  for (let i = -6; i <= 6; i++)
    if (i) {
      const y = -i * 20,
        w = i % 2 ? 24 : 52
      line(-w, y, w, y)
      if (i % 2 === 0 && Math.abs(i) !== 4) for (const k of [-1, 1]) text(i * 5, k * 69, y, 16)
    }
  c.restore()
  for (let i = -60; i <= 60; i += 10) {
    c.save()
    c.translate(192, 190)
    c.rotate(i * rad)
    line(0, -133, 0, i % 30 ? -142 : -153)
    c.restore()
  }
  pen('#e1ffc3', 4)
  line(126, 190, 171, 190, 192, 204, 213, 190, 258, 190)
  pen('#96ffa4')
  text(s.speed, 58, 98, 26)
  text(s.feet, 322, 98, 26)
  c.strokeRect(21, 79, 74, 36)
  c.strokeRect(277, 79, 90, 36)
  text('AX ' + s.g, 49, 282)
  text(digits(s.heading), 192, 330, 23)
  text('  ADI    NAV    INS    HSI  ', 192, 362)
}

function engines({ c, pen, text, line, arc }, s) {
  text('ENGINE     STATUS', 192, 24, 19)
  const values = [
    ['PWR', 100 * s.thr],
    ['RPM', 55 + 45 * s.thr],
    ['EGT', 310 + 485 * s.thr],
    ['OIL', 45 + 53 * s.thr],
  ]
  values.forEach(([name, v], i) => {
    const y = 79 + i * 75
    pen('#94eda2')
    text(name, 192, y, 19)
    for (const x of [84, 300]) {
      arc(x, y, 34, 150, 390)
      for (let a = 150; a <= 390; a += 24) {
        const u = Math.cos(a * rad),
          w = Math.sin(a * rad)
        line(x + 30 * u, y + 30 * w, x + 36 * u, y + 36 * w)
      }
      pen('#ffc066', 4)
      arc(x, y, 34, 368, 390)
      pen('#a5ffaf', 3)
      const angle = (156 + 203 * s.thr) * rad
      line(x, y, x + 30 * Math.cos(angle), y + 30 * Math.sin(angle))
      text(Math.round(v), x, y + 15, 21)
    }
  })
  text('L      ' + (s.gear ? 'GEAR DN' : 'GEAR UP') + '      R', 192, 362)
}

function controls({ c, pen, text, line }, s) {
  pen('#164229')
  c.fillRect(0, 0, 384, 384)
  pen('#8cff86')
  text('CNI', 50, 32, 24)
  text('INS    ' + digits(s.heading), 211, 32, 24)
  text('ON', 343, 32, 20)
  line(10, 56, 374, 56)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++) {
      const x = 12 + j * 68,
        y = 69 + i * 60
      c.strokeRect(x, y, 61, 54)
      text(['1', '2', '3', '4', '5', '6', '7', '8', '9', 'CLR', '0', 'ENT'][3 * i + j], x + 30, y + 28, 24)
    }
  ;['COM 1', 'COM 2', 'NAV', 'IFF', 'A/P'].forEach((k, i) => {
    c.strokeRect(234, 70 + i * 48, 140, 43)
    text(k, 300, 93 + i * 48, 21)
  })
  text('CH  01', 76, 345, 24)
  text('CH  02', 305, 345, 24)
}

function compass({ c, text, arc, pen, line }, s) {
  pen('#72e6ce')
  arc(192, 192, 150)
  arc(192, 192, 78)
  for (let i = 0; i < 360; i += 5) {
    c.save()
    c.translate(192, 192)
    c.rotate((i - s.heading) * rad)
    line(0, -149, 0, i % 30 ? -141 : -133)
    if (i % 30 === 0) text(['N', 'E', 'S', 'W'][i / 90] ?? i / 10, 0, -119, 20)
    c.restore()
  }
  pen('#f2ffc7', 4)
  line(192, 148, 192, 229)
  line(154, 202, 192, 178, 230, 202)
  line(177, 228, 192, 220, 207, 228)
  text(digits(s.heading), 192, 21, 24)
  text('HSI', 45, 352)
  text('TRU', 339, 352)
}

function combiner({ c, map, line, text, arc, pen }, s) {
  c.clearRect(0, 0, 640, 640)
  c.save()
  // The virtual eye is fixed in the seat. Project the world horizon onto
  // the glass in front of it, independent of viewport, zoom and head turns.
  c.translate(320, 239)
  c.shadowBlur = 5
  c.shadowColor = '#00ef4c'
  pen('#71ff80', 3.9)
  c.save()
  c.rotate(s.bank)
  const f = ((7.047 - s.eyeX) * 640) / 0.204
  for (let angle = -30; angle <= 30; angle += 5) {
    const y = f * Math.tan((s.pitch - angle) * rad)
    if (y < -104 || y > 245) continue
    c.setLineDash(angle < 0 ? [12, 6] : [])
    for (const k of [-1, 1]) {
      if (!angle) line(k * 50, y, k * 151, y)
      else {
        line(k * 48, y, k * 114, y, k * 114, y + Math.sign(angle) * 12)
        text(Math.abs(angle), k * 139, y, 23)
      }
    }
  }
  c.restore()
  c.setLineDash([])
  for (let i = -3; i <= 3; i++) {
    const x = (i * 5 - (s.heading % 5)) * 12
    line(x, -138, x, -127)
    if (Math.abs(x) < 116) text(digits(s.heading + i * 5 - (s.heading % 5)), x, -160, 22)
  }
  line(-12, -113, 0, -125, 12, -113)
  line(-23, -6, -12, 3, 0, -6, 12, 3, 23, -6)
  for (const k of [-1, 1]) {
    c.strokeRect(k * 220 - 58, -29, 116, 51)
    text(k < 0 ? s.speed : s.feet, k * 220, -2, 34)
  }
  arc(0, 83, 17)
  line(-48, 83, -17, 83)
  line(17, 83, 48, 83)
  line(0, 66, 0, 51)
  text('AX ' + s.g, -211, 94, 24)
  text('M ' + s.mach, -199, 136, 25)
  text(s.gear ? 'DN' : 'UP', 205, 105, 26)

  c.restore()
  map.needsUpdate = true
}

export function instruments() {
  const screens = surface(768),
    hud = surface(640)
  const { c, pen, map } = screens
  let last = ''
  function update(root, flight, eyeX) {
    const r = flight.readings()
    const circuit = flight.mode() === 'circuit' ? flight.shown() : null
    const sample = (k) => (circuit ? circuit[k] : flight.value(k))
    const axis = new T.Euler().setFromQuaternion(root.getWorldQuaternion(new T.Quaternion()), 'YZX')
    const s = {
      eyeX,
      speed: Math.round(r.speed),
      feet: Math.round(r.height / 0.3048),
      g: r.g.toFixed(1),
      mach: (r.speed / 661).toFixed(2),
      bank: Math.round(axis.x * 500) / 500,
      pitch: Math.round((axis.z / rad) * 20) / 20,
      heading: (Math.round((360 - axis.y / rad) * 5) / 5) % 360,
      gear: sample('gear') < 0.5,
      thr: Math.round(T.MathUtils.clamp(sample('thr'), 0, 1) * 100) / 100,
    }
    const key = JSON.stringify(s)
    if (key === last) return
    last = key
    combiner(hud, s)
    ;[attitude, engines, controls, compass].forEach((paint, i) => {
      c.save()
      c.translate((i % 2) * 384, Math.floor(i / 2) * 384)
      c.beginPath()
      c.rect(0, 0, 384, 384)
      c.clip()
      pen('#041610')
      c.fillRect(0, 0, 384, 384)
      pen('#94ffa2')
      paint(screens, s)
      const sheen = c.createLinearGradient(0, 0, 90, 384)
      sheen.addColorStop(0, '#b0d2ed39')
      sheen.addColorStop(0.54, '#42798a0e')
      sheen.addColorStop(1, '#02060435')
      c.fillStyle = sheen
      c.fillRect(0, 0, 384, 384)
      c.fillStyle = '#01090630'
      for (let y = 0; y < 384; y += 4) c.fillRect(0, y, 384, 1)
      c.restore()
    })
    map.needsUpdate = true
  }
  return { map, glass: hud.map, update }
}
