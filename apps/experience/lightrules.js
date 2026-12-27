// When the lamps of an aircraft and of the landing area burn. Only the rules, without a
// scene, so that the free flight, the deck story and the living deck share them.
// Sources: "When they burn" in LIGHTS.md.

import { SALUTE } from './approval.js'

export { SALUTE } // the pilot turns the lights on as he salutes
export const RELAX = 1, // seconds from the stop in the wire to lights out. Estimate
  LEAD = 120, // seconds before an approach begins at which the landing area lights up. Estimate
  LINGER = 6 // seconds they burn on after the last aircraft has stopped. Estimate

// Exterior lights of the aircraft that flies. mode: as in flight.js. S: its times.
export function shows(mode, S, t) {
  if (mode === 'launch' || mode === 'hawk') return t >= S.t0 - SALUTE
  if (mode === 'landing' || mode === 'trap') return S.stop == null || t < S.stop + RELAX
  return !!mode
}
// Is a landing in the wires on? Then the landing area and the landing aid may burn.
export function recovers(mode, S, t) {
  if (mode === 'circuit') return true
  return (mode === 'landing' || mode === 'trap') && (S.stop == null || t < S.stop + LINGER)
}
// The approach light shows the angle of attack to the landing officer, best: the angle on
// speed, both in degrees. It flashes while the hook is not down. The flash rate is an estimate.
export function approach(angle, best, hook, t) {
  if (hook < 0.8 && Math.floor(t / 0.45) % 2) return null
  return angle > best + 0.7 ? 'slow' : angle < best - 0.7 ? 'fast' : 'onspeed'
}
// The white identification strobe of the F/A-18F: one short flash a second, in the air with the
// gear down, and only while the exterior lights are off. So it belongs to the day.
export const identifies = (airborne, gear, lights, t) => airborne && gear < 0.02 && !lights && t % 1 < 0.12
