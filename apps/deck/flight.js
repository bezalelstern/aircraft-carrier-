// The flights of the deck story without a picture: the same tables as in the viewer
// (apps/experience/flightplan.js), read at the same times. It has the part of the
// interface of apps/experience/flight.js that a coordinator needs.
import { createPlans, sample, pulled } from '../experience/flightplan.js'

const DECK = 20.02,
  clamp = (x, a, b) => Math.min(b, Math.max(a, x))

// at: {x, y, z, heading, pitch, bank} of the aircraft that flies, written on apply().
export function createFlight({ map, machinery, at }) {
  const { catapults, recovery } = map,
    { settings, solve, spot, pattern } = createPlans({ catapults, recovery, gear: map.gear }),
    wires = ['wire_1', 'wire_2', 'wire_3'].map((id) => machinery.parts[id])
  let mode = null,
    run = null,
    t = 0,
    duration = 0,
    cat = 2,
    shown = null
  const track = () => (mode === 'launch' ? catapults[cat] : recovery),
    val = (k, s = t) => sample(run, k, s)
  // A table of the circuit, which has its own number of rows a second.
  const own = (k) => {
    const a = run[k],
      x = clamp(t * run.fps, 0, a.length - 1.001),
      i = Math.floor(x)
    return (1 - (x - i)) * a[i] + (x - i) * a[i + 1]
  }
  function apply() {
    if (mode === 'circuit') {
      Object.assign(at, { x: own('x'), y: DECK + own('y'), z: own('z'), heading: own('heading'), pitch: own('th'), bank: own('bank') })
      shown = { vair: own('vair'), z: own('y'), g: own('g'), th: own('th'), thr: own('thr'), ab: own('ab'), hook: own('hook'), gear: own('gear') }
      return
    }
    const { p, a } = track(),
      x = val('x'),
      y = val('y')
    Object.assign(at, {
      x: p.x + Math.cos(a) * x - Math.sin(a) * y,
      y: DECK + val('z'),
      z: p.z - Math.sin(a) * x - Math.cos(a) * y,
      heading: a + val('yaw'),
      pitch: val('th'),
      bank: mode === 'launch' ? 0 : -val('roll'),
    })
    if (mode === 'launch') {
      machinery.set('deflector_' + cat, 50 * val('jbd'))
      machinery.set('shuttle_' + cat, val('shut'))
    }
    wires.forEach((w, i) => (w.value = mode === 'landing' ? pulled(run, i, t, w.back) : 0))
  }
  return {
    settings,
    catapults,
    recovery,
    solve,
    spot,
    pattern,
    cue(key, other) {
      mode = key
      if (key === 'launch') cat = settings.catapult
      run = other ? { ...other, sum: {} } : solve(key)
      t = 0
      duration = other ? other.seconds : run.x.length / 60
      apply()
    },
    leave() {
      const v = {}
      if (mode !== 'circuit') for (const k of ['mc', 'nc', 'flaps', 'hook', 'fold', 'thr', 'th']) v[k] = val(k)
      mode = null
      return v
    },
    apply,
    seek(x) {
      t = clamp(x, 0, duration)
      apply()
    },
    advance(dt) {
      t = Math.min(duration, t + dt)
    },
    ended: () => t >= duration,
    mode: () => mode,
    time: () => t,
    duration: () => duration,
    shown: () => shown,
    heading: () => track().a,
    value: (k) => val(k),
    rolling: () => mode !== 'circuit' && Math.abs(val('vdeck')) > 0.3,
  }
}
