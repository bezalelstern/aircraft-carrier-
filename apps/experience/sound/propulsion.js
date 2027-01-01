// Ambient propulsion belongs to the deck mixer, not to the single flight engine.
// All coordinates are ship-local metres; heading is radians (+X points forward).
import { starting, stopping, turning } from './startup.js'

export const PROPULSION_LIMITS = { jet: 8, propeller: 2, rotor: 2 }
export const PROPULSION_RANGE = 280
// Jets that start or stop now have a second voice: the auxiliary turbine and the engine that changes.
export const STARTERS = 2
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v))
const HOT = new Set(['starting', 'ready', 'hold', 'taxi', 'spreading', 'catapult', 'power', 'launch', 'away', 'flight', 'final', 'landing', 'taxi_in', 'stopping'])
const ROTOR = new Set(['rotor', 'hover', 'guard', 'guard flight'])

// The planner does not specify engine RPM/torque. State-based sound estimates only.
// part: {since, left} seconds of this state. rate: 0..1, how fast the blades of a guest turn.
export function propulsionState(kind, state, part, rate = 1) {
  if (!(kind === 'rotor' ? ROTOR : HOT).has(state)) return null
  if (kind === 'rotor') return { spool: (state === 'rotor' ? 0.6 : 1) * rate, load: state === 'hover' ? 0.9 : state === 'rotor' ? 0.15 : 0.65 }
  const load = { starting: 0.08, stopping: 0.04, ready: 0.12, hold: 0.12, taxi: 0.34, taxi_in: 0.23, spreading: 0.14, catapult: 0.27, power: 0.78, launch: 1, away: 0.7, flight: 0.65, final: 0.53, landing: 0.55 }[state]
  if (kind === 'propeller' && part !== undefined) return { spool: rate, load }
  if (part && state === 'starting') return { ...turning(starting(part.since)), load }
  if (part && state === 'stopping') return { ...turning(stopping(part.since, part.left), 0.3), load }
  return { spool: state === 'starting' ? 0.46 : state === 'stopping' ? 0.33 : 1, load }
}

// Avoid a second voice for the same aircraft when flight.js owns the close flight.
export function collectPropulsion({ rows, live, flightId, guests = [], parked = [], hidden = () => false }) {
  const result = new Map()
  const add = (row, kind, id, power) => {
    if (id === flightId || !power || !(power.spool > 0.01 || power.apu > 0.01) || result.has(id)) return
    const { x, y, z, heading } = row
    if (![x, y, z, heading].every(Number.isFinite)) return
    result.set(id, { id, kind, x, y, z, heading, ...power })
  }
  for (const r of rows) {
    if (!r.active || r.spot === flightId || (live ? r.at.y < 17 || r.at.y > 60 : hidden(r.spot))) continue
    add({ x: r.at.x, y: r.at.y, z: r.at.z, heading: r.heading * Math.PI / 180 }, 'jet', r.spot,
      live ? propulsionState('jet', live.at(r.spot).state, live.part?.(r.spot)) : { spool: 1, load: 0.12 })
  }
  for (const g of guests) {
    if (!g.hot || !g.craft.root.visible) continue
    const kind = g.type === 'E2D' ? 'propeller' : 'rotor'
    add({ ...g.p, y: 20 + g.p.y }, kind, g.id, propulsionState(kind, g.p.state, g.rate === undefined ? undefined : null, g.rate))
  }
  for (const h of parked) {
    const kind = h.type === 'E2D' ? 'propeller' : 'rotor'
    add(h, kind, h.id, { spool: h.spool, load: 0.12 })
  }
  return [...result.values()]
}

const distance = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)
const pos = (j) => {
  const arm = j.kind === 'jet' ? -6 : j.kind === 'propeller' ? 1 : 0
  return { x: j.x + arm * Math.cos(j.heading), y: j.y + (j.kind === 'rotor' ? 4 : 2.1), z: j.z - arm * Math.sin(j.heading) }
}
export function selectPropulsion(rows, cam, kind, maximum = PROPULSION_LIMITS[kind]) {
  return rows.filter(j => j.kind === kind && (j.spool > 0.01 || j.apu > 0.01))
    .map(j => ({ j, p: pos(j) }))
    .map(q => ({ ...q, dist: distance(q.p, cam) }))
    .filter(q => q.dist < PROPULSION_RANGE)
    .sort((a, b) => a.dist - b.dist || String(a.j.id).localeCompare(String(b.j.id)))
    .slice(0, maximum)
}

// All beds use the existing world voice budget, distance delay, island occlusion and cabin filter.
export function createPropulsion(voice) {
  const pool = {
    jet: Array.from({ length: PROPULSION_LIMITS.jet }, () => voice([
      ['idle', 'engineFan', ['highpass', 160]], ['turbine', 'engineThrust', ['peaking', 2600, 0.8]],
      ['exhaust', 'engineExhaust', ['lowpass', 2400]], ['low', 'exhaust', ['lowpass', 350]],
    ], { send: 0.05, reach: 15, fall: 0.72 })),
    propeller: Array.from({ length: PROPULSION_LIMITS.propeller }, () => voice([
      ['left', 'propeller'], ['right', 'propellerRight'], ['wash', 'exhaust', ['lowpass', 700]],
    ], { send: 0.04, reach: 17, fall: 0.8 })),
    rotor: Array.from({ length: PROPULSION_LIMITS.rotor }, () => voice([
      ['blade', 'helicopter'], ['wash', 'exhaust', ['lowpass', 520]],
    ], { send: 0.04, reach: 17, fall: 0.8 })),
  }
  const starters = Array.from({ length: STARTERS }, () => voice([
    ['apu', 'start'], ['whine', 'engineFan', ['highpass', 160]], ['rumble', 'engineExhaust', ['lowpass', 900]],
  ], { send: 0.05, reach: 13, fall: 0.8 }))
  // The engine that changes its speed, the small turbine and the moment the fuel catches.
  function start(s, spot, block, here, at) {
    const selected = s.paused ? [] : selectPropulsion(s.jets.filter(j => j.moving !== undefined), s.cam, 'jet', STARTERS)
    for (const v of starters) if (!selected.some(q => q.j.id === v.id)) {
      v.id = null
      v.set(0, v.w ? { ...v.w, cut: false } : { ...here, dist: 200 }, {}, at)
    }
    for (const { j, p, dist } of selected) {
      const existing = starters.find(v => v.id === j.id), v = existing || starters.find(v => v.id == null)
      const w = spot(s, p, s.cut || !existing), n = clamp(j.moving), apu = clamp(j.apu)
      v.id = j.id
      const whine = clamp(j.whine)
      v.set(block(w) * clamp((PROPULSION_RANGE - dist) / 30), w, {
        apu: [0.42 * apu, 0.35 + 0.65 * apu], whine: [1.15 * whine, 0.28 + 0.7 * n], rumble: [1.1 * j.flare + 0.35 * whine, 0.5 + 0.35 * n],
      }, at)
    }
  }
  let assigned = []
  function frame(s, spot, block, here, at) {
    assigned = []
    start(s, spot, block, here, at)
    for (const [kind, voices] of Object.entries(pool)) {
      const selected = s.paused ? [] : selectPropulsion(s.jets, s.cam, kind)
      // Preserve an aircraft's loop phase while the listener moves.
      for (const v of voices) if (!selected.some(q => q.j.id === v.id)) {
        v.id = null
        v.set(0, v.w ? { ...v.w, cut: false } : { ...here, dist: 200 }, {}, at)
      }
      for (const { j, p, dist } of selected) {
        const existing = voices.find(v => v.id === j.id), v = existing || voices.find(v => v.id == null)
        const cut = s.cut || !existing, w = spot(s, p, cut)
        v.id = j.id
        const n = clamp(j.spool), share = j.share ?? 1, load = clamp(j.load), on = clamp(n * 3)
        const front = clamp(0.5 + 0.5 * ((s.cam.x - p.x) * Math.cos(j.heading) - (s.cam.z - p.z) * Math.sin(j.heading)) / Math.max(4, dist))
        const fade = clamp((PROPULSION_RANGE - dist) / 30)
        if (kind === 'jet') {
          // Twice as loud from run-up to the end of the catapult stroke.
          const takeoff = 1 + clamp((load - 0.65) / 0.13)
          v.set(0.95 * block(w) * on * n ** 0.7 * share * fade * (1 + 1.65 * load ** 2) * takeoff, w, {
            idle: [0.62 * (0.55 + 0.45 * front), 0.26 + 0.72 * n + 0.035 * load],
            turbine: [(0.1 + 0.2 * front) * (0.7 + load), 0.15 + 0.52 * n + 0.26 * load],
            exhaust: [0.74 * (1 - 0.72 * front) * (0.8 + load), 0.4 + 0.47 * n + 0.15 * load],
            low: [0.28 * (1 - 0.5 * front) * (0.4 + load), 0.45 + 0.55 * n],
          }, at)
        } else if (kind === 'propeller') {
          // Same nominal BPF correction as the flight rotor model. Independent phases for both propellers.
          const speed = Math.max(0.22, n * (8 * 1106 / 60) / 142)
          v.set(1.15 * block(w) * on * n * fade, w, {
            left: [0.57 + 0.34 * load, speed], right: [0.57 + 0.34 * load, speed * 1.003],
            wash: [0.22 + 0.22 * load, 0.72 + 0.28 * n],
          }, at)
        } else {
          v.set(1.25 * block(w) * on * n * fade, w, {
            blade: [0.85 + 0.5 * load, Math.max(0.22, n * 1.075)], wash: [0.35 + 0.5 * load, 0.65 + 0.35 * n],
          }, at)
        }
        assigned.push({ id: j.id, kind, spool: n, load, distance: +dist.toFixed(2) })
      }
    }
  }
  return { frame, state: () => assigned, pool, starters }
}
