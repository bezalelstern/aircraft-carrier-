// The parked C1 and C2 aircraft ride this platform through the existing height override.
// Evaluate from absolute film time so a scrub or shutter sample needs no previous frame.
export function deckStage(app) {
  const id = 'lift_port_aft'
  let saved = null
  const shields = ['deflector_3', 'deflector_4']
  let before = null
  return (shot, t) => {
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
