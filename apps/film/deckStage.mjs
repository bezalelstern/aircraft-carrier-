// The parked C1 and C2 aircraft ride this platform through the existing height override.
// Evaluate from absolute film time so a scrub or shutter sample needs no previous frame.
export function deckStage(app) {
  const id = 'lift_port_aft'
  let saved = null
  const shields = ['deflector_3', 'deflector_4']
  let before = null
  // Keep one pair per player. Each jet has its own rig and paint.
  let pair, marks, shuttles
  function waist(cue, t) {
    if (!cue) {
      if (marks) {
        for (const jet of pair) jet.root.visible = false
        for (const { point, x, z, at } of marks)
          if (point.x === x && point.z === z) point.copy(at)
        for (const [key, value] of shuttles) app.machinery.set(key, value)
        marks = null
        app.shadows.redraw()
      }
      return
    }
    pair ??= cue.map(({ number }) => {
      const jet = app.jet.double()
      jet.number(number)
      return jet
    })
    const crew = app.people.state().people, points = app.people.places()
    if (!marks) {
      marks = []
      shuttles = cue.map(({ cat }) => {
        const key = 'shuttle_' + cat
        return [key, app.machinery.parts[key].value]
      })
    }
    // Freeze the regular pre-launch tension pose. Only the flight surfaces move.
    const run = app.flight.solve('launch')
    const seat = (key) => app.flight.sample(run, key, 7)
    const controls = app.flight.controls(run, 7, true)
    const x = seat('x'), off = seat('y')
    cue.forEach(({ cat, delay, posts }, i) => {
      const { p, a } = app.flight.catapults[cat]
      const jet = pair[i]
      jet.root.visible = true
      app.machinery.set(shuttles[i][0], seat('shut'))
      jet.root.position.set(p.x + x * Math.cos(a) - off * Math.sin(a),
        p.y + 20.02 + seat('z'), p.z - x * Math.sin(a) - off * Math.cos(a))
      jet.root.rotation.set(0, a + seat('yaw'), seat('th'))
      const sweep = (offset) => {
        const u = Math.min(1, Math.max(0, (t - delay - offset) / 2.65))
        return Math.sin(2 * Math.PI * u) * Math.sin(Math.PI * u)
      }
      jet.pose({ ...controls, pitch: controls.pitch + .48 * sweep(0), roll: .76 * sweep(.22), rudder: .94 * sweep(.41) })
      for (const [role, x, z] of posts) {
        const point = points[crew.findIndex(person => person.key === role)]
        if (!point) continue
        if (!marks.some(m => m.point === point)) marks.push({ point, x, z, at: point.clone() })
        point.x = x
        point.z = z
      }
    })
    app.shadows.redraw()
  }
  // Follow a shared S bend in ship coordinates. Integrate wheel travel from
  // distance along the lane so cuts, scrubbing and shutter jitter agree.
  let convoy
  function taxi(clock) {
    if (clock == null) {
      if (convoy?.[0].root.visible) {
        for (const jet of convoy) jet.root.visible = false
        app.shadows.redraw()
      }
      return
    }
    convoy ??= ['242', '243'].map(number => {
      const jet = app.jet.double()
      jet.number(number)
      return jet
    })
    convoy.forEach((jet, index) => {
      const distance = 3 * clock - 30 * index
      const phase = distance / 10
      const slope = -.6 * Math.sin(phase)
      const curvature = -.06 * Math.cos(phase) / (1 + slope * slope) ** 1.5
      let travel = 0
      for (let i = 0; i < 96; i++) {
        travel += Math.hypot(1, .6 * Math.sin(phase * (i + .5) / 96))
      }
      jet.root.visible = true
      jet.root.position.set(82 + distance, 20.02, -5 + 6 * Math.cos(phase))
      jet.root.rotation.set(0, -Math.atan(slope), 0)
      jet.pose({ gear: 0, main_compress: .8, nose_compress: .8, wing_fold: 1,
        rudder: -curvature * 5, roll_m: 33 + distance * travel / 96 })
    })
    app.shadows.redraw()
  }
  return (shot, t) => {
    taxi(shot?.taxiClock == null ? null : shot.taxiClock + (t - shot.start) / shot.rate)
    waist(shot?.waist, t - (shot?.start ?? 0))
    if (shot?.shields) {
      before ??= shields.map(key => app.machinery.parts[key].value)
      shields.forEach((key, i) => {
        const part = app.machinery.parts[key]
        const u = Math.max(0, Math.min(1, (t - shot.start - shot.shields[i]) / part.duration))
        app.machinery.set(key, part.max * u * u * (3 - 2 * u))
      })
    } else if (before) {
      shields.forEach((key, i) => app.machinery.set(key, before[i]))
      before = null
    }
    if (!shot?.platform && saved === null) return
    const part = app.machinery.parts[id]
    if (shot?.platform) {
      if (saved === null) saved = part.value
      const from = shot.platformFrom ?? 0
      const k = from + (1 - from) * Math.min(1, Math.max(0, (t - shot.start) / shot.platform))
      app.machinery.set(id, part.max * (1 - k * k * (3 - 2 * k)))
    } else {
      app.machinery.set(id, saved)
      saved = null
    }
    app.tractors.ride(app.height)
    app.overrides()
    app.dirtyRiders = false
  }
}
