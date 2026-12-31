import { SALUTE } from './approval.js'
import { frontEye } from './cockpit.js'
import * as T from 'three'
const V = (...a) => new T.Vector3(...a),
  { clamp, lerp } = T.MathUtils
// All offsets are in model space. Convert once, after both the carrier and the aircraft update.
export const lenses = {
  follow: 'Chase',
  tight: 'Close chase',
  side: 'Formation',
  pilot: 'Cockpit',
  left: 'Left wing',
  right: 'Right wing',
  tail: 'Tail',
  nose: 'Nose',
  gear: 'Landing gear',
  belly: 'Underside',
  hook: 'Tail hook',
  prop: 'Propeller or rotor',
  pass: 'Fly-by',
  orbit: 'Free orbit',
  deck: 'Deck observer',
  tower: 'Tower',
  bow: 'Bow',
  stern: 'Stern',
  edge: 'Deck edge',
  water: 'Waterline',
  drone: 'Drone',
  heli: 'Helicopter',
  long: 'Long lens',
  lift: 'Elevator',
  signal: 'Behind the yellow shirt',
  marshal: 'Yellow shirt',
  officer: 'Launch officer',
}
// Shots that only the deck story uses.
export const shots = {
  quarter: 'Front quarter',
  bow3: 'High front',
  high: 'Deck crane',
  bar: 'Nose gear',
  tug: 'Tractor',
  ship: 'Ship behind',
  bay: 'Hangar opening',
  hangar: 'Hangar',
}
export function cameras({ cam, c, model, subject, pad, canvas, tug, person, bay }) {
  const up = V(0, 1, 0),
    look = { yaw: 0, pitch: 0 },
    pan = { x: 0, y: 0 }
  let active = '',
    pointer = null,
    variant = 0
  // subject() is the aircraft that flies. Other types than the F/A-18F bring their own
  // places for the cameras on board and a factor for the distance.
  const J = (...xyz) => subject().root.localToWorld(V(...xyz)),
    M = (...xyz) => model.localToWorld(V(...xyz))
  function reset() {
    look.yaw = look.pitch = 0
    pointer = null
  }
  canvas.addEventListener('pointerdown', (e) => {
    if (active !== 'pilot') return
    pointer = e.pointerId
    canvas.setPointerCapture(pointer)
    pan.x = e.clientX
    pan.y = e.clientY
  })
  canvas.addEventListener('pointermove', (e) => {
    if (pointer !== e.pointerId) return
    look.yaw = clamp(look.yaw + (e.clientX - pan.x) * 0.005, -2.45, 2.45)
    look.pitch = clamp(look.pitch + (e.clientY - pan.y) * 0.005, -0.85, 0.65)
    pan.x = e.clientX
    pan.y = e.clientY
  })
  for (const k of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(k, () => (pointer = null))
  canvas.addEventListener('dblclick', reset)
  function aim(key, t, mode, S, quality) {
    if (key === 'orbit') {
      active = key
      return
    }
    const L = mode === 'launch' || mode === 'hawk',
      own = subject().spec?.sight,
      helo = mode === 'helo' || mode === 'touch',
      focus = J(0, own?.look ?? 1.9, 0),
      portrait = clamp((1.3 - cam.aspect) / 0.85, 0, 1)
    const selected = key === 'director' ? ({ helo: editHelo, touch: editTouch, hawk: editHawk, trap: editTrap }[mode] || edit)(t, L, S, variant, portrait) : key
    if (active !== selected) reset()
    active = selected
    const back = (1 + 0.48 * portrait) * (own?.chase ?? 1)
    let eye,
      target = focus,
      fov = 39,
      attached = false
    const rig = (xyz, point, lens) => {
      eye = J(...xyz)
      target = J(...point)
      fov = lens
      attached = true
    }
    const fixed = (xyz, min = 7, max = 46) => {
      eye = M(...xyz)
      fov = clamp(1450 / eye.distanceTo(focus), min, max)
    }
    // A place beside the deck spot of the MH-60: metres ahead, to port, and height.
    const spot = (u, v, h) => {
      const { p, a } = pad()
      return [p.x + Math.cos(a) * u - Math.sin(a) * v, h, p.z - Math.sin(a) * u - Math.cos(a) * v]
    }
    switch (selected) {
      case 'pilot': {
        const reduced =
          matchMedia('(prefers-reduced-motion: reduce)').matches ||
          quality === 'mobile'
        const tremor = reduced
          ? 0
          : 0.003 * Math.sin(37 * t) +
            0.025 * Math.exp(-Math.abs(t - (L ? S.t0 : S.td ?? -99)) * 6)
        // Glance up and left to keep the raised glove in frame. Ease back to the
        // instruments before the catapult fires, even on a backward seek.
        const cue = L && !own ? t - S.t0 + SALUTE : -10
        const glance = reduced ? 0 : 1 - T.MathUtils.smoothstep(Math.abs(cue - 0.25), 0.56, 1.64)
        const a = look.yaw - 0.26 * glance,
          b = look.pitch - (own ? 0.063 : 0.161 - 0.34 * glance) + tremor,
          [px, py, pz] = own?.pilot || frontEye
        eye = J(px, py, pz)
        target = J(px + Math.cos(a) * Math.cos(b), py + Math.sin(b), pz + Math.sin(a) * Math.cos(b))
        attached = true
        fov = 68
        break
      }
      case 'left':
      case 'right': {
        const s = selected === 'left' ? -1 : 1
        own ? rig([own.wing[0], own.wing[1], s * own.wing[2]], [2.5, own.look, 0], 68) : rig([-2.7, 3.1, s * 7.3], [1.7, 1.8, 0], 68)
        break
      }
      case 'nose':
        rig(own?.nose || [8.9, 1.95, 0], [38, 0.3, 0], 67)
        break
      case 'gear':
        own ? rig(own.gear, own.gearAt, 68) : rig([3.5, 0.83, 0.85], [6.9, 0.32, -0.24], 68)
        break
      case 'tail':
        rig(own?.tail || [-7.8, 5.7, 1.15], [5, 1.8, 0], 63)
        break
      case 'belly':
        rig(own?.belly || [-3, 0.72, 1.12], [7, 0.4, -0.25], 65)
        break
      case 'hook':
        own?.hook ? rig(own.hook, [-5.6, 0.75, 0], 52) : rig([-9.4, 1.0, 3.6], [-4.4, 0.6, 0], 52)
        break
      case 'prop':
        own ? rig(own.prop, own.propAt, 58) : rig([-2.7, 3.1, -7.3], [1.7, 1.8, 0], 68)
        break
      case 'tight':
        eye = J(-17 * back, 5, -7 * back)
        fov = 48
        break
      case 'side':
        eye = J(7 * back, 10, -32 * back)
        break
      case 'pass':
        if (helo) fixed(spot(74, 46, 24), 4, 50)
        else fixed(L ? [316, 29, -26] : [37, 29, 22], 4, 50)
        break
      case 'deck':
        if (helo) fixed(spot(21, -15, 21.9))
        else fixed(L ? [269, 21.9, -20] : [102, 21.9, 12])
        break
      case 'tower':
        fixed([85, 44, 14], 3, 42)
        break
      case 'bow':
        fixed([328, 23, 4])
        break
      case 'stern':
        fixed([1, 24, -10])
        break
      case 'edge':
        fixed([154, 24, -43])
        break
      case 'lift':
        fixed([112, 22, 36])
        break
      case 'water':
        eye = M(245, 9, 94)
        target = M(185, 17, 0)
        fov = 41
        break
      case 'heli':
        eye = M(172 + Math.sin(t * 0.095) * 205, 96, 221 * Math.cos(t * 0.095))
        target = M(163, 12, 0)
        fov = 45
        break
      case 'drone':
        eye = M(295 - 6 * t, 154, -118)
        target = M(184, 12, 0)
        fov = 52
        break
      case 'quarter':
        eye = J(19 * back, 5.2, -13 * back)
        fov = 46
        break
      case 'bow3':
        eye = J(24 * back, 9, 15 * back)
        fov = 44
        break
      case 'bar':
        eye = J(15 * back, 2.6, -8.5 * back)
        target = J(8.5, 1, 0)
        fov = 42
        break
      case 'high':
        eye = M(172, 47, 26)
        fov = clamp(2100 / eye.distanceTo(focus), 24, 52)
        break
      case 'ship': {
        // The jet in front, the ship behind it, wherever the circuit is.
        const away = focus.clone().sub(M(170, 25, 0)).setY(0).normalize()
        eye = focus
          .clone()
          .addScaledVector(away, 29 * back)
          .add(V(-away.z * 7, 4.5, away.x * 7))
        fov = 40
        break
      }
      case 'tug': {
        // Beside the tractor, with the aircraft that it serves behind it.
        const p = tug(),
          q = (u, y, v) => M(p.x + Math.cos(p.heading) * u - Math.sin(p.heading) * v, 20 + y, p.z - Math.sin(p.heading) * u - Math.cos(p.heading) * v)
        eye = q(9 * back, 5.5, 8 * back)
        target = q(-1, 0.8, 0)
        fov = 50
        break
      }
      case 'signal':
      case 'marshal':
      case 'officer': {
        // People of the launch crew. Off to the far side of the jet where nobody is on deck.
        const p = person(selected === 'officer' ? 'officer' : 'director')
        if (!p) {
          eye = J(19 * back, 5.2, -13 * back)
          break
        }
        const at = (ahead, left, h) => {
            const s = Math.sin(p.heading),
              k = Math.cos(p.heading)
            return M(p.at.x + s * ahead + k * left, p.at.y + h, p.at.z + k * ahead - s * left)
          },
          near = 1 + 0.35 * portrait
        if (selected === 'signal') {
          eye = at(-3.9 * near, 1.5 * p.side, 2.15)
          target = J(6, 1.9, 0).lerp(at(0, 0, 1.3), 0.35)
          fov = 46
        } else if (selected === 'marshal') {
          eye = at(4.6 * near, -1.5 * p.side, 1.65)
          target = at(0, 0, 1.28)
          fov = 40
        } else {
          eye = at(-3.3 * near, -3.4 * p.side * near, 1.35)
          target = at(3.2, 0.7 * p.side, 1.0)
          fov = 50
        }
        break
      }
      // An aircraft below the flight deck: from over the water, or from the far side of the hangar.
      case 'bay':
      case 'hangar': {
        const { u, side } = bay() || { u: 180, side: 1 }
        if (selected === 'bay') {
          eye = M(u + 13, 17.5, side * 62)
          target = M(u, 13, side * 20)
          fov = 38
        } else {
          eye = M(u - 1.5, 14.6, side * -13)
          target = M(u, 11.4, side * 16)
          fov = 66
        }
        break
      }
      case 'long':
        fixed([398, 49, 121], 2, 14)
        break
      default:
        eye = J(-30 * back, 8, L ? 11 : helo ? 9 : 4)
        target = J(2, 3.1, 0)
    }
    if (selected === 'water') eye.y = Math.max(eye.y, 8)
    cam.position.copy(eye)
    c.target.copy(target)
    cam.up.copy(
      attached
        ? J(0, 1, 0)
            .sub(J(0, 0, 0))
            .normalize()
        : up,
    )
    cam.fov = clamp(fov * (1 + portrait * (attached ? 0.31 : 0.64)), 2, 98)
    // Preserve the center of the visible area when the dock is open.
    const dock = document.getElementById('ops')
    if (dock.hidden || document.querySelector('nav').hidden || document.body.classList.contains('benching')) {
      cam.clearViewOffset()
    } else {
      const rect = dock.getBoundingClientRect(),
        portraitDock = rect.width > innerWidth * 0.85
      cam.setViewOffset(
        innerWidth,
        innerHeight,
        portraitDock ? 0 : Math.min(innerWidth * 0.22, rect.width / 2),
        portraitDock ? Math.min(innerHeight * 0.235, rect.height / 2) : 0,
        innerWidth,
        innerHeight,
      )
    }
    cam.lookAt(target)
    cam.updateProjectionMatrix()
    cam.updateMatrixWorld()
  }
  return {
    aim,
    reset,
    get active() {
      return active
    },
    alternate() {
      variant = 1 - variant
    },
    release() {
      cam.clearViewOffset()
      cam.up.copy(up)
      active = ''
      reset()
    },
  }
}

// Use the recorded event times so cuts hold when paused, slowed or scrubbed.
// The pilot is on screen for the salute, the officer for his answer and the touch of the deck.
// The portrait edit favors longitudinal shots over broadside frames.
function edit(t, launch, s, take, portrait) {
  if (!launch && s.bolter && t >= s.td - 2.2)
    return t < s.td + 1 ? 'follow' : t < s.td + 4 ? 'side' : 'tail'
  if (!launch && s.wave != null && t >= s.wave)
    return t < s.wave + 1.8 ? 'follow' : t < s.wave + 6 ? 'pass' : t < s.wave + 10 ? 'side' : 'tail'
  // A pass without a touchdown keeps the cuts of a normal one until it breaks off.
  const down = s.due,
    hit = s.hit ?? Infinity,
    halt = s.stop ?? Infinity
  const shots = launch
    ? [
        [-99, take ? 'marshal' : 'signal'],
        [-2.6, take ? 'signal' : 'marshal'],
        [s.t0 * 0.45, take ? 'right' : 'left'],
        [s.t0 - SALUTE - 1.6, 'pilot'],
        [s.t0 - SALUTE + 1, 'officer'],
        [s.t0 - 0.12, portrait > 0.5 ? 'follow' : 'side'],
        [s.rel - 0.14, 'pass'],
        [s.off + 1.6, 'tight'],
        [s.off + 4.2, take ? 'tail' : 'right'],
        [s.off + 7, 'follow'],
        [s.off + 10, 'side'],
      ]
    : [
        [0, take ? 'drone' : 'follow'],
        [down * 0.23, take ? 'left' : 'right'],
        [down * 0.42, 'pilot'],
        [down - 4.6, 'tail'],
        [down - 2.2, 'follow'],
        [hit + 0.37, portrait > 0.5 ? 'tight' : 'tower'],
        [halt + 0.12, 'side'],
        [halt + 3.1, take ? 'tight' : 'left'],
        [halt + 6, take ? 'heli' : 'drone'],
        [halt + 9, 'water'],
      ]
  return shots.findLast(([start]) => t >= start)?.[1] || 'follow'
}
// The E-2D: propellers before the shot, the gear folding after it.
function editHawk(t, launch, s, take, portrait) {
  return [
    [-99, take ? 'marshal' : 'signal'],
    [-2.6, take ? 'signal' : 'marshal'],
    [s.t0 * 0.42, take ? 'quarter' : 'prop'],
    [s.t0 - SALUTE - 1.6, 'pilot'],
    [s.t0 - SALUTE + 1, 'officer'],
    [s.t0 - 0.12, portrait > 0.5 ? 'follow' : 'side'],
    [s.rel - 0.14, 'pass'],
    [s.off + 1.6, 'tight'],
    [s.off + 4.4, 'gear'],
    [s.off + 7.6, take ? 'tail' : 'prop'],
    [s.off + 11, 'follow'],
    [s.off + 16, 'quarter'],
    [s.off + 21, 'side'],
  ].findLast(([start]) => t >= start)[1]
}
function editHelo(t, launch, s, take, portrait) {
  return [
    [-99, 'deck'],
    [s.unfold + 6, take ? 'tail' : 'quarter'],
    [s.start - 0.8, 'prop'],
    [s.start + 6, take ? 'pilot' : 'deck'],
    [s.full - 1.5, 'pilot'],
    [-1.2, 'deck'],
    [s.hover - 0.5, portrait > 0.5 ? 'follow' : 'side'],
    [s.slide + 1.4, 'pass'],
    [s.go + 3, 'tight'],
    [s.go + 9, take ? 'left' : 'right'],
    [s.go + 15, 'follow'],
    [s.go + 22, 'side'],
  ].findLast(([start]) => t >= start)[1]
}
// The E-2D in the wires: hook and gear before the touchdown, the wings folding after it.
function editTrap(t, launch, s, take, portrait) {
  const hit = s.hit ?? Infinity,
    halt = s.stop ?? Infinity
  if ((s.bolter && t >= s.td - 2.2) || (s.wave != null && t >= s.wave)) return edit(t, launch, s, take, portrait)
  return [
    [0, take ? 'drone' : 'quarter'],
    [s.due * 0.2, take ? 'left' : 'prop'],
    [s.due * 0.36, 'pilot'],
    [s.due - 5.6, take ? 'tail' : 'belly'],
    [s.due - 3.4, 'follow'],
    [s.due - 0.9, portrait > 0.5 ? 'follow' : 'hook'],
    [hit + 1.0, portrait > 0.5 ? 'tight' : 'tower'],
    [halt + 0.12, 'side'],
    [halt + 3.4, 'tail'],
    [halt + 6, take ? 'bow3' : 'quarter'],
    [halt + 13, take ? 'heli' : 'drone'],
  ].findLast(([start]) => t >= start)[1]
}
function editTouch(t, launch, s, take, portrait) {
  return [
    [-99, take ? 'side' : 'follow'],
    [s.slow - 0.5, take ? 'tight' : 'quarter'],
    [s.slow + 6, 'pilot'],
    [s.slow + 13, 'pass'],
    [s.slow + 21, take ? 'tail' : 'follow'],
    [s.slide - 3, 'deck'],
    [s.slide + 5, take ? 'left' : 'prop'],
    [s.let - 1, portrait > 0.5 ? 'follow' : 'side'],
    [-3.2, 'belly'],
    [1.6, 'deck'],
    [s.cut + 4, 'prop'],
    [s.stopped - 5, 'quarter'],
    [s.fold + 7, take ? 'tail' : 'side'],
  ].findLast(([start]) => t >= start)[1]
}
