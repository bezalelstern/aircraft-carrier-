// A shot: where the camera stands, what it looks at, lens and focus, for any second of the flight.
// The viewer (panels/film.js) and the renderer (offline.js) both read Shots.json through this file.
import * as T from 'three'
import film from './Shots.json'

export const ASPECT = 2.39
// Vertical angle of a lens in degrees. Millimetres are for a 36 mm wide picture.
export const angle = (mm, aspect = ASPECT) => (Math.atan(18 / mm / aspect) * 360) / Math.PI

// Light, haze and lens of every shot that sets nothing else. "Same as the film" on a free camera uses it too.
export const standard = { iris: 0.04, fill: 0.35, sun: 1.6, shake: 0.4, haze: [0.0006, 0.009, 3.5, 160], glow: [1.5, 0.82, 0.36], grade: {} }
// What "Same as the film" changes for each sunset of the menu. The full gold of the film would make
// them all the same brown, so each keeps a share of its own color. The original is the film's own.
// glow: color of the haze. gold and keep: see glsl.js.
export const evenings = {
  original: {},
  natural: { fill: 0.42, glow: [1.4, 0.95, 0.56], grade: { gold: 0.42, keep: 0.55, contrast: 1.38 } },
  haze: { fill: 0.4, glow: [1.5, 0.94, 0.4], grade: { gold: 0.72, keep: 0.5, exposure: 0.88 } },
  after: { fill: 0.5, glow: [0.95, 0.84, 0.72], grade: { gold: 0.18, keep: 0.6, contrast: 1.36, exposure: 1.08 } },
}
let at = 0
export const shots = film.shots.map((s) => {
  const row = { ...standard, ...s, from: at, end: s.start + s.frames / film.fps }
  at += row.frames
  return row
})
export const fps = film.fps, length = at, title = film.title

const lerp = (a, b, k) => a + (b - a) * k, ease = (k) => k * k * (3 - 2 * k)
// A value of a shot: a number or list, or keys [[second, value], …]
export function key(row, t) {
  if (!Array.isArray(row) || !Array.isArray(row[0])) return row
  if (t <= row[0][0]) return row[0][1]
  for (let i = 1; i < row.length; i++)
    if (t <= row[i][0]) {
      const [a, p] = row[i - 1], [b, q] = row[i], k = ease((t - a) / (b - a))
      return Array.isArray(p) ? p.map((x, j) => lerp(x, q[j], k)) : lerp(p, q, k)
    }
  return row.at(-1)[1]
}

// "jet": metres from the flying aircraft (ahead, up, starboard). "deck": from the ship's origin (X forward,
// Y up, Z starboard). "crew:<key>": from a person's feet, along the ship's axes.
export function places({ model, root, people }) {
  return (space, a) => {
    if (space === 'jet') { const r = root(); r.updateWorldMatrix(true, false); return r.localToWorld(new T.Vector3(...a)) }
    if (space?.startsWith('crew:')) {
      const p = people().find((q) => q.key === space.slice(5))
      if (p) return model.localToWorld(new T.Vector3(p.x + a[0], 20.02 + a[1], p.z + a[2]))
      space = 'jet'
    }
    return model.localToWorld(new T.Vector3(...a))
  }
}

const hand = (t) => [Math.sin(t * 5.1) * 0.5 + Math.sin(t * 11.7 + 1) * 0.3 + Math.sin(t * 23.3) * 0.16, Math.sin(t * 6.3 + 2) * 0.5 + Math.sin(t * 13.1) * 0.3 + Math.sin(t * 27.9 + 4) * 0.16]
const buzz = (t) => [Math.sin(t * 171) * 0.6 + Math.sin(t * 263 + 1) * 0.4, Math.sin(t * 197 + 2) * 0.6 + Math.sin(t * 241) * 0.4]
const X = new T.Vector3(), O = new T.Vector3()

// Set the camera for second t of the flight. Returns the distance in focus. Depends on t only.
export function aim(cam, s, t, place) {
  const from = place(s.space, key(s.eye, t)), to = place(s.look ?? s.space, key(s.to, t))
  cam.fov = angle(key(s.mm, t)); cam.position.copy(from); cam.up.set(0, 1, 0)
  // A camera fixed to the aircraft turns with it
  if (s.mount) cam.up.copy(place('jet', [0, 1, 0])).sub(O.copy(place('jet', [0, 0, 0]))).normalize()
  cam.lookAt(to)
  const [a, b] = hand(t), [d, e] = buzz(t), k = (s.shake * cam.fov) / 900, m = (key(s.buzz ?? 0, t) * cam.fov) / 9000
  cam.rotateY(a * k + d * m); cam.rotateX(b * k + e * m); cam.rotateZ(a * k * 0.6)
  if (!s.focus) return from.distanceTo(to)
  const [space, spot] = s.focus
  // Along the view axis, as a lens focuses on a plane
  return Math.max(0.1, X.copy(place(space, key(spot, t))).sub(from).dot(cam.getWorldDirection(O)))
}
