// A shot: where the camera stands, what it looks at, lens and focus, for any second of the flight.
// The viewer (panels/film.js) and the renderer (offline.js) both read all shot lists through this file.
import * as T from 'three'
import film from './Shots.json'
import angles from './Angles.json'
import light from './FirstLight.json'
import home from './Recovery.json'
import traffic from './Traffic.json'
import reference from './Reference.json'

export const ASPECT = 2.39
// Vertical angle of a lens in degrees. Millimetres are for a 36 mm wide picture.
export const angle = (mm, aspect = ASPECT) => (Math.atan(18 / mm / aspect) * 360) / Math.PI

// Light, haze and lens of every shot that sets nothing else. "Same as the film" on a free camera uses it too.
export const standard = { iris: 0.04, fill: 0.35, sun: 1.6, shake: 0.4, haze: [0.0006, 0.009, 3.5, 160], glow: [1.5, 0.82, 0.36], grade: {} }
export function sequence(film) {
  let at = 0
  const shots = film.shots.map((s) => {
    const row = { iris: 0.04, fill: 0.35, sun: 1.6, shake: 0.4, haze: [0.0006, 0.009, 3.5, 160], glow: [1.5, 0.82, 0.36], grade: {}, ...s, from: at, end: s.start + s.frames * (s.rate ?? 1) / film.fps }
    at += row.frames
    return row
  })
  return { shots, fps: film.fps, length: at, title: film.title }
}
export const original = sequence(film), cameras = sequence(angles), firstLight = sequence(light)
// The long edit keeps mechanical buzz but removes the handheld motion.
export const recovery = sequence(home)
export const referenceCut = sequence(reference)
export const deckTraffic = sequence({
  title: 'Deck Cycle • Traffic', fps: reference.fps,
  shots: [...reference.shots.slice(0, 29), ...traffic.shots, ...reference.shots.slice(29)],
})
export const wireStudy = sequence({
  title: 'Wire close-ups', fps: home.fps,
  shots: home.shots.filter(s => s.id.startsWith('wire_')),
})
export const fullFilm = sequence({
  title: 'First Light • Full film', fps: light.fps,
  shots: [...light.shots.map(s => ({ ...s, id: 'full_' + s.id, shake: 0 })), ...home.shots],
})
export const { shots, fps, length, title } = original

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
    // Follow the rigged shoe after strut compression. The rail translates
    // with it but stays at the resting pendant height in ship coordinates.
    if (space === 'shoe' || space === 'rail') {
      const jet = root(), hook = jet.getObjectByName('F18F_Hook')
      const p = hook ? hook.localToWorld(new T.Vector3(-1.837, .293, 0))
        : jet.localToWorld(new T.Vector3(-6.1, .12, 0))
      model.worldToLocal(p)
      if (space === 'rail') p.y = 20.13
      return model.localToWorld(p.set(p.x + a[0], p.y + a[1], p.z + a[2]))
    }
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
