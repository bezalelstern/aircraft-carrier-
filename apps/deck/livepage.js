// Plays on the map what desk.js decides, from its rows. Two programs use it: "send an
// aircraft" (ask) and the handler that runs a whole wave (run).
import { createDesk, runHandler } from './desk.js'
import { look } from './tracks.js'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  STILL = { deflectors: [0, 0, 0, 0], shuttles: [0, 0, 0, 0], wires: [0, 0, 0], lifts: [0, 0, 0], strip: 'clear' }

// told(answer): an answer came in. news(n): the handler decided more, see desk.js.
export function createLivePage(map, told, news = () => {}) {
  const name = (r) => r.label.split(' ').pop(),
    jets = map.aircraft.filter((r) => r.kind === 'F18F_folded').map((r) => ({ id: name(r), first: r })),
    others = map.aircraft.filter((r) => r.kind !== 'F18F_folded'),
    tugs = map.tractors.map((t) => ({ id: t.id, first: t })),
    craft = map.aircraft.map((r) => ({ id: name(r), kind: r.kind, first: r })),
    all = new Map([...craft, ...tugs].map((a) => [a.id, { ...a, parts: [] }]))
  let waiting = 0,
    ask,
    order, // to the handler
    fly = null, // to the worker: solve one flight
    run = 0, // number of the run whose news counts
    wave = null, // {values, sure, zero} of the handler
    people = new Map() // key -> what people.js planned for this person so far
  function answer(a) {
    if (a.handler) {
      if (a.handler !== run) return
      for (const t of a.tracks) {
        // One that comes up from the hangar was not there before.
        if (!all.has(t.id)) all.set(t.id, { id: t.id, kind: t.kind, first: t.first, parts: [], late: true })
        all.get(t.id).parts.push(...t.parts)
      }
      for (const p of a.people || []) {
        const old = people.get(p.key)
        if (old) old.legs.push(...p.legs), old.acts.push(...p.acts)
        else people.set(p.key, { ...p, legs: [...p.legs], acts: [...p.acts] })
      }
      wave = a
      return news(a)
    }
    waiting = 0
    for (const t of a.tracks) Object.assign(all.get(t.id), t)
    told(a)
  }
  const inPage = () => {
    const desk = createDesk(map)
    let stop
    order = (q) => {
      stop?.()
      stop = q.stop ? null : runHandler(map, q.options, q.handler, answer, { slice: 12 })
    }
    return (q) => setTimeout(() => answer(desk(q)), 20)
  }
  try {
    const code = document.getElementById('worker').textContent,
      worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    let lost = null, // the question that is out, if the worker cannot start
      desk = null
    const flown = new Map()
    let count = 0
    worker.onmessage = ({ data }) => {
      if (data.flown) return flown.get(data.flown)(data.run), flown.delete(data.flown)
      lost = null
      answer(data)
    }
    worker.onerror = () => {
      fly = null
      desk ??= inPage()
      if (lost?.handler) order(lost)
      else if (lost) desk(lost)
    }
    worker.postMessage({ map })
    ask = (q) => (desk ? desk(q) : ((lost = q), worker.postMessage(q)))
    order = ask
    fly = (q, done) => {
      worker.postMessage({ fly: { ...q, id: ++count } })
      flown.set(count, done)
    }
  } catch {
    ask = inPage()
  }
  const KEEPS = ['away', 'hangar', 'ready', 'guard flight', 'guard']
  function at(a, t) {
    let p = a.first,
      out = { x: p.x, z: p.z, heading: p.heading, y: 0, fold: 1, state: p.gone ? 'hangar' : 'parked', jet: '' }
    for (const q of a.parts) {
      if (t < q.t0) break
      const n = q.rows.length - 1,
        over = t >= q.t1,
        u = over ? n : ((t - q.t0) / (q.t1 - q.t0)) * n,
        i = Math.min(n - 1, Math.floor(u)),
        k = u - i,
        [b, c] = [q.rows[i], q.rows[i + 1]]
      out = { x: b[0] + (c[0] - b[0]) * k, z: b[1] + (c[1] - b[1]) * k, heading: b[2] + wrap(c[2] - b[2]) * k, y: b[3] + (c[3] - b[3]) * k, fold: b[4] + (c[4] - b[4]) * k, state: over ? (KEEPS.includes(q.state) ? q.state : 'parked') : q.state, jet: over ? '' : q.jet }
    }
    return out
  }
  const busy = (a, t) => a.parts.length > 0 && a.parts.at(-1).t1 > t,
    WAIT = ['hold', 'catapult', 'stopping', 'parked', 'away', 'starting', 'ready', 'guard', 'guard flight', 'chained', 'hangar'],
    RUNS = ['starting', 'ready', 'hold', 'taxi', 'spreading', 'catapult', 'power', 'taxi_in', 'stopping', 'rotor', 'hover'],
    // Does something move in this part that is worth a look? In the air only the last minute.
    moves = (p, t) => p.t1 > t && !WAIT.includes(p.state) && (p.state !== 'flight' || p.t1 - t < 60)
  // The handler plans far ahead. On the map only what one does without a longer stop.
  function ahead(a, t) {
    const list = []
    for (const q of a.parts) {
      if (q.t1 <= t || q.rows[0][3] > 5) continue
      if (q.t0 > (list.at(-1)?.t1 ?? t) + 1 || ['launch', 'landing', 'catapult'].includes(q.state)) break
      list.push(q)
    }
    return list
  }
  return {
    rows: others,
    ids: jets.map((j) => j.id),
    get waiting() {
      return waiting
    },
    // Solve a flight beside the page: {places: for createPlans(), key, cat, pass}. False if there is
    // no worker, then the caller solves it.
    fly(q, done) {
      try {
        return fly ? (fly(q, done), true) : false
      } catch {
        return (fly = null), false
      }
    },
    // Ask for a way that begins at this second. The page may not run past it before the answer.
    ask(q) {
      if (waiting) return false
      waiting = q.clock || 1e-6
      ask(q)
      return true
    },
    // Let the handler run a wave from the start. options as for createHandler().
    run(options) {
      this.reset()
      wave = null
      order({ handler: ++run, options })
    },
    // A recorded day (tools/deck-day.mjs) instead of deciding one now.
    play(day) {
      this.stop()
      this.reset()
      answer({ ...day, handler: ++run, sure: Infinity, done: true })
    },
    // Where one is at a second: {x, z, heading, y, fold, state, jet}, and its parts.
    all,
    at: (id, t) => at(all.get(id), t),
    values: (t) => (wave ? Object.fromEntries(['deflectors', 'shuttles', 'wires', 'lifts'].map((k) => [k, wave.values[k].map((rows) => look(rows, t)[0])])) : STILL),
    stop() {
      if (run) order({ handler: ++run, stop: true })
      wave = null
    },
    get sure() {
      return wave ? wave.sure : 0
    },
    // The next second at which something moves again, or 0 when something moves now.
    quietUntil(t) {
      let next = Infinity
      for (const a of all.values())
        for (const p of a.parts) {
          if (p.t1 <= t || WAIT.includes(p.state)) continue
          if (p.t0 <= t && moves(p, t)) return 0
          next = Math.min(next, p.state === 'flight' ? p.t1 - 60 : p.t0)
        }
      return next
    },
    // Who is on deck, with all ways and tasks up to now.
    people: () => people,
    reset() {
      people = new Map()
      for (const a of [...all.values()]) {
        a.parts = []
        if (a.late) all.delete(a.id)
      }
      for (const a of [...craft, ...tugs]) all.get(a.id).first = a.first
    },
    // Which aircraft is here? {id} or {kind} for one that cannot be sent.
    hit(x, z, t) {
      let best = null
      const near = (p, more) => {
        const d = Math.hypot(p.x - x, p.z - z)
        if (d < 7 && d < (best?.d ?? 99)) best = { d, ...more }
      }
      for (const j of jets) near(at(all.get(j.id), t), { id: j.id })
      for (const r of others) near(r, { kind: r.kind.startsWith('E2D') ? 'E-2D' : 'MH-60' })
      return best
    },
    frame(t) {
      const list = wave ? [...all.values()].filter((a) => a.kind) : jets.map((j) => all.get(j.id)),
        now = list.map((a) => ((p) => ({ id: a.id, kind: a.kind, ...p, hot: !!wave && a.kind[0] === 'F' && RUNS.includes(p.state), idle: wave ? ['parked', 'ready', 'starting', 'chained'].includes(p.state) : !busy(a, t) }))(at(a, t))),
        crews = tugs.map((a) => at(all.get(a.id), t)),
        moving = list.filter((a) => (wave ? ahead(a, t).length : busy(a, t))),
        parts = (a) => (wave ? ahead(a, t) : a.parts),
        v = wave?.values
      return {
        ...STILL,
        ...(v && { ...Object.fromEntries(['deflectors', 'shuttles', 'wires', 'lifts'].map((k) => [k, v[k].map((rows) => look(rows, t)[0])])), strip: v.foul.some(([a, b]) => t > a && t < b) ? 'foul' : 'clear' }),
        jets: now,
        tractors: crews.map((p) => [p.x, p.z, p.heading]),
        tows: crews.flatMap((p, i) => (p.state === 'tow' ? [[now.findIndex((j) => j.id === p.jet), i]] : [])),
        working: moving.length,
        // What is still ahead of each one, and where it will stand.
        paths: moving.map((a) => [((p) => [p.x, p.z])(at(a, t)), ...parts(a).flatMap((q) => (q.t1 <= t ? [] : q.rows.filter((_, i, l) => q.t0 + ((q.t1 - q.t0) * i) / (l.length - 1) > t).map(([x, z]) => [x, z])))]),
        goals: moving.map((a) => (([x, z, heading]) => ({ x, z, heading, kind: a.kind }))(parts(a).at(-1).rows.at(-1))),
      }
    },
  }
}
