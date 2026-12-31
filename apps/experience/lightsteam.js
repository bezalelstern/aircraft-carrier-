// Visual only. Light uses the measured shuttle travel, not the aircraft exhaust.
// Sample in metres along the slot so a fast stroke, slow motion and a paused
// film frame all have the same density. See STEAM.md for the photo references.
const { sin, cos, exp, min, max, floor } = Math
const fade = (v) => {
  const x = min(1, max(0, v))
  return x * x * (3 - 2 * x)
}
function noise(i) {
  let x = Math.imul(i ^ (i >>> 16), 0x45d9f3b)
  x = Math.imul(x ^ (x >>> 16), 0x45d9f3b)
  return ((x ^ (x >>> 16)) >>> 0) / 4294967296
}

// Interpolate when the moving seal first exposed each patch. Cache once per
// solved takeoff, including the propeller aircraft with its deflector down.
function crossings(run, patches) {
  const s = run.shut
  let j = 1
  for (const p of patches) {
    while (j < s.length && s[j] < p.u) j++
    p.time = j === s.length ? Infinity : (j - 1 + (p.u - s[j - 1]) / (s[j] - s[j - 1])) / 60
  }
}

export function lightSteam(tracks, small, put) {
  const count = small ? 100 : 248, wisps = small ? 22 : 48, pool = small ? 48 : 128
  const rails = tracks.map((k) => ({
    k,
    patches: Array.from({ length: count }, (_, i) => ({
      u: (i + 0.15 + 0.7 * noise(i + k.n * 500)) * k.long / count,
    })),
  }))
  let clock = 0
  function clear() {
    for (const r of rails) {
      r.last = r.k.s.value
      r.run = null
      for (const p of r.patches) p.at = -Infinity
    }
  }
  clear()
  function draw(dt, wind, storm, shot) {
    clock += dt
    for (const r of rails) {
      const { k, patches } = r, v = k.s.value, active = shot?.cat === k.n,
        run = active ? shot.run : null, t = active ? shot.time : clock
      if (run && run !== r.run) crossings(run, patches)
      r.run = run
      const moved = v - r.last, air = run?.sum.wind ?? wind,
        load = run ? fade((t + 1.8) / 4) * (0.34 + 0.66 * fade((t - 2) / 3)) *
          (1 - fade((t - run.sum.t0) / 1.65)) : k.jbd.value / k.jbd.max * (1 - fade(v / 8)),
        density = (small ? 1.55 : 1) * (1 - 0.35 * storm)

      // Young condensate hugs the plate. Eddies carry older edges up,
      // then aft in the deck wind. The launch impulse has no forward jet.
      function curl(u, age, key, width, rise, opacity, life) {
        const f = age / life
        if (f <= 0 || f >= 1 || opacity < 0.006) return
        const seed = noise(key + k.n * 4096), phase = seed * 6.283,
          lift = 1 - exp(-age * 1.65), wave = u * 0.93 + age * 2.1 + k.n,
          roll = sin(wave + phase * 0.55), spread = width * lift,
          h = max(0.04, rise * lift * (0.78 + 0.36 * roll + 0.4 * seed) + age * 0.12),
          aft = air * age * (0.036 + 0.072 * h) * lift,
          side = spread * (0.42 * sin(phase) + 0.38 * cos(wave) + 0.28 * sin(u * 0.36 - age)),
          size = width * (0.52 + 0.85 * lift + 0.23 * age) * (0.82 + seed * 0.38),
          alpha = density * opacity * fade(age / 0.09) * (1 - fade(f)) * (0.72 + 0.48 * seed)
        put(k.x + k.dx * u - k.dz * side - aft, h, k.z + k.dz * u + k.dx * side,
          size, min(0.92, alpha), phase + age * (seed - 0.5) * 1.6, f, seed)
      }
      // Thin intermittent leaks. The pressure builds locally near the launch
      // bar, with a few plumes farther along the rail, not a fog on all four.
      for (let i = 0; i < wisps; i++) {
        const u = (i + noise(120 + i)) * k.long / wisps, time = t / 2.35 + noise(i + 290)
        curl(u, (time - floor(time)) * 2.35, i, 0.92, 0.51,
          (0.06 + load * 0.38) * (0.62 + 0.38 * sin(u + t * 1.5)), 2.35)
      }
      for (let i = 0; load > 0 && i < pool; i++) {
        const j = i + 530, u = i % 3 ? -1.5 + 23 * noise(j) ** 3 : 3 + 8 * noise(j), time = t / 3.1 + noise(j + 120),
          pulse = 0.75 + 0.25 * sin(t * 3.1 + u * 0.72)
        // Keep a low, gusting skirt connected to the slot under the taller curls.
        if (i % 4 === 1)
          curl(u * 0.55, (time - floor(time)) * 1.5, j, 1.75, 0.39, load * pulse * 0.88, 1.5)
        else
          curl(u, (time - floor(time)) * 3.1, j, 1.87, 1.42 + 0.95 * fade(u / 4), load * pulse * 0.82, 3.1)
      }
      for (let i = 0; i < patches.length; i++) {
        const p = patches[i], u = p.u
        // For manual shots record actual crossing times, ignoring resets and
        // returns. Preserve residual vapour when a live flight stops being followed.
        if (run) p.at = p.time > t ? -Infinity : clock + (p.time - t)
        else if (moved > 0 && moved <= dt * 125 && u > r.last && u <= v)
          p.at = clock - dt * (v - u) / moved
        const age = run ? t - p.time : clock - p.at
        if (age < 0 || age > 9) continue
        const strength = 0.75 + 0.21 * sin(u * 1.56) + 0.18 * cos(u * 0.62 + k.n),
          end = fade((u - k.s.power + 4) / 5)
        curl(u, age, i + 900, 1.58 + 0.54 * end, 1.18 + 0.52 * end, strength * 0.98, 3.8)
        // Successive small vents stay anchored as the first sheet is blown away.
        if (i % 2 === 0) {
          const a = age * 0.5 + noise(i + 1300)
          curl(u, (a - floor(a)) * 2, i + 1300, 1.36, 0.48,
            strength * 0.96 * fade(age / 0.32) * exp(-age / 3.1), 2)
        }
      }
      r.last = v
    }
  }
  return { draw, clear }
}
