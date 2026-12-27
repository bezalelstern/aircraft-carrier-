const THUNDER_GAIN = 10 ** (2 / 20) // +2 dB for crack and roll
// The sky gives a bearing and brightness, but no range. Estimate metres by flash ID.
export function distance(id) {
  return 700 + ((id * 1583 + 113) % 3301 + 3301) % 3301
}

export function thunderSound(world) {
  const waiting = [], active = new Set()
  let last, lastLive, old = 0, seen
  function quiet() {
    for (const cancel of active) cancel()
    waiting.length = 0
    active.clear()
    last = lastLive = seen = undefined
    old = 0
  }
  function frame(s, at) {
    const { skyTime: t, flash, live } = s
    const cut = s.jump || t < last || t - last > s.dt + .02 ||
      (live && (live.t < lastLive || live.t - lastLive > s.dt + .02))
    if (!s.lightning || s.paused || s.rate > 4 || s.storm <= .36 || !Number.isFinite(t)) return quiet()
    if (cut) quiet()
    const id = 2 * Math.floor(t / 13.8) + (t % 13.8 >= 8 ? 1 : 0)
    if (last != null && flash > old && flash >= .001 && seen !== id) {
      const metres = distance(id)
      waiting.push({ id, metres, due: at + metres / 343 })
      seen = id
    }
    if (last == null && flash >= .001) seen = id
    old = flash
    last = t
    lastLive = live?.t
    for (let i = waiting.length - 1; i >= 0; i--) {
      const { id, metres, due } = waiting[i]
      if (at < due) continue
      waiting.splice(i, 1)
      if (active.size >= 2 || at - due > .3) continue
      const near = Math.max(0, (2000 - metres) / 1300)
      const variant = ((id % 4) + 4) % 4
      const parts = [['roll' + variant, 1, .85 + .046 * variant]]
      if (near) parts.push(['crack', .77 * near, .87 + .07 * variant])
      // Delay already elapsed. Zero distance avoids a second propagation delay.
      const w = { dist: 0, muffle: (.016 + .45 * near) * (s.inside ? .28 : 1), pan: id % 2 ? .39 : -.52 }
      world.hit(parts, w, (s.inside ? 1 : THUNDER_GAIN) * (.15 + .14 * near), at, { send: .08, group: active })
    }
  }
  return { frame, quiet }
}
