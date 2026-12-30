// Bakes the straps of Crew/Web/secondary.js against every clip: how far the tip trails the body,
// and how far it has to stay out to clear the clothes. Run after a change of the motion or the mesh:
//   npm ci --prefix Ocean && node Crew/Source/straps.mjs            (OUT is Crew/Web/Crew-Straps.bin)
import { readFileSync, writeFileSync } from 'node:fs'
import { pathToFileURL } from 'node:url'
import { createRig } from '../Web/rig.js'
import { STRAPS, DROP, CHANNELS, LENGTH, SWAYS, bend, sewn } from '../Web/secondary.js'

const at = (f) => new URL('../Web/' + f, import.meta.url), G = 9.81, FINE = 4
const { min, max, hypot, atan2, sin, cos, round, abs } = Math
export async function mesh() {
  const { GLTFLoader } = await import('../../Ocean/node_modules/three/examples/jsm/loaders/GLTFLoader.js')
  const glb = readFileSync(at('Crew-C01-web.glb')), { scene } = await new GLTFLoader().parseAsync(glb.buffer.slice(glb.byteOffset, glb.byteOffset + glb.length), '')
  let m
  scene.traverse((o) => { if (o.isMesh && o.name.startsWith('Crew_Near')) m = o })
  const { position, normal, skinIndex: joint, skinWeight: share, uv1: gear } = m.geometry.attributes
  return { position, normal, joint, share, gear, index: m.geometry.index }
}
export const motion = () => ({ info: JSON.parse(readFileSync(at('Crew-Motion.json'))), bin: (() => { const b = readFileSync(at('Crew-Motion.bin')); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length) })() })

/** A point of the strap in the rest pose, with the tip turned by along and out. As in the shader of crew.js. */
export function hangs(strap, [down, away], along, out) {
  const v = [0, 1, 2].map((k) => away * strap.out[k] - (k === 1 ? down : 0)), turn = hypot(along, out)
  if (turn > 1e-6) {
    // Forward is a turn about the axis that points out, away a turn about the one that points forward.
    const side = strap.out[0] > 0 ? 1 : -1, x = [0, 1, 2].map((k) => (-along * side * strap.out[k] + out * side * strap.along[k]) / turn), a = turn * bend(hypot(down, away) / LENGTH), c = cos(a), s = sin(a),
      d = x[0] * v[0] + x[1] * v[1] + x[2] * v[2], q = [x[1] * v[2] - x[2] * v[1], x[2] * v[0] - x[0] * v[2], x[0] * v[1] - x[1] * v[0]]
    for (let k = 0; k < 3; k++) v[k] = v[k] * c + q[k] * s + x[k] * d * (1 - c)
  }
  return v.map((x, k) => x + strap.at[k])
}

/** Vertices and triangles of the vest edge and the trousers on the side of a strap. */
export function cloth(info, body, s) {
  const arm = new Set(info.bones.map((b, i) => (/arm|hand|_0\d_[lr]$|clavicle/.test(b) && !/spine/.test(b) ? i : -1))), list = [], at = new Map(), tris = []
  for (let v = 0; v < body.position.count; v++) {
    const p = [body.position.getX(v), body.position.getY(v), body.position.getZ(v)], j = [0, 1, 2, 3].map((k) => body.joint.getComponent(v, k)), w = [0, 1, 2, 3].map((k) => body.share.getComponent(v, k))
    if (body.gear.getX(v) > .5 || p[0] * s.out[0] < 0 || p[1] < .6 || p[1] > .97 || abs(p[0]) > .3 || hypot(p[0], p[2] - .02) < .1 || j.reduce((x, b, k) => x + (arm.has(b) ? w[k] : 0), 0) > .3) continue
    at.set(v, list.length)
    list.push({ p, n: [body.normal.getX(v), body.normal.getY(v), body.normal.getZ(v)], j, w })
  }
  for (let i = 0; i < body.index.count; i += 3) { const t = [0, 1, 2].map((k) => at.get(body.index.getX(i + k))); if (t.every((x) => x != null)) tris.push(t) }
  return { list, tris }
}
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
/** Height of a point over the cloth, less than 0 inside, and Infinity where none is within 5 cm. x, n: posed vertices. */
export function above(p, { tris }, x, n) {
  let best = .0025, high = Infinity
  for (const [i, j, k] of tris) {
    const a = x[i], ap = sub(p, a)
    if (dot(ap, ap) > .015) continue
    // Closest point of the triangle, after Ericson.
    const ab = sub(x[j], a), ac = sub(x[k], a), d1 = dot(ab, ap), d2 = dot(ac, ap), bp = sub(p, x[j]), d3 = dot(ab, bp), d4 = dot(ac, bp), cp = sub(p, x[k]), d5 = dot(ab, cp), d6 = dot(ac, cp),
      va = d3 * d6 - d5 * d4, vb = d5 * d2 - d1 * d6, vc = d1 * d4 - d3 * d2
    let v = 0, w = 0
    if (d1 <= 0 && d2 <= 0) v = w = 0
    else if (d3 >= 0 && d4 <= d3) v = 1
    else if (d6 >= 0 && d5 <= d6) w = 1
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3)
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6)
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) (w = (d4 - d3) / (d4 - d3 + d5 - d6)), (v = 1 - w)
    else { const m = 1 / (va + vb + vc); v = vb * m; w = vc * m }
    const q = [0, 1, 2].map((m) => p[m] - a[m] - v * ab[m] - w * ac[m]), r = dot(q, q)
    if (r < best) (best = r), (high = Math.sign(dot(q, [0, 1, 2].map((m) => n[i][m] + v * (n[j][m] - n[i][m]) + w * (n[k][m] - n[i][m])))) * Math.sqrt(r))
  }
  return high
}

/** only: the names of some clips, all by default. */
export function bake(info, bin, body, only = Object.keys(info.clips)) {
  const rig = createRig(info, bin, 1), ROW = CHANNELS * STRAPS.length, out = new Int16Array(info.frames * ROW)
  rig.bindSoles({ attributes: body })
  const skin = (joints, weights, p, w = 1) => {
    const r = [0, 0, 0]
    for (let i = 0; i < 4; i++) {
      const o = joints[i] * 12, s = weights[i]
      if (s) for (let k = 0; k < 3; k++) r[k] += s * (rig.out[o + k * 4] * p[0] + rig.out[o + k * 4 + 1] * p[1] + rig.out[o + k * 4 + 2] * p[2] + w * rig.out[o + k * 4 + 3])
    }
    return r
  }
  const sew = STRAPS.map((s) => sewn(body, s.at))
  // The clothes that a strap can touch below its seam: the trousers of that side, not the sleeves.
  const near = STRAPS.map((s) => cloth(info, body, s))
  for (const clip of only) {
    const c = info.clips[clip]
    STRAPS.forEach((s, k) => {
      const { joints, weights } = sew[k], n = c.frames, dt = 1 / info.fps, place = [], frame = [], least = SWAYS.map(() => [])
      for (let f = 0; f < n; f++) {
        rig.solve(0, { clip, time: f * dt })
        place.push(skin(joints, weights, s.at))
        frame.push([[0, -1, 0], s.along, s.out].map((d) => { const v = skin(joints, weights, d, 0), l = hypot(...v); return v.map((x) => x / l) }))
        // The smallest turn away from the body that leaves 5 mm of air under every point. Every other
        // frame is enough.
        if (f % 2 && f < n - 1) { least.forEach((l) => l.push(null)); continue }
        const x = near[k].list.map((q) => skin(q.j, q.w, q.p)), nn = near[k].list.map((q) => skin(q.j, q.w, q.n, 0))
        SWAYS.forEach((sway, m) => {
          const free = (o) => DROP.slice(2).every((row, r) => (r + 1) % 2 || above(skin(joints, weights, hangs(s, row, sway, o)), near[k], x, nn) > .005)
          let o = 0
          while (o < 1.3 && !free(o)) o += .04
          least[m].push(o)
        })
      }
      for (const l of least) l.forEach((x, f) => { if (x == null) l[f] = max(l[f - 1], l[f + 1]) })
      const i = (f) => c.once ? min(max(f, 0), n - 1) : ((f % n) + n) % n
      // Clear from a little before to a little after, without corners.
      const round7 = [-3, -2, -1, 0, 1, 2, 3], free = least.map((l) => l.map((_, f) => max(...round7.map((d) => l[i(f + d)])))).map((w) => w.map((_, f) => round7.reduce((x, d) => x + w[i(f + d)] / 7, 0))), soft = free[2]
      // A damped pendulum, hung where the cloth is and pulled by gravity and by the way that place moves.
      const pull = place.map((p, f) => {
        const a = [0, 1, 2].map((x) => (place[i(f + 2)][x] - 2 * p[x] + place[i(f - 2)][x]) / (4 * dt * dt)), l = hypot(...a), cap = l > 14 ? 14 / l : 1,
          g = a.map((x, y) => (y === 1 ? -G : 0) - x * cap), [d, al, ou] = frame[f].map((v) => v[0] * g[0] + v[1] * g[1] + v[2] * g[2])
        const down = max(2.5, d)
        return [atan2(al, down), atan2(ou, down)]
      })
      const x = [pull[0][0], pull[0][1]], v = [0, 0], W = 9.6, Z = .24, h = dt / FINE
      for (let pass = c.once ? 3 : 0; pass < 4; pass++) for (let f = 0; f < n; f++) {
        if (pass === 3) {
          const row = (c.start + f) * ROW + k * CHANNELS
          out[row] = round(max(-1.4, min(1.4, x[0])) * 8192)
          out[row + 1] = round(max(-1.4, min(1.4, x[1])) * 8192)
          free.forEach((l, m) => { out[row + 2 + m] = round(l[f] * 8192) })
        }
        for (let q = 0; q < FINE; q++) for (let m = 0; m < 2; m++) {
          const to = pull[f][m] + (pull[i(f + 1)][m] - pull[f][m]) * (q / FINE)
          v[m] += h * (W * W * (to - x[m]) - 2 * Z * W * v[m])
          x[m] += h * v[m]
          // The body stops it on the way in.
          if (m && x[1] < soft[f] - .15) (x[1] = soft[f] - .15), (v[1] = max(0, v[1]))
        }
      }
    })
  }
  return out
}
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const ROW = CHANNELS * STRAPS.length, { info, bin } = motion(), out = bake(info, bin, await mesh())
  writeFileSync(process.argv[2] || at('Crew-Straps.bin'), Buffer.from(out.buffer))
  for (const [k, c] of Object.entries(info.clips)) { const r = (m) => { let a = 9, b = -9; for (let f = 0; f < c.frames; f++) { const x = out[(c.start + f) * ROW + m] / 8192 * 57.3; a = min(a, x); b = max(b, x) } return `${a.toFixed(0)}..${b.toFixed(0)}` }; console.log(k.padEnd(9), ...STRAPS.flatMap((_, q) => [q ? '| right' : 'left', ...Array.from({ length: CHANNELS }, (_, m) => r(q * CHANNELS + m))])) }
}
