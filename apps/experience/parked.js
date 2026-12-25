// Parked E-2D and MH-60 under control. A rigged aircraft stands in for a parked one as soon
// as something on it has to move, and gives the place back when it is released or when
// everything is as it was. Several can be out at the same time.
import { outline, overlap } from './obstacles.js'
import { deckY } from './contact.js'

const D = Math.PI / 180
// Seconds for the full travel of what the sliders move.
const TRAVEL = { gear: 8, launch_bar: 1, flaps: 4, roll: 0.5, rudder: 0.5, pitch: 0.5, hook: 2, stabilator: 3 }
const RPM = { E2D: 1106, MH60R: 258, MH60S: 258 }

export function createParked({ airwing, free }) {
  const out = new Map() // spot -> aircraft
  const heli = (h) => h.type !== 'E2D'
  // Is there room for the spread wings or rotor at this place?
  function room(type, at, spot) {
    const mine = outline(type + '_spread', 'high', at.x, at.z, at.heading, 0.3)
    return !free(spot).some((o) => o.boxes.some((x) => mine.some((y) => overlap(x, y))))
  }
  function take(row) {
    let h = out.get(row.spot)
    if (h) return h
    const craft = airwing.craft(row.type, row.number),
      home = { x: row.at.x, z: row.at.z, heading: row.heading * D },
      folded = row.kind.endsWith('_folded') ? 1 : 0
    h = {
      row, craft, home, at: home, type: row.type, moved: false,
      fold: folded, wanted: folded, parkedFold: folded,
      engines: false, spool: 0, turns: 0, tail: 0, dome: 0,
      lights: false, taxi: false,
      values: {}, target: {},
    }
    out.set(row.spot, h)
    draw(h)
    return h
  }
  // 0 spreads, 1 folds. False: there is no room.
  function fold(h, to, open) {
    if (!to && h.fold > 0.5) {
      const at = [h.at, ...open].find((s) => room(h.type, s, h.row.spot))
      if (!at) return false
      h.at = at
      h.moved = at !== h.home
    }
    h.wanted = to
    // A rotor stops before its blades fold.
    if (to && heli(h)) h.engines = false
    draw(h)
    return true
  }
  function engines(h, on, open) {
    if (on && heli(h) && h.wanted && !fold(h, 0, open)) return false
    h.engines = on
    return true
  }
  const eased = (h) => h.spool * h.spool * (3 - 2 * h.spool)
  function draw(h, dy = h.dy || 0) {
    h.dy = dy
    h.craft.root.position.set(h.at.x, 20 + dy - h.craft.sink, h.at.z)
    h.craft.root.rotation.set(0, h.at.heading, 0)
    const f = eased(h)
    h.craft.pose(
      heli(h)
        ? { rotor_fold: h.fold, ...h.values, cone: 0.42 * f * f }
        : { wing_fold: h.fold, ...h.values },
      { turns: h.turns, tail: h.tail, dome: h.dome, sweep: (RPM[h.type] / 60 / (heli(h) ? 40 : 60)) * f },
    )
    h.craft.root.updateWorldMatrix(true, true)
    h.craft.press.level.value = deckY + dy
    h.craft.shades.stand(h.at.heading, deckY + dy)
  }
  function home(spot) {
    out.get(spot).craft.remove()
    out.delete(spot)
  }
  const near = (now, to, s) => (Math.abs(to - now) <= s ? to : now + Math.sign(to - now) * s)
  return {
    take,
    fold,
    engines,
    get: (spot) => out.get(spot),
    list: () => [...out.values()],
    release(spot) {
      if (out.has(spot)) home(spot)
    },
    clear() {
      const any = out.size > 0
      for (const spot of [...out.keys()]) home(spot)
      return any
    },
    // Returns what changed: '' nothing, 'move' a shape, 'home' one is parked again.
    // height: how far a lift has gone down at a place.
    step(dt, height) {
      let what = ''
      for (const [spot, h] of out) {
        const T = h.craft.spec,
          was = h.fold
        // Blades turn only when they are spread, and fold only when they stand.
        if (!heli(h) || !h.wanted || h.spool === 0) h.fold = near(h.fold, h.wanted, dt / T.seconds)
        let moving = h.fold !== was
        const run = h.engines && (!heli(h) || h.fold === 0) ? 1 : 0
        h.spool = near(h.spool, run, dt / (run ? T.spool : T.spool * 1.3))
        // The rotor stops with its blades where they fold: the last turn ends at a full one.
        const speed = eased(h)
        if (h.spool > 0) {
          h.turns += (speed * RPM[h.type] * dt) / 60
          h.tail += (speed * 1190 * dt) / 60
          h.dome += (h.spool * 5.5 * dt) / 60
          moving = true
        } else if (h.turns % 1) {
          const step = 0.12 * dt,
            left = Math.ceil(h.turns) - h.turns
          h.turns = left <= step ? 0 : h.turns + step
          h.tail = h.turns ? h.tail + step : 0
          moving = true
        }
        for (const k in h.target) {
          const next = near(h.values[k] || 0, h.target[k], (({ roll: 2, rudder: 2, pitch: 2 }[k] || 1) / TRAVEL[k]) * dt)
          if (next !== (h.values[k] || 0)) moving = true
          h.values[k] = next
        }
        const dy = height(h.at.x, h.at.z)
        if (moving || dy !== h.dy) {
          draw(h, dy)
          // A blurred rotor leaves the shadows as they are.
          if (h.spool < 1 || h.fold !== was) what ||= 'move'
        }
        // Nothing is left that differs from the parked aircraft.
        if (!h.open && !h.lights && !h.engines && h.spool === 0 && !h.turns && h.wanted === h.parkedFold && h.fold === h.wanted && Object.values(h.values).every((v) => !v)) {
          home(spot)
          what = 'home'
        }
      }
      return what
    },
  }
}
