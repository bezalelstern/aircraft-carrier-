// What each thing on deck may do next, and the safety rules that it has to meet
// first. Plain data and functions, so every rule has its own test and a later round
// with several aircraft, or with orders from a viewer, can use the same table.

// Each aircraft state: what the viewer reads, and the states that may follow.
export const AIRCRAFT = {
  parked: { text: 'Parked, chocked', next: ['hooking'] },
  hooking: { text: 'Tow bar goes on', next: ['towed', 'pushed'] },
  towed: { text: 'Towed to the start-up spot', next: ['unhooking'] },
  pushed: { text: 'Pushed back into its parking spot', next: ['unhooking'] },
  unhooking: { text: 'Tow bar comes off', next: ['starting', 'parked'] },
  starting: { text: 'Engines start', next: ['taxi_out'] },
  taxi_out: { text: 'Taxis to catapult 2', next: ['spreading'] },
  spreading: { text: 'Wings spread and lock', next: ['launching'] },
  launching: { text: 'Catapult launch', next: ['circuit'] },
  circuit: { text: 'In the landing pattern', next: ['landing', 'go_around'] },
  go_around: { text: 'Waved off, flies another circuit', next: ['landing', 'go_around'] },
  landing: { text: 'Final approach and arrested landing', next: ['taxi_in'] },
  taxi_in: { text: 'Clears the landing area', next: ['stopping'] },
  stopping: { text: 'Engines stop', next: ['waiting'] },
  waiting: { text: 'Waits for the tractor', next: ['hooking'] },
}
export const TRACTOR = {
  home: { text: 'Parked', next: ['coming'] },
  coming: { text: 'Drives to the aircraft', next: ['hooking'] },
  hooking: { text: 'Takes the bar', next: ['towing'] },
  towing: { text: 'Tows', next: ['unhooking'] },
  unhooking: { text: 'Lets go of the aircraft', next: ['leaving'] },
  leaving: { text: 'Drives back', next: ['home'] },
}
export const CATAPULT = {
  ready: { text: 'Shuttle at rest', next: ['occupied'] },
  occupied: { text: 'Aircraft on the track', next: ['fired'] },
  fired: { text: 'Shuttle returns', next: ['ready'] },
}
export const LANDING_AREA = {
  clear: { text: 'Clear', next: ['foul'] },
  foul: { text: 'Foul', next: ['clear'] },
}
export function follow(table, from, to) {
  if (!table[to]) throw Error('Unknown state ' + to)
  if (from !== to && !table[from].next.includes(to)) throw Error(`${from} cannot be followed by ${to}`)
  return to
}

// A snapshot of the deck, taken when a rule is asked. Angles in degrees, metres.
//   deflector, shuttle, lift (deepest lift near a path), barricade, wire (longest pull)
//   aircraft: {wings: 0 spread..1 folded, bar, hook, engines: 0..1, towed, speed}
//   tractor: {distance to the aircraft, attached, moving}
//   track: what stands on the catapult track. strip: what stands in the landing area
//   path: what stands in the way of the next movement
// Each rule returns '' or the reason to wait.
export const RULES = {
  hook_up: {
    before: 'the tow bar goes on',
    checks: {
      engines_off: (w) => (w.aircraft.engines > 0 ? 'engines still turn' : ''),
      standing: (w) => (w.aircraft.speed || w.tractor.moving ? 'something still rolls' : ''),
      in_place: (w) => (w.tractor.gap > 0.05 ? 'the bar does not reach the nose gear' : ''),
    },
  },
  tow: {
    before: 'an aircraft is towed or pushed',
    checks: {
      bar_on: (w) => (w.tractor.attached ? '' : 'the tow bar is not on'),
      wings_folded: (w) => (w.aircraft.wings < 0.99 ? 'wings are not folded' : ''),
      path_clear: (w) => (w.path ? w.path + ' is in the way' : ''),
      lifts_up: (w) => (w.lift > 0.02 ? 'a lift on the way is down' : ''),
    },
  },
  start_engines: {
    before: 'engines start',
    checks: {
      bar_off: (w) => (w.tractor.attached ? 'the tow bar is still on' : ''),
      tractor_away: (w) => (w.tractor.distance < 15 ? 'the tractor is too close' : ''),
    },
  },
  taxi: {
    before: 'an aircraft taxis',
    checks: {
      bar_off: (w) => (w.tractor.attached ? 'the tow bar is still on' : ''),
      engines_on: (w) => (w.aircraft.engines < 1 ? 'engines are not at idle' : ''),
      tractor_away: (w) => (w.tractor.moving ? 'the tractor is still on its way' : ''),
      deflector_down: (w) => (w.deflector > 0.5 ? 'the blast deflector is up' : ''),
      path_clear: (w) => (w.path ? w.path + ' is in the way' : ''),
      lifts_up: (w) => (w.lift > 0.02 ? 'a lift on the way is down' : ''),
    },
  },
  enter_catapult: {
    before: 'an aircraft lines up on a catapult',
    checks: {
      shuttle_back: (w) => (w.shuttle > 0.05 ? 'the shuttle is not back' : ''),
      track_clear: (w) => (w.track ? w.track + ' stands on the track' : ''),
    },
  },
  launch: {
    before: 'the catapult fires',
    checks: {
      deflector_up: (w) => (w.deflector < 49 ? 'the blast deflector is not up' : ''),
      wings_locked: (w) => (w.aircraft.wings > 0.001 ? 'wings are not locked' : ''),
      bar_down: (w) => (w.aircraft.bar < 0.99 ? 'the launch bar is not in the shuttle' : ''),
      hook_up: (w) => (w.aircraft.hook > 0.01 ? 'the tail hook is down' : ''),
      full_power: (w) => (w.aircraft.engines < 1 || w.aircraft.throttle < 0.99 ? 'engines are not at full power' : ''),
      track_clear: (w) => (w.track ? w.track + ' stands on the track' : ''),
    },
  },
  land: {
    before: 'an aircraft enters the final approach',
    checks: {
      strip_clear: (w) => (w.strip ? w.strip + ' is in the landing area' : ''),
      wires_ready: (w) => (w.wire > 0.05 ? 'a wire is still out' : ''),
      barricade_down: (w) => (w.barricade > 0.5 ? 'the barricade is up' : ''),
      lift_level: (w) => (w.portLift > 0.02 ? 'the port lift is down' : ''),
      hook_down: (w) => (w.aircraft.hook < 0.99 ? 'the tail hook is up' : ''),
      gear_down: (w) => (w.aircraft.gear > 0.001 ? 'the landing gear is up' : ''),
    },
  },
}
// The reasons why something may not happen yet. An empty list means go.
export const reasons = (rule, world) =>
  Object.entries(RULES[rule].checks)
    .map(([, check]) => check(world))
    .filter(Boolean)
