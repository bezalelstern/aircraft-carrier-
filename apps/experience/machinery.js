// Ship machinery: three aircraft lifts, four blast deflectors, four catapult
// shuttles, the barricade, three arresting wires and the landing aid ball. Rows, travel and times come from Ford/Data/Motion.json, which the
// ship file carries.
import * as THREE from 'three'

export function createMachinery(model, move, changed) {
  const rows = model.getObjectByName('CVN78_Ford').userData.motions
  const parts = {}
  for (const r of rows) {
    const node = model.getObjectByName(r.node)
    parts[r.id] = {
      ...r,
      node,
      rest: node.position.clone(),
      dir: new THREE.Vector3(...r.axis),
      net: r.reveal ? model.getObjectByName(r.reveal) : null,
      value: 0,
    }
  }
  const waits = new Set()
  const EASE = {
    smooth: (t) => t * t * (3 - 2 * t),
    // Constant acceleration over the powered stroke, then constant braking.
    launch: (t, d) => {
      const b = d.max - d.power,
        k = (2 * b) / d.power,
        a = 1 / (1 + k)
      if (t <= a) return (d.power * (t / a) ** 2) / d.max
      const u = (t - a) / (1 - a)
      return (d.power + b * u * (2 - u)) / d.max
    },
  }
  function set(id, value) {
    const d = parts[id]
    d.value = THREE.MathUtils.clamp(value, d.min, d.max)
    if (d.type === 'slide')
      d.node.position.copy(d.rest).addScaledVector(d.dir, d.value)
    else if (d.type === 'wire') d.pull?.(d.value) // set by flight.js, which owns the ropes
    else move(id, d.value)
    // A net that would cut through the deck gear stays hidden until it is up.
    d.net?.scale.setScalar(d.value >= d.reveal_from ? 1 : 0.001)
    // A radar turns without end, so it does not ask for new shadows.
    if (!d.loop) changed(id, d)
  }
  function cancel(id) {
    const d = parts[id],
      done = d.run?.done
    d.run = null
    done?.(false)
  }
  function go(id, to) {
    const d = parts[id],
      from = d.value
    cancel(id)
    if (from === to) return Promise.resolve(true)
    const span = Math.abs(to - from) / (d.max - d.min),
      fire = d.easing === 'launch' && from === d.min && to === d.max,
      seconds = Math.max(0.6, ((to < from && d.back) || d.duration) * span)
    return new Promise((done) => {
      d.run = {
        from,
        to,
        t: 0,
        seconds,
        done,
        ease: fire ? (t) => EASE.launch(t, d) : EASE.smooth,
      }
      changed(id, d)
    })
  }
  const wait = (seconds) =>
    new Promise((done) => waits.add({ seconds, done, owner: null }))
  // A shot without an aircraft. The shuttle fires only when its deflector is up.
  const busy = {}
  async function shoot(n) {
    if (busy[n]) return
    const token = (busy[n] = {}),
      s = 'shuttle_' + n,
      j = 'deflector_' + n,
      live = () => busy[n] === token
    try {
      if (parts[s].value > 0 && !(await go(s, 0))) return
      if (!(await go(j, parts[j].max)) || !live()) return
      await wait(1)
      if (!live() || !(await go(s, parts[s].max))) return
      await wait(1.2)
      if (!live()) return
      go(j, 0)
      await go(s, 0)
    } finally {
      if (live()) {
        delete busy[n]
        changed(s, parts[s])
      }
    }
  }
  function halt(n) {
    delete busy[n]
    cancel('shuttle_' + n)
    cancel('deflector_' + n)
  }
  function step(dt) {
    if (!dt) return
    for (const id in parts) {
      const d = parts[id],
        r = d.run
      if (!r) continue
      r.t = Math.min(1, r.t + dt / r.seconds)
      const v = r.t === 1 ? r.to : r.from + (r.to - r.from) * r.ease(r.t)
      if (r.t === 1) d.run = null
      set(id, v)
      if (r.t === 1) r.done(true)
    }
    for (const w of [...waits])
      if ((w.seconds -= dt) <= 0) {
        waits.delete(w)
        w.done()
      }
  }
  return { parts, set, go, cancel, shoot, halt, step, shooting: (n) => !!busy[n] }
}
