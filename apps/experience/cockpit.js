// G08 front station. Work in millimetres from the centre of the fascia,
// starboard / up / aft, and convert to the aircraft frame only once.
import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { DECK } from '../../Ocean/layers.js'
import { instruments } from './instruments.js'

export const frontEye = [6.438, 2.979, 0]
const black = 0x101317,
  rubber = 0x1c2024,
  grey = 0x34393d,
  steel = 0x737779,
  white = 0xd7d6c9
const V = (...args) => new T.Vector3(...args)

function panel(root) {
  const station = new T.Group()
  station.name = 'FrontStation'
  station.position.set(7.017, 2.657, 0)
  station.scale.setScalar(0.001)
  station.rotation.y = -Math.PI / 2
  root.add(station)
  const hardware = [],
    panes = [],
    mirrors = [],
    marks = []
  const displays = instruments()
  function mesh(name, g, m) {
    const o = new T.Mesh(g, m)
    o.name = name
    o.layers.set(DECK)
    station.add(o)
    return o
  }
  function part(g, color, x, y, z, rz = 0) {
    if (g.index) g = g.toNonIndexed()
    const rgb = new T.Color(color),
      n = g.attributes.position.count
    const colors = new Float32Array(3 * n)
    for (let i = 0; i < n; i++) rgb.toArray(colors, 3 * i)
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    hardware.push(g.rotateZ(rz).translate(x, y, z))
  }
  function box(x, y, z, w, h, d, color, bevel = 0, angle = 0) {
    part(bevel ? new RoundedBoxGeometry(w, h, d, 1, bevel) : new T.BoxGeometry(w, h, d), color, x, y, z, angle)
  }
  function disk(x, y, z, r, h, color, n = 16) {
    part(new T.CylinderGeometry(r, r, h, n).rotateX(Math.PI / 2), color, x, y, z)
  }
  function line(x, y, z, X, Y, Z, r, col) {
    const a = V(x, y, z),
      b = V(X, Y, Z),
      center = a.clone().lerp(b, 0.5)
    const g = new T.CylinderGeometry(r, r, a.distanceTo(b), 10)
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0, 1, 0), b.sub(a).normalize()))
    part(g, col, ...center)
  }
  function bolt(x, y, z, r = 2.6) {
    disk(x, y, z, r + 1, 1, black, 10)
    disk(x, y, z + 1, r, 1.5, steel, 8)
    box(x, y, z + 1.9, 1, 1.52 * r, 0.6, black, 0, Math.sin(x + y) * 2)
  }
  function knob(x, y, z, r = 9) {
    disk(x, y, z, r + 2, 3, black)
    disk(x, y, z + 6, r, 11, grey, 12)
    disk(x, y, z + 12, r - 1, 2, rubber, 12)
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6
      box(x + r * Math.sin(a), y + r * Math.cos(a), z + 6, 1.8, 1.5, 10, black, 0, -a)
    }
    box(x - 1, y + r * 0.36, z + 13, 2, r * 0.9, 1, white, 0, 0.3)
  }
  // Stencil sheet shared by all labels and annunciators.
  const sheet = document.createElement('canvas')
  sheet.width = 1024
  sheet.height = 512
  const ink = sheet.getContext('2d')
  let count = 0
  function tile(batch, x, y, z, w, h, u, v, du, dv, angle = 0) {
    const g = new T.PlaneGeometry(w, h)
    const uv = g.attributes.uv
    for (let i = 0; i < 4; i++) uv.setXY(i, u + du * uv.getX(i), 1 - v - dv * (1 - uv.getY(i)))
    batch.push(g.rotateZ(angle).translate(x, y, z))
  }
  function label(s, x, y, z, w, h = 5, col = '#dbded4', bg = 'transparent') {
    const u = (count % 8) * 128,
      v = Math.floor(count++ / 8) * 32
    ink.fillStyle = bg
    ink.fillRect(u, v, 128, 32)
    ink.fillStyle = col
    ink.font = 'bold 24px sans-serif'
    ink.textAlign = 'center'
    ink.textBaseline = 'middle'
    ink.fillText(s, u + 64, v + 17, 118)
    tile(marks, x, y, z, w, h, u / 1024, v / 512, 1 / 8, 1 / 16)
  }
  // Recesses, rolled edges and seals keep the lit faces below the keys.
  box(0, -590, 270, 795, 46, 1200, black)
  box(0, -116, -74, 641, 485, 129, black, 26)
  box(0, -30, -15, 580, 330, 46, grey, 18)
  box(0, 137, -115, 488, 45, 298, rubber, 22)
  box(0, 143, 21, 474, 27, 34, black, 12)
  box(0, -193, 16, 222, 194, 38, rubber, 12)
  function bezel(x, y, z, i, w = 139, h = 139) {
    const full = i !== 2
    box(x, y, z, w + 56, h + 56, 28, black, 9)
    box(x, y, z + 13, w + 49, h + 49, 10, grey, 5)
    box(x, y, z + 18, w + 42, h + 42, 6, rubber, 3)
    box(x, y, z + 21, w + 10, h + 10, 5, black, 2)
    tile(panes, x, y, z + 24, w, h, (i % 2) * 0.5, Math.floor(i / 2) * 0.5, 0.5, 0.5)
    for (const k of [-1, 1]) {
      for (const j of [-1, 1]) bolt(x + k * (w / 2 + 19), y + j * (h / 2 + 19), z + 19, 2.2)
      for (let a = -2; a <= 2; a++) {
        const key = (px, py) => {
          box(px, py, z + 22, 14, 14, 5, black)
          box(px, py, z + 25, 11, 11, 6, 0x646863, 2)
          box(px, py, z + 28, 8, 8, 1, 0x3a4040)
          disk(px, py, z + 28.8, 1.3, 1, white, 6)
        }
        if (full) key(x + k * (w / 2 + 14), y + (a * h) / 5)
        if (full || k < 0) key(x + (a * w) / 5, y + k * (h / 2 + 14))
      }
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 183
    bezel(x, 24, 13, side < 0 ? 0 : 1, 130, 130)
    // Curved shoulders of the glare shield and the outboard fascia.
    box(x, 132, 4, 173, 57, 60, black, 18)
    box(x, 149, 26, 157, 16, 32, 0x252a30, 7)
    box(side * 256, 82, -5, 88, 146, 63, rubber, 24, side * 0.61)
    box(side * 295, -41, 26, 44, 221, 38, grey, 6)
    box(side * 295, -13, 45, 39, 128, 13, black, 5)
    for (let i = 0; i < 3; i++) {
      const y = 28 - i * 39
      disk(295 * side, y, 57, 12, 11, grey, 12)
      disk(295 * side, y, 63, 8, 3, black)
      line(295 * side, y, 62, 295 * side, y + (i === 1 ? -8 : 8), 82, 3.6, steel)
    }
    knob(x - 40, 120, 37, 8)
    knob(x + 40, 120, 37, 8)
    label('BRT', x - 40, 134, 38, 26)
    label('CONT', x + 40, 134, 38, 26)
    label('DAY', x, 131, 38, 24)
    line(x, 115, 37, x, 122, 54, 3.5, steel)
    box(119 * side, 138, 35, 41, 27, 14, grey, 4)
    label(side < 0 ? 'CAUT' : 'WARN', side * 119, 138, 43, 34, 17, side < 0 ? '#d29745' : '#bf5544', '#291915')
    for (let i = 0; i < 8; i++) box(side * (118 + i * 14), 159, -29, 7, 3, 51, black)
    // Console ledges and striped pull handles.
    box(side * 362, -190, 136, 81, 322, 782, rubber, 12)
    box(side * 369, -24, 161, 71, 18, 712, grey, 6)
    box(side * 365, -15, 161, 42, 8, 697, black, 4)
    box(side * 310, -68, 133, 19, 144, 27, black, 7)
    for (let i = -6; i <= 6; i++) box(side * 310, -68 + i * 10, 147, 17, 8, 4, i % 2 ? black : 0xe3ae37, 0, 0.32)
    for (let i = 0; i < 7; i++) bolt(side * 394, -11, 95 * i)
    box(x, -142, 14, 171, 136, 36, rubber, 6)
    for (let i = -1; i <= 1; i++) {
      const px = x + i * 53
      disk(px, -120, 34, 24, 9, black)
      disk(px, -120, 39, 21, 2, grey)
      disk(px, -120, 41, 19, 3, black)
      for (let n = 0; n < 12; n++) {
        const a = (n * Math.PI) / 6
        box(px + 16 * Math.sin(a), -120 + 16 * Math.cos(a), 43, 1.5, 4, 1, white, 0, -a)
      }
      box(px, -120, 44, 1.7, 27, 1, white, 0, Math.sin(px) * 2)
      knob(px, -171, 35)
    }
  }
  bezel(0, 42, 18, 2, 134, 104)
  bezel(0, -178, 35, 3)
  for (const k of [-1, 1]) {
    knob(58 * k, -44, 47, 12)
    label('VOL', 58 * k, -26, 50, 26)
    for (let i = 0; i < 4; i++) knob(81 * k, 6 + 25 * i, 39, 7)
  }
  box(0, 151, 38, 190, 52, 32, rubber, 6)
  box(0, 149, 56, 178, 43, 6, grey, 2)
  for (let i = -2; i <= 2; i++) {
    const x = i * 34
    label(['BRT', 'ALT', 'HUD', 'ATT', 'BAL'][i + 2], x, 161, 60, 24, 6)
    if (i % 2) line(x, 141, 59, x, 149, 77, 3.3, steel)
    else knob(x, 142, 59, 8)
  }
  for (const k of [-1, 1]) for (const j of [-1, 1]) bolt(84 * k, 149 + 15 * j, 60, 2)
  // Optical bench, twin supports, edge-lit combiner.
  box(0, 180, -27, 187, 21, 165, black, 10)
  disk(0, 184, 49, 7, 11, steel)
  for (const k of [-1, 1]) {
    box(k * 89, 225, -35, 20, 85, 52, black, 5, -k * 0.12)
    line(k * 85, 181, -24, k * 104, 344, -24, 6, rubber)
    line(k * 85, 181, -16, k * 104, 344, -16, 2, steel)
    for (let i = 0; i < 3; i++) bolt(k * (89 + i * 6), 211 + 57 * i, -13, 3)
    line(k * 104, 344, -29, k * 38, 399, -29, 2.7, grey)
    line(k * 104, 344, -56, k * 38, 399, -56, 1.7, steel)
  }
  for (const z of [-29, -56]) line(-38, 399, z, 38, 399, z, 2.2, grey)
  const shape = new T.Shape()
  shape.moveTo(-84, 191)
  shape.lineTo(-104, 344)
  shape.lineTo(-38, 399)
  shape.lineTo(38, 399)
  shape.lineTo(104, 344)
  shape.lineTo(84, 191)
  shape.closePath()
  const glass = new T.ShapeGeometry(shape)
  const pos = glass.attributes.position
  for (let i = 0; i < pos.count; i++) glass.attributes.uv.setXY(i, 0.5 + pos.getX(i) / 204, (pos.getY(i) - 194) / 204)
  glass.translate(0, 0, -30)
  const tint = mesh(
    'Combiner',
    glass,
    new T.MeshBasicMaterial({ color: 0x1e574d, transparent: true, opacity: 0.21, depthWrite: false }),
  )
  // Map the full optical opening, with the zero-pitch line at eye level.

  const hud = mesh(
    'FlightHUD',
    glass,
    new T.MeshBasicMaterial({
      map: displays.glass,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    }),
  )
  hud.renderOrder = tint.renderOrder + 2
  // Central control column and grip.
  line(0, -480, 172, 0, -230, 177, 18, grey)
  line(0, -230, 177, 0, -143, 186, 20, black)
  box(0, -138, 182, 54, 54, 46, rubber, 10)
  disk(-10, -130, 206, 9, 8, grey)
  disk(11, -128, 206, 7, 6, 0x923625)
  // Sill trim, recessed joints and the three approach indexer lenses.
  for (const side of [-1, 1]) {
    box(360 * side, 13, 167, 73, 85, 85, rubber, 8)
    box(360 * side, 11, 208, 60, 73, 8, grey, 4)
    for (const k of [-1, 1]) for (const l of [-1, 1]) bolt(side * 360 + k * 22, 12 + l * 26, 213, 3)
    box(360 * side, 13, 216, 25, 49, 12, black, 5)
    for (let i = -1; i <= 1; i++) box(360 * side, 13 + 10 * i, 223, 21, 3, 3, steel)
    box(304 * side, -131, 14, 72, 252, 55, rubber, 9)
    box(317 * side, -221, 155, 56, 262, 367, black, 8)
    box(245 * side, 117, 44, 44, 32, 8, grey, 3)
    for (let i = 0; i < 3; i++)
      label(
        (side < 0 ? ['FCS', 'APU', 'HYD'] : ['GEN', 'FUEL', 'OIL'])[i],
        245 * side,
        127 - 10 * i,
        49,
        33,
        8,
        '#e1ab55',
        '#271e14',
      )
    // Diagonal reinforcement and fasteners at the foot of the bow.
    line(side * 345, 34, 174, side * 309, 94, 106, 12, black)
    box(side * 152, 165, 16, 80, 19, 15, rubber, 4)
    for (const k of [-1, 1]) bolt(side * 152 + k * 33, 165, 24, 2)
    label(side < 0 ? 'CANOPY' : 'STANDBY', side * 152, 165, 24, 54, 10, '#b3c5b8', '#191f22')
  }
  box(-116, 236, -28, 25, 76, 23, black, 5)
  const cue = mesh('ApproachCue', new T.RingGeometry(4, 6, 18), new T.MeshBasicMaterial({ toneMapped: false }))
  cue.position.set(-116, 236, -3)
  for (let i = -1; i <= 1; i++) {
    const y = 236 + 23 * i
    disk(-116, y, -13, 10, 7, grey)
    disk(-116, y, -8, 8, 5, black)
    label(['V', 'O', 'Λ'][i + 1], -116, y, -5, 13, 16, ['#cc745f', '#fbc54d', '#79b386'][i + 1])
  }
  // Canopy bow, captive fasteners, cables and grab handles.
  for (const side of [-1, 1]) {
    const arch = (a, r) => [side * r * Math.sin(a), 46 + 385 * Math.cos(a), 128 + 79 * (1 - Math.cos(a))]
    // A continuous moulded liner behind the weather seal.
    const edge = new T.CatmullRomCurve3(Array.from({ length: 40 }, (_, i) => V(...arch(i * 0.042, 355))))
    part(new T.TubeGeometry(edge, 48, 26, 12, false), rubber, 0, -8, -14)
    part(new T.TubeGeometry(edge, 48, 6, 8, false), grey, 0, -16, 10)
    for (let i = 0; i < 38; i++) {
      const a = i * 0.042,
        b = a + 0.042
      line(...arch(a, 373), ...arch(b + 0.003, 373), 13, rubber)
      line(...arch(a, 385), ...arch(b, 385), 4, steel)
      if (i % 3 === 1) {
        const [x, y, z] = arch(a, 373)
        bolt(x, y, z + 13, 3)
      }
    }
    for (const a of [0.44, 0.87]) {
      const [x, y, z] = arch(a, 373)
      line(x, y, z, x * 0.84, y - 29, z + 18, 7, black)
    }
    // Convex side mirrors sit on the inner edge of the bow.
    const angle = side * 0.39
    box(side * 280, 208, 203, 62, 117, 21, black, 10, angle)
    box(side * 280, 208, 214, 56, 111, 6, steel, 3, angle)
    tile(mirrors, side * 280, 208, 218, 49, 105, side < 0 ? 0 : 1, 0, -side, 1, angle)
    const grip = (a) => {
      const [x, y, z] = arch(a, 373)
      return [x * 0.84, y - 29, z + 18]
    }
    line(...grip(0.44), ...grip(0.87), 7, grey)
  }
  // One stylised reflection for both mirrors avoids two more sea and deck passes.
  const reflection = document.createElement('canvas')
  reflection.width = 128
  reflection.height = 256
  const ctx = reflection.getContext('2d')
  const sky = ctx.createLinearGradient(0, 0, 0, 256)
  for (const [stop, col] of [
    [0, '#3e546d'],
    [0.48, '#bfd4dc'],
    [0.5, '#879699'],
    [1, '#243345'],
  ])
    sky.addColorStop(stop, col)
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, 128, 256)
  function silhouette(col, path) {
    ctx.fillStyle = col
    ctx.fill(new Path2D(path))
  }
  silhouette('#4d535d', 'M21 206 L51 85 L72 92 L56 219Z')
  silhouette('#232830', 'M31 207 L64 90 L72 92 L56 219Z')
  silhouette('#bbc2c6', 'M0 225 L34 166 L128 128 L128 145 L71 192 L69 256 L0 256Z')
  silhouette('#38404b', 'M0 199 L77 164 L110 256 L0 256Z')
  silhouette('#101821', 'M0 0 Q94 74 22 256 L0 256Z')
  silhouette('#8d979e', 'M0 19 Q76 98 11 241 L0 250Z')
  silhouette('#e7ebef44', 'M0 133 L128 42 L128 63 L0 159Z')
  const silver = new T.CanvasTexture(reflection)
  silver.colorSpace = T.SRGBColorSpace
  const mirror = mesh('BowMirrors', mergeGeometries(mirrors), new T.MeshBasicMaterial({ map: silver }))
  // One light map for the spill from the recessed displays. No extra scene lights.
  const shell = mergeGeometries(hardware)
  // Fine paint grain. Fixed seed so reversing a shot cannot change the surface.
  const grain = document.createElement('canvas')
  grain.width = grain.height = 512
  const brush = grain.getContext('2d'),
    pixels = brush.createImageData(512, 512)
  let seed = 31
  for (let k = 0; k < pixels.data.length; k += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    const l = 211 + (seed >>> 27)
    pixels.data.set([l, l, l, 255], k)
  }
  brush.putImageData(pixels, 0, 0)
  brush.strokeStyle = '#ffffff49'
  for (let i = 0; i < 150; i++) {
    const x = (i * 107) % 512,
      y = (i * i * 73) % 512
    brush.beginPath()
    brush.moveTo(x, y)
    brush.lineTo(x + 3 + (i % 9), y - 3)
    brush.stroke()
  }
  const grit = new T.CanvasTexture(grain)
  grit.wrapS = grit.wrapT = T.RepeatWrapping
  grit.repeat.set(3, 3)
  const { position, uv: surface } = shell.attributes
  for (let i = 0; i < position.count; i++) surface.setXY(i, position.getX(i) / 900 + 0.5, 0.5 + position.getY(i) / 900)
  const glow = document.createElement('canvas')
  glow.width = glow.height = 256
  const pool = glow.getContext('2d')
  for (const [x, y] of [
    [0, 42],
    [-183, 24],
    [183, 24],
    [0, -178],
  ]) {
    const u = 128 + (x * 256) / 900,
      v = 128 - (y * 256) / 900
    const g = pool.createRadialGradient(u, v, 8, u, v, 44)
    g.addColorStop(0, '#c1ffc3')
    g.addColorStop(1, '#05271700')
    pool.fillStyle = g
    pool.fillRect(u - 44, v - 44, 88, 88)
  }
  const m = new T.MeshStandardMaterial({
    vertexColors: true,
    map: grit,
    metalness: 0.24,
    roughness: 0.6,
    emissiveMap: new T.CanvasTexture(glow),
  })
  mesh('Fascia', shell, m)
  const atlas = mesh(
    'Avionics',
    mergeGeometries(panes),
    new T.MeshBasicMaterial({ map: displays.map, toneMapped: false }),
  )
  const map = new T.CanvasTexture(sheet)
  map.colorSpace = T.SRGBColorSpace
  const stencils = mesh(
    'Stencils',
    mergeGeometries(marks),
    new T.MeshBasicMaterial({ map, transparent: true, depthWrite: false, toneMapped: false }),
  )
  function update(flight, sky) {
    const lens = flight.indexer()
    cue.visible = !!lens
    if (lens) {
      const step = { slow: 1, onspeed: 0, fast: -1 }[lens]
      cue.position.y = 236 + 23 * step
      cue.material.color.setHex([0xff5945, 0xffcd52, 0x68ff86][step + 1])
    }
    const dim = 0.63 * sky.night + 0.37 * sky.dusk
    mirror.material.color.setScalar(0.72 - 0.69 * dim)
    m.emissive.setRGB(0.009, 0.052, 0.032).multiplyScalar(dim)
    atlas.material.color.setScalar(1 - 0.46 * dim)
    stencils.material.color.setRGB(0.9 - 0.57 * dim, 0.9 - 0.32 * dim, 0.9 - 0.53 * dim)
    hud.material.opacity = 1 - 0.23 * dim
    displays.update(root, flight, frontEye[0])
  }
  return { station, update }
}

// Keep the exterior model and every parked instance untouched. Construct
// the detailed station only for the first close shot of the front seat.
export function cockpit(root) {
  const stock = ['Cockpit', 'CanopyMirrors', 'HUD'].map((name) => root.getObjectByName('F18F_' + name))

  let detail, restore
  return (inside, flight, sky) => {
    if (inside) {
      detail ??= panel(root)
      if (!restore) {
        restore = stock.map((o) => o.visible)
        for (const part of stock) part.visible = false
        detail.station.visible = true
      }
      detail.update(flight, sky())
    } else if (restore) {
      stock.forEach((part, i) => (part.visible = restore[i]))
      detail.station.visible = false
      restore = null
    }
  }
}
