// The program "find a way": tap an aircraft, tap a place. The answer comes from desk.js and
// is played here from its rows.
import { createDesk } from './desk.js'

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a)),
  STILL = { deflectors: [0, 0, 0, 0], shuttles: [0, 0, 0, 0], wires: [0, 0, 0], lifts: [0, 0, 0], strip: 'clear' }

// told(answer): an answer came in.
export function createLivePage(map, told) {
  const name = (r) => r.label.split(' ').pop(),
    jets = map.aircraft.filter((r) => r.kind === 'F18F_folded').map((r) => ({ id: name(r), first: r })),
    others = map.aircraft.filter((r) => r.kind !== 'F18F_folded'),
    tugs = map.tractors.map((t) => ({ id: t.id, first: t })),
    all = new Map([...jets, ...tugs].map((a) => [a.id, { ...a, parts: [] }]))
  let waiting = 0,
    ask
  function answer(a) {
    waiting = 0
    for (const t of a.tracks) Object.assign(all.get(t.id), t)
    told(a)
  }
  const inPage = () => {
    const desk = createDesk(map)
    return (q) => setTimeout(() => answer(desk(q)), 20)
  }
  try {
    const code = document.getElementById('worker').textContent,
      worker = new Worker(URL.createObjectURL(new Blob([code], { type: 'text/javascript' })))
    let lost = null, // the question that is out, if the worker cannot start
      desk = null
    worker.onmessage = ({ data }) => ((lost = null), answer(data))
    worker.onerror = () => {
      desk ??= inPage()
      if (lost) desk(lost)
    }
    worker.postMessage({ map })
    ask = (q) => (desk ? desk(q) : ((lost = q), worker.postMessage(q)))
  } catch {
    ask = inPage()
  }
  function at(a, t) {
    let p = a.first,
      out = { x: p.x, z: p.z, heading: p.heading, state: 'parked', jet: '' }
    for (const q of a.parts) {
      if (t < q.t0) break
      const n = q.rows.length - 1,
        over = t >= q.t1,
        u = over ? n : ((t - q.t0) / (q.t1 - q.t0)) * n,
        i = Math.min(n - 1, Math.floor(u)),
        k = u - i,
        [b, c] = [q.rows[i], q.rows[i + 1]]
      out = { x: b[0] + (c[0] - b[0]) * k, z: b[1] + (c[1] - b[1]) * k, heading: b[2] + wrap(c[2] - b[2]) * k, state: over ? 'parked' : q.state, jet: over ? '' : q.jet }
    }
    return out
  }
  const busy = (a, t) => a.parts.length > 0 && a.parts.at(-1).t1 > t
  return {
    rows: others,
    ids: jets.map((j) => j.id),
    get waiting() {
      return waiting
    },
    // Ask for a way that begins at this second. The page may not run past it before the answer.
    ask(q) {
      if (waiting) return false
      waiting = q.clock || 1e-6
      ask(q)
      return true
    },
    reset() {
      for (const a of all.values()) a.parts = []
      for (const a of [...jets, ...tugs]) all.get(a.id).first = a.first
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
      const list = jets.map((j) => all.get(j.id)),
        now = list.map((a) => ({ id: a.id, y: 0, fold: 1, ...at(a, t), idle: !busy(a, t) })),
        crews = tugs.map((a) => at(all.get(a.id), t)),
        moving = list.filter((a) => busy(a, t))
      return {
        ...STILL,
        jets: now,
        tractors: crews.map((p) => [p.x, p.z, p.heading]),
        tows: crews.flatMap((p, i) => (p.state === 'tow' ? [[now.findIndex((j) => j.id === p.jet), i]] : [])),
        working: moving.length,
        // What is still ahead of each one, and where it will stand.
        paths: moving.map((a) => [((p) => [p.x, p.z])(at(a, t)), ...a.parts.flatMap((q) => (q.t1 <= t ? [] : q.rows.filter((_, i, l) => q.t0 + ((q.t1 - q.t0) * i) / (l.length - 1) > t).map(([x, z]) => [x, z])))]),
        goals: moving.map((a) => (([x, z, heading]) => ({ x, z, heading }))(a.parts.at(-1).rows.at(-1))),
      }
    },
  }
}
