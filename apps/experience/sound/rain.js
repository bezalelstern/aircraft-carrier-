const RAIN_GAIN = 10 ** (-1.5 / 20) // -1.5 dB outside only
// Same smoothstep as Ocean/weather.js. The listener sits inside the rain.
export function rainSound(world) {
  const sides = [-1, 1].map(() => world.voice([
    ['deck', 'steel'], ['sea', 'waterRain'], ['near', 'drops'],
    ['glass', 'drops', ['lowpass', 1800]], ['wash', 'steel', ['lowpass', 1500]],
  ]))
  return (s, at) => {
    const x = Math.max(0, Math.min(1, (s.storm - .28) / .72))
    const amount = s.paused || s.rate > 4 ? 0 : x * x * (3 - 2 * x)
    const edge = Math.max(0, Math.min(1, (Math.abs(s.cam.z) - 10) / 25))
    const cabin = s.inside
    sides.forEach((v, i) => {
      const k = i ? 1 : -1
      const w = { dist: 0, pan: .72 * k, muffle: 1, cut: s.cut || !amount }
      v.set(amount * (cabin ? 1 : RAIN_GAIN), w, {
        deck: [cabin ? 0 : .57 - .21 * edge, .91 + k * .042],
        sea: [cabin ? 0 : .44 + .28 * edge, 1 + k * .026],
        near: [cabin ? 0 : .68 * amount, .94 + k * .086],
        glass: [cabin ? 2.8 : 0, .94 + k * .045],
        wash: [cabin ? .95 : 0, .77 + k * .036],
      }, at)
    })
  }
}
