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

// Scenes for two or more people, see scenes.js. A shot names one in its cue like a person, and all
// of them share the seconds of the scene. Places at an aircraft: metres ahead of its origin, up,
// and to its right. At a tractor: ahead and to its right, from where it is parked.
export const SCENES = {
  // Shot 26. He guides the coupling the last centimetres, his partner carries the hose behind the bend.
  hose: { kind: 'hosing', spot: 'H2', cast: { worker: 'fuel 1', partner: 'fuel 0' }, socket: [6.9, 1.46, .425],
    worker: { at: [6.98, 0, 1.0], face: [-.16, -1] },
    partner: { at: [5.72, 0, 1.52], face: [1, .02], left: [6.16, 1.03, 1.30], right: [6.17, .99, 1.70] },
    deck: [[6.36, 2.12], [6.95, 2.52], [7.05, 3.35], [6.3, 4.1], [5.7, 6.4]], bow: [1, 0, .15], length: 7.4 },
  // Shots 29 and 30, one timeline of three seconds. The bar is on the hook from the start.
  tow: { kind: 'towing', tractor: 'Tractor_T2', bar: 6, cast: { guide: 'tow 2', watch: 'tow 1' },
    go: 1.60, long: 1.28, soft: .46, speed: 1.3,
    guide: { from: [3.15, -1.95], to: [4.15, -1.95], walk: [1.62, 2.72], come: { at: .74, up: .42, from: .35, rate: 1.15 }, stop: { at: 2.24, up: .34, from: 1.0 } },
    watch: { at: [-6.4, -1.5] } },
  // Shot 24. One hand on the panel, the light in the other one runs along a seam.
  seam: { kind: 'inspecting', spot: 'D8', cast: { worker: 'aircraft 10', partner: 'aircraft 11' }, panel: [6.55, 1.52, .445], seam: [7.02, 7.42, 1.60], lamp: [7.05, 1.40, .86], power: .5,
    worker: { at: [6.80, 0, .97], face: [.10, -1] }, partner: { at: [5.0, 0, 1.75], face: [1, -.55] } },
  // Shot 25. Already bent, a look along the underside, the hand comes down, then he straightens up.
  wing: { kind: 'ducking', spot: 'D8', cast: { worker: 'weapons 2' }, worker: { at: [3.17, 0, -3.72], face: [-1, 0] },
    edge: [2.46, 1.19, -3.76], fingers: [-1, 0, 0], sweep: [[.6, 1.75, -3.0], [-1.2, 2.0, -3.9]], after: [-6, 1.5, -5.2] },
  // Shot 31. One presses the headset and listens, the next one keeps his eyes on the deck.
  radio: { kind: 'listening', cast: { listener: 'crash 1' }, at: [90.06, 26.98], heading: -2.39,
    places: { 'crash 3': [90.06, 28.58, -2.6, 'arms'] , 'crash 2': [88.2, 28.7, 1.9, 'wait'] },
    others: { 'crash 3': [[60, 1.2, 0], [84, 1.2, -14]], 'crash 2': [[90.06, 1.6, 28.58]] } },
  // Shot 32. He checks the edge, looks at his partner, who nods, and both wait. The lift stays parked.
  edge: { kind: 'guarding', cast: { watch: 'lifts 1', partner: 'lifts 0' }, watch: { at: [182.6, 20.05], heading: .25 }, partner: { at: [186.4, 20.15], heading: -.35 },
    edge: [[181.4, 0, 21.3], [185.4, 0, 21.3]] },
  // Shot 33. A ratchet on the nose wheel, the other hand on the tire, then the pouch.
  wheel: { kind: 'turning', spot: 'C1', cast: { worker: 'aircraft 7' }, side: 1, axle: [5.815, .252], track: .19, radius: .28, hub: .33, swing: [2.15, 2.85],
    worker: { at: [5.74, 0, .86], face: [.05, -1] } },
}
// The people beside the landing area while an aircraft comes home, see watch.js. Seconds, radians.
// home: where the boots point during the approach. away: after it has gone past. ref: keeps an angle
// from jumping by a full turn. Each one follows the aircraft at a rate of their own: lag for the
// helmet, follow for the chest after it, turn for the boots after it has passed.
// A shot can start the action apart from its flight with "cue": { "watch": rows }. Before second 0 of
// the action they are still getting ready, so shot 36 shows that and shot 37 goes on from there.
export const WATCH = [
  { ref: 0, home: -.80, away: 1.15, team: {
    // Both hands on the glasses, from the approach until the aircraft stands.
    'landing 3': { glasses: true, lag: 0, follow: .12, chest: .56, turn: .1 },
    // Listens on the headset. After a catch the eyes go back to the wires, then one nod.
    'landing 5': { clip: 'hips', radio: 'l', from: 'lane', up: [-1.0, -.4], lag: .10, follow: .26, turn: .45, caught: 'area', nod: { to: 'landing 3', at: .74 } },
    'landing 4': { clip: 'arms', home: -.62, lag: .20, follow: .30, turn: .3 },
    'landing 6': { clip: 'wait2', home: -.70, lag: .28, follow: .22, turn: .6, caught: 'area' },
  } },
  { ref: -2.9, home: -2.13, away: -3.35, team: {
    'landing 0': { lag: .10, follow: .24, turn: .35 },
    // Shot 35. One looks over the wires and then up at the aircraft, the other one never leaves the deck.
    'landing 1': { clip: 'hips', from: 'wire', stoop: .24, up: [-1.0, -.42], lag: .06, follow: .22, turn: .2 },
    'landing 2': { clip: 'arms', stays: true, from: 'area', away: null, nod: { at: 1.05 } },
    'landing 7': { away: null, lag: .16 },
  } },
]
export function cued(rows, t) {
  let i = 0
  while (i + 2 < rows.length && t > rows[i + 1][0]) i++
  const [a, p] = rows[i], [b, q] = rows[i + 1] ?? [a + 1, p + 1]
  return t <= a && !i ? p + t - a : t >= b ? q + t - b : p + ((q - p) * (t - a)) / (b - a)
}
export const CALM = ['wait', 'wait2', 'shift', 'arms', 'hips', 'talk']

