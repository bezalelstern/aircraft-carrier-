// The tractor of the hangar: low, white and without a tow bar. It holds the nose wheels
// between two arms, so it fits below the nose of the aircraft. Shape after the DVIDS photos
// 7780912 and 8660354 (Docs/Hangar-References.md), by eye. +X is the front, the nose axle
// lies HOLD behind the middle.
import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { driver } from '../../Ocean/seated.js'

const HOLD = 2.2 // HOOK in ../deck/hangar.js
export function dolly() {
  const group = new THREE.Group(),
    paint = new THREE.MeshStandardMaterial({ color: '#d6d5cb', roughness: 0.5, metalness: 0.05 }),
    dark = new THREE.MeshStandardMaterial({ color: '#1b1c1e', roughness: 0.8 }),
    parts = new Map([[paint, []], [dark, []]])
  const box = (m, x0, x1, y0, y1, z0, z1) => parts.get(m).push(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0).translate((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2))
  const roll = (m, r, w, x, y, z, across = false) => {
    const g = new THREE.CylinderGeometry(r, r, w, 20)
    parts.get(m).push((across ? g.rotateX(Math.PI / 2) : g).translate(x, y, z))
  }
  // Engine and battery boxes behind, the low place of the driver in front.
  box(paint, -1.25, 0.55, 0.3, 0.86, -0.9, 0.9)
  box(paint, -1.2, 0.5, 0.86, 0.92, -0.86, -0.06)
  box(paint, 0.55, 1.95, 0.3, 0.46, -0.9, 0.58)
  box(paint, 1.78, 1.95, 0.46, 0.72, -0.86, 0.58)
  // The seat is at the side. The head of the driver would be in the nose of the aircraft otherwise.
  box(paint, 0.4, 1.95, 0.2, 0.3, 0.6, 1.22)
  box(paint, 0.6, 1.1, 0.3, 0.52, 0.68, 1.16)
  box(dark, 0.6, 1.12, 0.52, 0.58, 0.68, 1.16)
  box(dark, 0.5, 0.58, 0.55, 0.9, 0.68, 1.16)
  box(dark, -1.1, 0.3, 0.42, 0.74, 0.895, 0.912)
  box(dark, -1.1, 0.3, 0.42, 0.74, -0.912, -0.895)
  for (let i = 0; i < 6; i++) box(paint, -1.02 + i * 0.22, -0.98 + i * 0.22, 0.42, 0.74, -0.925, 0.925)
  box(dark, -0.9, 0.2, 0.92, 0.935, 0.12, 0.72)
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
  // Steering post and rails.
  box(dark, 1.56, 1.61, 0.3, 0.92, 0.895, 0.945)
  roll(dark, 0.17, 0.03, 1.56, 0.93, 0.92)
  box(paint, 0.6, 1.8, 0.8, 0.84, -0.88, -0.84)
  box(paint, 1.76, 1.8, 0.46, 0.84, -0.88, -0.84)
  for (const [m, list] of parts) group.add(new THREE.Mesh(mergeGeometries(list), m))
  const man = driver()
  man.position.x += 1.2
  man.position.z += 1.4
  group.add(man)
  group.updateMatrixWorld(true)
  return group
}
