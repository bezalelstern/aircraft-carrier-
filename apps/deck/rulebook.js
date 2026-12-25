// The rules of the deck, apart from the handler that follows them (handler.js). To teach it
// something new, add a row here. Nothing in the handler has to change.
//
// Two kinds of rows:
//   LIMITS  a number: seconds, metres a second, or how many
//   RULES   what may happen, and what is liked
//
// grade says where a row comes from: P published, M measured on our model or solved
// flight, E estimate, waits for a better value. DECK-CYCLE.md has the sources.
export const LIMITS = {
  man: { value: 45 * 60, unit: 's', grade: 'P', text: 'Crews are at their aircraft this long before the launch' },
  engines: { value: 20 * 60, unit: 's', grade: 'P', text: 'Engines start this long before the launch' },
  startup: { value: 90, unit: 's', grade: 'E', text: 'Both engines are started' },
  warm: { value: 3 * 60, unit: 's', grade: 'E', text: 'Checks between the engine start and the first metre' },
  start: { value: 15 * 60, unit: 's', grade: 'P', text: 'Aircraft begin to taxi this long before the first launch' },
  order: { value: 5, unit: 's', grade: 'E', text: 'Between two orders of the handler' },
  taxi: { value: 2.2, unit: 'm/s', grade: 'P', text: 'Taxi, at walking pace behind a director' },
  clear: { value: 4, unit: 'm/s', grade: 'E', text: 'Taxi out of the landing area' },
  tow: { value: 2, unit: 'm/s', grade: 'P', text: 'Towing, at most walking pace' },
  push: { value: 1, unit: 'm/s', grade: 'E', text: 'Pushing back' },
  spread: { value: 10, unit: 's', grade: 'M', text: 'Wings spread and lock' },
  checks: { value: 25, unit: 's', grade: 'E', text: 'Weight board, launch bar and last look on the catapult' },
  apart: { value: 45, unit: 's', grade: 'P', text: 'Between two launches of the ship' },
  recharge: { value: 45, unit: 's', grade: 'P', text: 'Between two launches of one catapult' },
  shuttle: { value: 15, unit: 's', grade: 'E', text: 'The shuttle returns' },
  deflector: { value: 10, unit: 's', grade: 'E', text: 'After a launch, until the blast deflector is down' },
  behind: { value: 6, unit: 'm', grade: 'E', text: 'An aircraft with folded wings waits this far from a raised blast deflector' },
  blast: { value: 35, unit: 'm', grade: 'E', text: 'Tractors keep this far behind a running engine' },
  queue: { value: 2, unit: '', grade: 'P', text: 'Aircraft for one catapult: one on it, the others wait behind' },
  mission: { value: 75 * 60, unit: 's', grade: 'P', text: 'From the launch of one wave to the launch of the next. The last wave lands after the same time' },
  land: { value: 60, unit: 's', grade: 'P', text: 'Between two landings' },
  reset: { value: 37, unit: 's', grade: 'P', text: 'The wires are ready again' },
  ready: { value: 12, unit: 's', grade: 'E', text: 'The deck is clear this long before a touchdown' },
  spreadE2D: { value: 25, unit: 's', grade: 'E', text: 'The E-2D spreads and locks its wings' },
  propeller: { value: 60, unit: 's', grade: 'P', text: 'A jet launches this long after a propeller aircraft' },
  rescue: { value: 15 * 60, unit: 's', grade: 'E', text: 'The rescue helicopter begins this long before the first launch' },
  chain: { value: 60, unit: 's', grade: 'E', text: 'Six chains go on or off on a lift' },
  horn: { value: 5, unit: 's', grade: 'E', text: 'Three horns before a lift moves' },
  lift: { value: 15, unit: 's', grade: 'E', text: 'A lift goes up or down' },
  hangar: { value: 5 * 60, unit: 's', grade: 'E', text: 'Below deck: one aircraft off the lift, another one on' },
  shutdown: { value: 60, unit: 's', grade: 'E', text: 'Chocks and chains, then the engines stop' },
  turnaround: { value: 45 * 60, unit: 's', grade: 'P', text: 'From engines off until the aircraft may fly again. Fuel and weapons are one block of time for now' },
  hook: { value: 60, unit: 's', grade: 'E', text: 'Chains off, tow bar on' },
  unhook: { value: 30, unit: 's', grade: 'E', text: 'Chocks and chains on, tow bar off' },
  tractors: { value: 3, unit: '', grade: 'E', text: 'Tractor crews that tow at the same time' },
}
// Sets of numbers for one kind of flying. What a preset does not name stays as above.
export const PRESETS = {
  day: { text: 'Day, good weather', limits: {} },
  night: { text: 'Night or bad weather', limits: { apart: 60, land: 75, mission: 90 * 60 } },
  surge: { text: 'Surge', limits: { apart: 30, recharge: 45, land: 55, turnaround: 35 * 60 } },
}
export const TIMES = Object.fromEntries(Object.entries(LIMITS).map(([k, l]) => [k, l.value]))

// kind: 'must'   check(action, deck) returns '' or the reason to wait. A reason may name who
//                is in the way: {why, by: [ids]}. The handler then tries to move them.
//       'after'  check(action, deck) returns the second from which it is allowed.
//       'prefer' check(action, deck) returns seconds that this choice is worse than another.
// on: which actions it is asked for.
//   start     {jet}                 whose engines start next?
//   onto      {cat}                 kind 'after': the second from which it may roll onto the catapult
//   fire      {jet, cat}            kind 'after': the second from which it may launch
//   lift      {jet, lift}           may this lift take an aircraft now?
//   catapult  {cat, type}           may an aircraft be sent to this catapult?
//   launch    {jet, cat}            this aircraft, there
//   land      {jet}                 may it land?
//   park      {jet, place}          may it stand there after landing?
//   tow       {jet, spot}           a tractor takes it to a parking spot
// bends: when nothing else is possible, the handler may break it, and says so.
// late: takes long to find out, so it is asked only for the place that would be chosen.
// deck: what handler.js shows them, see world() there. Angles in radians, metres.
export const RULES = [
  { id: 'track_clear', kind: 'must', on: 'catapult', grade: 'P', text: 'Nothing stands on the track or under the wings of a launch', check: (a, d) => ((by) => (by.length ? { why: `catapult ${a.cat} is covered`, by } : ''))(d.onTrack(a.cat, a.type)) },
  { id: 'one_on_one_waiting', kind: 'must', on: 'catapult', grade: 'P', text: 'One aircraft on a catapult and one waiting behind it', check: (a, d) => (d.queue(a.cat) >= d.limits.queue ? `catapult ${a.cat} has its aircraft` : '') },
  { id: 'waist_closed', kind: 'must', on: 'catapult', grade: 'P', text: 'Catapults 3 and 4 are closed while aircraft land', check: (a, d) => (a.cat > 2 && d.recovering ? `catapult ${a.cat} is closed for landings` : '') },
  { id: 'three_after_four', kind: 'after', on: 'onto', grade: 'P', text: 'Nobody rolls onto catapult 3 before catapult 4 has launched', check: (a, d) => (a.cat === 3 ? d.lastFire(4) : -Infinity) },
  { id: 'after_a_propeller', kind: 'after', on: 'fire', grade: 'P', text: 'More time between a propeller aircraft and the jet behind it', check: (a, d) => (d.lastType === 'E2D' && a.jet.type === 'F18F' ? d.fired + d.limits.propeller : -Infinity) },
  { id: 'rescue_first', kind: 'after', on: 'fire', grade: 'P', text: 'The rescue helicopter is in the air before the first launch', check: (a, d) => d.rescueUp },
  { id: 'hawkeye_first', kind: 'prefer', on: 'launch', grade: 'E', text: 'The E-2D launches first in its wave', check: (a) => (a.jet.type === 'E2D' ? -300 : 0) },
  { id: 'near_catapults_first', kind: 'prefer', on: 'start', grade: 'P', text: 'Engines start first on the aircraft closest to the catapults', check: (a, d) => d.toCatapult(a.jet) },
  { id: 'free_a_catapult', kind: 'prefer', on: 'launch', grade: 'E', text: 'First the aircraft that cover another catapult', check: (a, d) => (d.coversTrack(a.jet) ? -40 : 0) },
  { id: 'outer_spots_first', kind: 'prefer', on: 'launch', grade: 'M', text: 'In a row the outermost aircraft leaves first, or nobody can be pushed back into the hole', check: (a, d) => (d.leavesHole(a.jet) ? 150 : 0) },
  { id: 'bow_and_waist', kind: 'prefer', on: 'launch', grade: 'P', text: 'Bow and waist catapults take turns', check: (a, d) => (d.lastCatapult && d.lastCatapult < 3 === a.cat < 3 ? 60 : 0) },
  { id: 'landing_area_first', kind: 'prefer', on: 'launch', grade: 'E', text: 'Early those that stand close to the landing area', check: (a, d) => Math.min(60, 2 * d.fromStrip(a.jet)) },

  { id: 'strip_clear', kind: 'must', on: 'land', grade: 'P', text: 'Nobody stands in the landing area', check: (a, d) => ((by) => (by.length ? { why: 'the landing area is foul', by } : ''))(d.onStrip(a.jet.type)) },
  { id: 'launches_first', kind: 'must', on: 'land', grade: 'P', text: 'The next wave launches before the last one lands', check: (a, d) => (d.launching ? 'aircraft still have to launch' : '') },
  { id: 'first_out_first_in', kind: 'prefer', on: 'land', grade: 'E', text: 'Who launched first lands first', check: (a, d) => 60 * d.launchNumber(a.jet) },

  { id: 'hawkeye_last', kind: 'prefer', on: 'land', grade: 'E', text: 'The E-2D lands last in its wave', check: (a) => (a.jet.type === 'E2D' ? 1e4 : 0) },
  { id: 'rescue_last', kind: 'must', on: 'rescue', grade: 'P', text: 'The rescue helicopter lands when all others are down', check: (a, d) => (d.flying ? 'others still fly' : '') },

  { id: 'behind_foul_line', kind: 'must', on: 'park', grade: 'P', text: 'Parked behind the foul line. Only the last one down may stay in the landing area, when nothing else is free', check: (a, d) => (d.inStrip(a.place, a.jet.type) && !d.lastDown ? 'inside the foul line' : '') },
  { id: 'room_for_a_tractor', kind: 'must', on: 'park', grade: 'E', text: 'A tractor fits in front of the nose', check: (a, d) => (d.tractorFits(a.place, a.jet.type) ? '' : 'no room for a tractor') },
  { id: 'deep_spots_first_landing', kind: 'must', on: 'park', grade: 'M', text: 'In a row the innermost empty spot is filled first', check: (a, d) => ((s) => (s ? `spot ${s} lies deeper` : ''))(a.place.spot && d.deeper(a.place)) },
  { id: 'way_out', kind: 'must', on: 'park', late: true, grade: 'E', text: 'A tractor can pull it out again', check: (a, d) => (d.leaves(a.place, a.jet) ? '' : 'no way out of there') },
  { id: 'fill_from_the_front', kind: 'prefer', on: 'park', grade: 'P', text: 'The bow fills first, and from the front', check: (a, d) => (300 - a.place.x) * 1.5 },
  { id: 'keep_a_spot', kind: 'prefer', on: 'park', grade: 'E', text: 'A real parking spot saves a tow', check: (a) => (a.place.spot ? -80 : 0) },

  { id: 'no_tow_in_recovery', kind: 'must', bends: true, on: 'tow', grade: 'E', text: 'Nobody is towed back while aircraft still land', check: (a, d) => (d.toLand ? 'aircraft still land' : '') },
  { id: 'no_tow_with_engines_on', kind: 'must', on: 'tow', bends: true, grade: 'E', text: 'No new tow once the engines of the next wave start', check: (a, d) => (d.enginesOn ? 'the next wave has its engines on' : '') },
  { id: 'crews', kind: 'must', on: 'tow', grade: 'E', text: 'No more tows at a time than tractor crews', check: (a, d) => (d.towing() >= d.limits.tractors ? 'every tractor crew is busy' : '') },
  { id: 'deep_spots_first', kind: 'must', on: 'tow', bends: true, grade: 'M', text: 'In a row the innermost empty spot is filled first', check: (a, d) => ((s) => (s ? `spot ${s} lies deeper` : ''))(d.deeper(a.spot)) },
  { id: 'no_lift_for_landings', kind: 'must', on: 'lift', grade: 'P', text: 'The port lift stays up while aircraft launch or land', check: (a, d) => (a.lift.port && (d.recovering || d.launching) ? 'it belongs to the landing area now' : '') },
  { id: 'forward_lift_first', kind: 'prefer', on: 'lift', grade: 'E', text: 'The lifts forward of the island are the main way', check: (a) => (a.lift.port ? 200 : 0) },
  { id: 'clear_of_exhaust', kind: 'must', on: 'drive', grade: 'E', text: 'Tractors do not pass close behind running engines', check: () => '' },
  { id: 'shut_nobody_in', kind: 'must', on: 'tow', late: true, grade: 'E', text: 'Nobody who still has to move is shut in', check: (a, d) => ((s) => (s ? `it would shut in ${s}` : ''))(d.shutsIn(a.spot, a.jet)) },
]

// Never switched off, because the handler plans with them: aircraft roll forwards only and
// within their turning circle, nothing touches anything, wheels stay on deck, nobody rolls
// over a raised deflector, crosses a track during a launch or the landing area during a landing.
export function createRulebook({ off = [], limits = {}, preset = 'day' } = {}) {
  const rules = RULES.filter((r) => !off.includes(r.id)),
    now = { ...TIMES, ...PRESETS[preset]?.limits, ...limits }
  return {
    limits: now,
    // The first reason why not, or null.
    refuse(on, action, deck, late = false, bent = false) {
      for (const r of rules)
        if (r.on === on && r.kind === 'must' && !r.late === !late && !(bent && r.bends)) {
          const why = r.check(action, deck)
          if (why) return { rule: r.id, by: [], ...(typeof why === 'string' ? { why } : why) }
        }
      return null
    },
    has: (id) => rules.some((r) => r.id === id),
    // From when on? The latest of all rules of the kind 'after'.
    after: (on, action, deck) => Math.max(-Infinity, ...rules.filter((r) => r.on === on && r.kind === 'after').map((r) => r.check(action, deck))),
    // Seconds that count against it, and which rule spoke loudest.
    cost: (on, action, deck) => rules.reduce((sum, r) => (r.on === on && r.kind === 'prefer' ? sum + r.check(action, deck) : sum), 0),
  }
}

// Where aircraft stand for a while after landing: rows of places, each with the headings to
// try. The parking spots of the layout come on top. Data of this ship, from the event of
// eight aircraft.
export const ZONES = [
  { id: 'bow', text: 'on the bow, over catapult 2', from: [309, -9.6], to: [252, -13], step: 3, headings: [204, 190, 215] },
  { id: 'bow starboard', text: 'on the bow, over catapult 1', from: [309, 10], to: [246, 15], step: 3, headings: [156, 170, 145] },
  { id: 'street', text: 'between the bow and the forward lift', from: [236, 9], to: [204, 9], step: 4, headings: [138, 110, 90], across: [-3, 0, 4] },
  { id: 'line', text: 'over catapult 2, nose to port', from: [254, -8], to: [214, -8], step: 4, headings: [100, 80, 60], across: [-3, 0, 3] },
  { id: 'aft', text: 'beside the landing area', from: [172, 7], to: [112, 6], step: 4, headings: [189, 172, 150], across: [-1, 1, 3] },
]
export function places(zones = ZONES) {
  const list = []
  for (const z of zones) {
    const [x0, z0] = z.from,
      [x1, z1] = z.to,
      n = Math.floor(Math.hypot(x1 - x0, z1 - z0) / z.step)
    for (let i = 0; i <= n; i++) for (const side of z.across || [0]) for (const h of z.headings) list.push({ zone: z.id, text: z.text, x: x0 + ((x1 - x0) * i) / n, z: z0 + ((z1 - z0) * i) / n + side, heading: (h * Math.PI) / 180 })
  }
  return list
}
