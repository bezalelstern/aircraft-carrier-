// The tractor of the hangar: low, white and without a tow bar. It holds the nose wheels
// between two arms, so it fits below the nose of the aircraft. Shape after the DVIDS photos
// 7780912 and 8660354 (Docs/Hangar-References.md), by eye. It is the A/S32A-32, the spotting
// dolly, 0.76 m high. +X is the front, the nose axle
// lies HOLD behind the middle.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { driver } from '../../Ocean/seated.js'

const HOLD = 2.2 // HOOK in ../deck/hangar.js
// Worn paint. Every side of a box shows the whole picture, so chips and rust sit at its edges.
function worn() {
  const N = 512,
    c = document.createElement('canvas')
  c.width = c.height = N
  const x = c.getContext('2d')
  let seed = 32
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  const spot = (u, v, a, b, color, turn = 0) => {
    x.fillStyle = color
    x.beginPath()
    x.ellipse(u, v, a, b, turn, 0, 7)
    x.fill()
  }
  x.fillStyle = '#d3d0c4'
  x.fillRect(0, 0, N, N)
  // Uneven tone, then dirt from below.
  for (let i = 0; i < 90; i++) spot(r() * N, r() * N, 20 + r() * 80, 15 + r() * 50, `rgba(${r() < 0.5 ? '96,84,64' : '235,233,224'},${0.03 + r() * 0.05})`, r() * 3)
  const g = x.createLinearGradient(0, N * 0.35, 0, N)
  g.addColorStop(0, 'rgba(58,48,36,0)')
  g.addColorStop(1, 'rgba(58,48,36,.62)')
  x.fillStyle = g
  x.fillRect(0, 0, N, N)
  // Rust runs down from the top edge.
  for (let i = 0; i < 15; i++) {
    const u = r() * N,
      l = 40 + r() * 230,
      f = x.createLinearGradient(0, 0, 0, l)
    f.addColorStop(0, `rgba(112,52,20,${0.3 + r() * 0.35})`)
    f.addColorStop(1, 'rgba(112,52,20,0)')
    x.fillStyle = f
    x.fillRect(u, 0, 2 + r() * 9, l)
  }
  // Oily hands and boots, scratches, chips at the edges: primer round bare metal.
  for (let i = 0; i < 16; i++) spot(r() * N, r() * N, 6 + r() * 26, 5 + r() * 16, `rgba(30,27,24,${0.12 + r() * 0.25})`, r() * 3)
  for (let i = 0; i < 70; i++) {
    const u = r() * N,
      v = r() * N
    x.strokeStyle = r() < 0.6 ? `rgba(70,64,56,${0.25 + r() * 0.4})` : 'rgba(120,58,26,.5)'
    x.lineWidth = 0.7 + r() * 1.8
    x.beginPath()
    x.moveTo(u, v)
    x.lineTo(u + (r() - 0.5) * 130, v + (r() - 0.5) * 34)
    x.stroke()
  }
  for (let i = 0; i < 120; i++) {
    const t = r() * N,
      d = r() ** 3 * 22,
      [u, v] = [[t, d], [t, N - d], [d, t], [N - d, t]][i % 4],
      a = 1.5 + r() * 6,
      b = 2 + r() * 5
    spot(u, v, a + 2, b + 2, '#8a4b2c')
    spot(u, v, a, b, r() < 0.65 ? '#4b4d4c' : '#5c2f1b')
  }
  const map = new THREE.CanvasTexture(c)
  map.colorSpace = THREE.SRGBColorSpace
  map.anisotropy = 4
  return map
}
export function dolly() {
  const group = new THREE.Group(),
    paint = new THREE.MeshStandardMaterial({ map: worn(), roughness: 0.62, metalness: 0.05 }),
    dark = new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.8 }),
    parts = new Map([[paint, []], [dark, []]])
  const box = (m, x0, x1, y0, y1, z0, z1) => parts.get(m).push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
  const roll = (m, r, w, x, y, z, across = false) => {
    const g = new THREE.CylinderGeometry(r, r, w, 20)
    parts.get(m).push((across ? g.rotateX(Math.PI / 2) : g).translate(x, y, z))
  }
  // Engine and battery boxes behind, the low place of the driver in front.
  box(paint, -1.25, 0.55, 0.26, 0.72, -0.9, 0.9)
  box(paint, -1.2, 0.5, 0.72, 0.76, -0.86, -0.06)
  box(paint, 0.55, 1.95, 0.3, 0.46, -0.9, 0.58)
  box(paint, 1.78, 1.95, 0.46, 0.72, -0.86, 0.58)
  // The seat is at the side. The head of the driver would be in the nose of the aircraft otherwise.
  box(paint, 0.4, 1.95, 0.2, 0.3, 0.6, 1.22)
  box(paint, 0.6, 1.1, 0.3, 0.52, 0.68, 1.16)
  box(dark, 0.6, 1.12, 0.52, 0.58, 0.68, 1.16)
  box(dark, 0.5, 0.58, 0.55, 0.9, 0.68, 1.16)
  box(dark, -1.1, 0.3, 0.34, 0.64, 0.895, 0.912)
  box(dark, -1.1, 0.3, 0.34, 0.64, -0.912, -0.895)
  for (let i = 0; i < 6; i++) box(paint, -1.02 + i * 0.22, -0.98 + i * 0.22, 0.34, 0.64, -0.925, 0.925)
  box(dark, -0.9, 0.2, 0.72, 0.735, 0.12, 0.72)
  // Arms and cross pieces round the nose wheels.
  for (const s of [-1, 1]) box(paint, -HOLD - 0.42, -1.25, 0.12, 0.4, s * 0.62 - 0.09, s * 0.62 + 0.09)
  box(paint, -HOLD + 0.32, -HOLD + 0.44, 0.1, 0.3, -0.6, 0.6)
  box(paint, -HOLD - 0.42, -HOLD - 0.32, 0.08, 0.24, -0.6, 0.6)
  box(paint, -1.45, -1.2, 0.14, 0.7, -0.7, 0.7)
  for (const s of [-1, 1]) {
    roll(dark, 0.27, 0.22, -0.75, 0.27, s * 0.74, true)
    roll(dark, 0.2, 0.16, 1.45, 0.2, s * 0.72, true)
    roll(paint, 0.1, 0.24, -0.75, 0.27, s * 0.74, true)
  }
  // The control box with its stick (it has no steering wheel), and the rails.
  box(dark, 1.5, 1.64, 0.3, 0.8, 0.86, 0.98)
  box(dark, 1.46, 1.68, 0.8, 0.88, 0.72, 1.12)
  for (const z of [0.79, 1.05]) roll(dark, 0.02, 0.12, 1.53, 0.93, z)
  box(paint, 0.6, 1.8, 0.72, 0.76, -0.88, -0.84)
  box(paint, 1.76, 1.8, 0.46, 0.76, -0.88, -0.84)
  for (const [m, list] of parts) group.add(new THREE.Mesh(mergeGeometries(list), m))
  const man = driver()
  man.position.x += 1.2
  man.position.z += 1.4
  group.add(man)
  group.updateMatrixWorld(true)
  return group
}
