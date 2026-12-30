// Distance turned by a tire, in metres at its tread. A diminishing slip ratio
// exp(-distance / scale) lets a stationary wheel spin up after its own contact.
// This visual approximation never applies a second braking force to the solver.
export function spin(distance, scale) {
  return distance > 0 ? distance + scale * Math.expm1(-distance / scale) : 0
}

// Find the first loaded nose sample once per flight, then interpolate its time.
// Keep an airborne wheel still, including a wave-off or missing touchdown.
const noseTimes = new WeakMap()
export function noseTime(run) {
  if (noseTimes.has(run)) return noseTimes.get(run)
  const td = run.sum.td
  if (td == null) return Infinity
  const nc = run.nc
  let i = Math.ceil(td * 60)
  while (i < nc.length && !(nc[i] > .02)) i++
  const a = nc[i-1] || 0
  const at = i >= nc.length ? Infinity :
    Math.max(td, (i - 1 + (a >= .02 ? 0 : (.02-a)/(nc[i]-a))) / 60)
  noseTimes.set(run, at)
  return at
}

export function landingRoll(run, time, x, sample) {
  const td = run.sum.td
  if (td == null || time <= td) return { roll_m: 0, roll_nose: 0 }
  const nose = noseTime(run)
  return {
    roll_m: spin(x - sample('x', td), 2.8),
    roll_nose: time > nose ? spin(x - sample('x', nose), 1.45) : 0,
  }
}

// A released pendant falls to the non-skid, loses most of its speed on the
// first strike, then settles. Absolute seconds keep scrubbing deterministic.
export function dropHeight(start, seconds) {
  const floor = .05, g = 9.81
  const hit = Math.sqrt(2*Math.max(0,start-floor)/g)
  if (seconds < hit) return start - .5*g*seconds*seconds
  const bounce = seconds-hit
  return floor + Math.max(0, g*bounce*(.17*hit-.5*bounce))
}

// Tip of the F18F_Hook shoe in its own mesh coordinates (metres). Follow the
// posed mesh after tire and strut corrections, even on a moving ship. Use
// solver coordinates for other rigs and blend back to them after release.
export function seatWire(pose, w, hook, model, elapsed) {
  if (!hook || elapsed >= .14) return pose
  const p = w.mid.clone().set(-1.837, .293, 0)
  model.worldToLocal(hook.localToWorld(p)).sub(w.mid)
  const u = Math.max(0, elapsed/.14), weight = 1-u*u*(3-2*u)
  const contact = Math.max(.035, p.y+.13)
  const height = elapsed > 0 ? dropHeight(contact, elapsed) : contact
  pose.run += (Math.max(0,p.dot(w.U))-pose.run)*weight
  pose.side += (p.dot(w.port)-pose.side)*weight
  pose.up += (height-pose.up)*weight
  return pose
}
