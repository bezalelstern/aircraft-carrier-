// Who works on the flight deck and where: the launch crew with its script, and the teams at
// the parked aircraft, the lifts, the island and behind the landing area. Plain data. crew.js
// draws it, apps/deck/people.js plans the ways of everybody on the living deck.

// ------------------------------------------------------------------ the launch crew
// u: metres ahead of the aircraft origin on the shuttle. v: metres to the side of the
// director. Nobody stands within 8.5 m of the track when the catapult fires: the wing
// tips pass at 6.8 m. Every row of a script: from this second of the launch, this motion.
// { loop } runs on the deck clock, { to } moves there first.
// On the living deck an aircraft waits on the catapult between its arrival and its launch.
// meet: what this role does when it arrives, in seconds from its stop, and where that ends.
// from: the first second of the script that is left for the launch, and where it begins.
export const AWAY = 8.8
export const LAUNCH = [
  // The yellow shirt: beckons the aircraft in, stops it, takes tension, steps clear.
  { id: 'director', jersey: 'yellow', label: '1', u: 17, v: 4.4, rest: 'arms', end: [15.5, 9.6], from: 0.4,
    meet: { before: 9, after: 5, end: [17, 4.4], rows: [[-99, 'come', { loop: 1 }], [-0.45, 'stop', { loop: 1 }], [2.6, 'arms', { loop: 1 }]] },
    script: (s) => [
    [-99, 'come', { loop: 1 }], [-0.45, 'stop', { loop: 1 }], [1, 'tension', { from: 0.75 }], [5.7, 'jog', { to: [15.5, 9.6] }], [8, 'brace', { loop: 1 }], [s.t0 + 1.8, 'wait', { loop: 1 }] ] },
  // Returns the salute, touches the deck and points down the track as the catapult fires.
  { id: 'officer', jersey: 'yellow', label: 'CATAPULT', u: 9.5, v: 10.4, face: 0, rest: 'wait', script: (s) => [
    [-99, 'wait', { loop: 1 }], [s.t0 - 3.35, 'launch'], [s.t0 + 4, 'wait', { loop: 1 }] ] },
  // Fits the holdback at the nose gear, then runs clear. In a single launch his glove reaches the
  // wheel (0.91 m). On the living deck he keeps 1.7 m, clear of the outline of the aircraft.
  { id: 'holdback', jersey: 'green', label: 'CATAPULT', u: 6.4, v: -4.9, rest: 'shift', end: [10.5, -9.8], from: 7, at: [10.5, -9.8],
    meet: { before: -1.5, after: 12, end: [10.5, -9.8], rows: [[-99, 'shift', { loop: 1 }], [2, 'jog', { to: [6.1, -1.7] }], [3.9, 'kneel', { from: 1.4, rate: 1.45 }], [5.9, 'jog', { to: [10.5, -9.8] }], [10, 'wait2', { loop: 1 }]] },
    script: (s) => [
    [-99, 'shift', { loop: 1 }], [0, 'jog', { to: [6.1, -.91] }], [1.9, 'kneel', { from: 1.4, rate: 1.45 }], [3.9, 'jog', { to: [10.5, -9.8] }], [7.2, 'brace', { loop: 1 }], [s.t0 + 2, 'wait2', { loop: 1 }] ] },
  { id: 'checker port', jersey: 'white', label: 'SAFETY', u: -3.5, v: 9.4, rest: 'hips', script: (s) => [[-99, 'wait2', { loop: 1 }], [5.4, 'thumb'], [s.t0 + 0.6, 'wait2', { loop: 1 }]] },
  { id: 'checker starboard', jersey: 'white', label: 'SAFETY', u: -3, v: -9.4, rest: 'wait2', script: (s) => [[-99, 'wait', { loop: 1 }], [5.8, 'thumb'], [s.t0 + 0.4, 'wait', { loop: 1 }]] },
  { id: 'observer', jersey: 'white', label: 'SAFETY', u: 21, v: -9.8, rest: 'arms', script: (s) => crouch(s, 'arms', 5.6) },
  { id: 'weapons 1', jersey: 'red', label: 'ORDNANCE', u: 3, v: -9.6, rest: 'talk', script: (s) => crouch(s, 'hips', 4.9) },
  { id: 'weapons 2', jersey: 'red', label: 'ORDNANCE', u: 0.8, v: -10.9, rest: 'wait', script: (s) => crouch(s, 'wait', 5.2) },
  { id: 'catapult 1', jersey: 'green', label: 'CATAPULT', u: 2.5, v: 11, rest: 'talk', script: (s) => crouch(s, 'shift', 5.0) },
  { id: 'catapult 2', jersey: 'green', label: 'GEAR', u: -13, v: 11.4, rest: 'wait', script: (s) => crouch(s, 'wait2', 4.6) },
  { id: 'chocks', jersey: 'blue', label: '3', u: 13.5, v: -11.2, rest: 'shift', script: (s) => crouch(s, 'wait', 5.3) },
  { id: 'captain', jersey: 'brown', label: 'LINE', u: 7.5, v: -11.8, rest: 'arms', script: (s) => crouch(s, 'arms', 5.5) },
]
const crouch = (s, calm, from) => [[-99, calm, { loop: 1 }], [from, 'brace', { loop: 1 }], [s.t0 + 1.9 + from * 0.1, calm, { loop: 1 }]]

// ------------------------------------------------------------------ everybody else
// Places around a parked F/A-18F: metres ahead of its origin and to its left.
export const AROUND = [
  [13.4, 0.7, 'wait'], [7.6, 2.5, 'kneel'], [4.3, 4.6, 'talk'], [7.4, -2.6, 'shift'], [0.6, 6.3, 'hips'], [-8.8, 1.4, 'arms'], [-1.2, -6.4, 'wait2'], [3.6, -5, 'kneel'],
]
export const TEAMS = {
  // name: [people, jerseys, lettering]
  aircraft: [14, ['brown', 'green', 'green'], ['LINE', '', '']],
  weapons: [5, ['red'], ['ORDNANCE']],
  fuel: [4, ['purple'], ['FUELS']],
  tow: [7, ['blue', 'blue', 'yellow', 'blue', 'white', 'blue', 'brown'], ['TRACTOR', '5', '2', '6', 'SAFETY', 'TRACTOR', 'LINE']],
  landing: [8, ['yellow', 'green', 'green', 'white', 'white', 'white', 'white', 'green'], ['GEAR', 'GEAR', 'GEAR', '', '', '', '', 'GEAR']],
  crash: [4, ['red'], ['CRASH']],
  lifts: [3, ['blue'], ['E']],
  spare: [3, ['yellow'], ['3', '4', '6']],
}
// ------------------------------------------------------------------ directed for the film
// A shot in apps/film may carry "cue": { key of a person: [[flight second, action second], …] }.
// Between the rows the action runs evenly, before and after them at its natural pace. The
// flight, the ship and everybody else keep their own time, so two shots of the same
// flight seconds can show one action that goes on.
// For the launch crew the action second is the second of the launch script above. The people
// here leave their ordinary errands and walk one way: seconds since they set off.
// look: from this second on the way, for so long, they check the path to that side (radians).
export const WALKS = {
  'aircraft 3': { from: [142.5, 25.5], to: [143, 15.7], turn: .88, look: { at: 3.05, long: 1.15, yaw: -.62, pitch: .12 } },
}
export function cued(rows, t) {
  let i = 0
  while (i + 2 < rows.length && t > rows[i + 1][0]) i++
  const [a, p] = rows[i], [b, q] = rows[i + 1] ?? [a + 1, p + 1]
  return t <= a && !i ? p + t - a : t >= b ? q + t - b : p + ((q - p) * (t - a)) / (b - a)
}
export const CALM = ['wait', 'wait2', 'shift', 'arms', 'hips', 'talk']

