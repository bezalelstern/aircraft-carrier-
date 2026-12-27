// The existing sunset is the reference. Keep a single sun for the light,
// water, analytic sky, reflections and shadows. Elevation is in degrees.
export const exposureStops = Object.freeze({
  wheel: .22, signal: .18, gear: .12, burner: -.28,
  salute: .10, officer: .14, stroke: -.24, ship: -.12,
})
export function elevation(value) {
  return Number.isFinite(value) ? Math.max(2, Math.min(6, value)) : 3.5
}
export function setSun(direction, degrees) {
  const a = elevation(degrees) * Math.PI / 180
  const k = Math.cos(a) / Math.hypot(direction.x, direction.z)
  direction.set(direction.x * k, Math.sin(a), direction.z * k)
}
export function sunWeight(storm) {
  const u = Math.max(0, Math.min(1, (storm - .14) / .75))
  return 1 - u * u * (3 - 2 * u)
}
export function light(scene, sun, weight) {
  // PCF softness follows the same visibility curve as the direct light.
  sun.shadow.radius = 1 + 1.35 * weight
  if (weight <= 0) return
  sun.color.lerp({r:1, g:.455, b:.158}, .74 * weight)
  sun.intensity *= 1 + .24 * weight
  scene.environmentIntensity *= 1 - .12 * weight
  scene.fog.color.lerp({r:.86, g:.423, b:.167}, .61 * weight)
}
export function goldenShot(s, storm, stops = 0) {
  const w = sunWeight(storm)
  const u = Math.min(1, Math.max(0, ((s.viewDistance ?? 0) - 60) / 100))
  const wide = s.id === 'ship' ? 1 : u*u*(3 - 2*u)
  const byRange = (a, b) => a + (b - a) * wide
  const mix = (a, b) => a + (b - a) * w
  const ev = Math.max(-1, Math.min(1, stops)) + w * (exposureStops[s.id] ?? 0)
  // Use scene depth and the original ray march for atmospheric perspective.
  return { ...s, fill: mix(1, .84), sun: mix(1, 1.13),
    glow: [1.56, .805, .3], flare: byRange(.78, .43) * w,
    haze: [w * byRange(.00048, .000083), w * byRange(.0048, .00029), 3.25, byRange(195, 420)],
    grade: { ...s.grade, exposure: 1.08 * 2 ** ev, contrast: mix(1.03, 1.17),
      gold: .45*w, keep: .69, vignette: .15, bloom: mix(.6, .93), grain: .009 } }
}
