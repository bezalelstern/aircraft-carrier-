// The parked C1 and C2 aircraft ride this platform through the existing height override.
// Evaluate from absolute film time so a scrub or shutter sample needs no previous frame.
export function deckStage(app) {
  const id = 'lift_port_aft'
  let saved = null
  return (shot, t) => {
    if (!shot?.platform && saved === null) return
    const part = app.machinery.parts[id]
    if (shot?.platform) {
      if (saved === null) saved = part.value
      const k = Math.min(1, Math.max(0, (t - shot.start) / shot.platform))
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
