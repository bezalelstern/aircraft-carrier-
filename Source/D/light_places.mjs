// Puts every lamp of Ford/Data/Lights.json on something: the deck, the edge of the deck, a
// lift, or a bracket on the hull, the mast or the island. Until round I65 the table held bare
// points, and some hung over the sea, in the stern opening or in front of the mast.
//
//   node Source/D/light_places.mjs [ship.glb]      (after npm ci --prefix Ocean)
//
// Run it after Source/D/ship_lights.py. Running it twice changes nothing. It reads the web
// model of the ship named in config/versions.json and writes for each group
//   fit    flush (let into the deck), edge (low lamp on the deck edge), bracket, or own (the
//          model has the lamp head)
//   up     normal of the surface under each lamp, only for groups on the sloping ramp
//   rides  the lift that carries a lamp: index -> node
//   feet   where the bracket of each lamp meets the ship
import fs from 'node:fs'
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'
import path from 'node:path'

const root = fileURLToPath(new URL('../../', import.meta.url)),
  need = createRequire(path.join(root, 'Ocean/package.json')),
  load = (name) => import(pathToFileURL(need.resolve(name)))
const T = await import(pathToFileURL(path.join(root, 'Ocean/node_modules/three/build/three.module.js')))
const { GLTFLoader } = await load('three/addons/loaders/GLTFLoader.js')
const { MeshoptDecoder } = await load('meshoptimizer/decoder')

const version = JSON.parse(fs.readFileSync(root + 'config/versions.json')).ship,
  file = process.argv[2] || root + `Web/Ford-${version}-web.glb`,
  data = root + 'Ford/Data/Lights.json',
  table = JSON.parse(fs.readFileSync(data)),
  R = (v, n = 2) => v.map((x) => +x.toFixed(n) + 0)

// ---- the ship, without her textures
globalThis.self = globalThis
const bytes = fs.readFileSync(file)
const { scene } = await new GLTFLoader()
  .register((parser) => {
    parser.loadTexture = () => Promise.resolve(new T.Texture())
    return { name: 'NO_IMAGES' }
  })
  .setMeshoptDecoder(MeshoptDecoder)
  .parseAsync(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength), '')
scene.updateMatrixWorld(true)
const all = []
scene.traverse((o) => {
  if (!o.isMesh) return
  o.material.side = T.DoubleSide
  o.part = /^CVN/.test(o.parent.name) ? o.name : o.parent.name
  all.push(o)
})
const firm = all.filter((o) => /^(FlightDeck|Lift_)/.test(o.part)),
  solid = all.filter((o) => !/^(SafetyNets|TieDowns|Wire_|Whip|Radar)/.test(o.part)),
  ray = new T.Raycaster()
function hit(list, from, way, far) {
  ray.set(new T.Vector3(...from), new T.Vector3(...way).normalize())
  ray.far = far
  const h = ray.intersectObjects(list, false)[0]
  if (!h) return null
  const n = h.face.normal.clone().transformDirection(h.object.matrixWorld)
  if (n.dot(ray.ray.direction) > 0) n.negate()
  return { p: h.point.toArray(), n: n.toArray(), part: h.object.part, d: h.distance }
}
// Looking straight down happens thousands of times: triangles sorted into squares of 2 m.
const squares = new Map(),
  square = (x, z) => Math.floor(x / 2) * 1000 + Math.floor(z / 2)
for (const o of solid) {
  const { position } = o.geometry.attributes,
    { index } = o.geometry,
    P = Array.from({ length: position.count }, (_, i) => new T.Vector3().fromBufferAttribute(position, i).applyMatrix4(o.matrixWorld))
  for (let i = 0; i < index.count; i += 3) {
    const t = [0, 1, 2].map((k) => P[index.getX(i + k)]),
      span = (k) => [Math.min(...t.map((v) => v[k])), Math.max(...t.map((v) => v[k]))],
      [low, high] = span('y')
    if (high < 19 || low > 22) continue
    const area = (t[1].x - t[0].x) * (t[2].z - t[0].z) - (t[2].x - t[0].x) * (t[1].z - t[0].z)
    if (Math.abs(area) < 1e-7) continue
    const n = new T.Vector3().crossVectors(t[1].clone().sub(t[0]), t[2].clone().sub(t[0])).normalize()
    if (n.y < 0) n.negate()
    const row = { t, area, n: n.toArray(), part: o.part, firm: firm.includes(o) },
      [x0, x1] = span('x'),
      [z0, z1] = span('z')
    for (let x = Math.floor(x0 / 2); x <= x1 / 2; x++)
      for (let z = Math.floor(z0 / 2); z <= z1 / 2; z++) {
        const key = x * 1000 + z
        squares.has(key) ? squares.get(key).push(row) : squares.set(key, [row])
      }
  }
}
function down(x, z, any = false) {
  let best = null
  for (const row of squares.get(square(x, z)) || []) {
    if (!any && !row.firm) continue
    const [a, b, c] = row.t,
      u = ((x - a.x) * (c.z - a.z) - (c.x - a.x) * (z - a.z)) / row.area,
      v = ((b.x - a.x) * (z - a.z) - (x - a.x) * (b.z - a.z)) / row.area
    if (u < 0 || v < 0 || u + v > 1) continue
    const y = a.y + u * (b.y - a.y) + v * (c.y - a.y)
    if (y < 22 && y > 19 && (!best || y > best.p[1])) best = { p: [x, y, z], n: row.n, part: row.part }
  }
  return best
}
const group = (id) => table.groups.find((g) => g.id === id)

// ---- lamps let into the deck
const LENS = 0.03 // height of the glass above the deck
for (const id of ['landing_center', 'landing_edge', 'landing_ramp', 'deck_status']) {
  const g = group(id),
    up = []
  g.lights = g.lights.map(([x, , z]) => {
    // Two lamps of the foul line stood inside the covers of the arresting gear: go round them.
    let best = null
    for (let r = 0; r < 3 && !best; r += 0.25)
      for (const s of r ? [1, -1] : [1]) {
        const h = down(x + s * r, z - s * r * 0.16, true)
        if (h && h.p[1] < 20.06 && /^FlightDeck/.test(h.part)) {
          best = h
          break
        }
      }
    if (!best) throw Error(`${id}: no deck under ${x}, ${z}`)
    up.push(R(best.n, 3))
    return R([best.p[0], best.p[1] + LENS, best.p[2]])
  })
  g.fit = 'flush'
  if (up.some((n) => n[1] < 0.999)) g.up = up
  else delete g.up
}

// ---- lamps on the edge of the deck: the nearest place where there is a deck
{
  const g = group('deck_edge'),
    up = [],
    taken = []
  g.rides = {}
  g.lights = g.lights.map(([x, , z], i) => {
    let best = null
    for (let r = 0; r < 22 && !best; r += 0.1)
      for (let k = 0; k < (r ? 32 : 1) && !best; k++) {
        const a = (k * Math.PI) / 16,
          h = down(x + Math.cos(a) * r, z + Math.sin(a) * r, true)
        if (!h || h.p[1] < 19.9 || h.p[1] > 20.05 || !/^(FlightDeck|Lift_)/.test(h.part)) continue
        if (taken.some((q) => Math.hypot(q[0] - h.p[0], q[2] - h.p[2]) < 5)) continue
        // A hand's breadth of deck all around, so that no foot hangs over.
        if ([0, 1, 2, 3].every((q) => {
          const e = down(h.p[0] + Math.cos((q * Math.PI) / 2) * 0.14, h.p[2] + Math.sin((q * Math.PI) / 2) * 0.14)
          return e && Math.abs(e.p[1] - h.p[1]) < 0.08
        })) best = h
      }
    if (!best) throw Error(`deck_edge: no deck near ${x}, ${z}`)
    taken.push(best.p)
    if (/^Lift_/.test(best.part)) g.rides[i] = best.part
    up.push(R(best.n, 3))
    return R([best.p[0], best.p[1] + 0.12, best.p[2]])
  })
  g.fit = 'edge'
  if (up.some((n) => n[1] < 0.999)) g.up = up
  else delete g.up
}

// ---- lamps on brackets: a ray finds the place on the ship, the lamp stays close to it.
// way: from the lamp to the ship. keep: longest bracket. from: another place for the lamp.
// foot: where to look from, if not from the lamp.
function bracket(id, rows) {
  const g = group(id)
  g.fit = 'bracket'
  g.feet = []
  g.lights = g.lights.map((p, i) => {
    const { way, keep, from = p, foot = from } = rows[i] || rows[0],
      h = hit(solid, foot, way, 12)
    if (!h) throw Error(`${id} ${i}: nothing to hold on to`)
    g.feet.push(R(h.p))
    if (h.d <= keep + 0.011) return R(from)
    const d = new T.Vector3(...way).normalize()
    return R(h.p.map((x, k) => x - d.getComponent(k) * keep))
  })
}
const at = (id, i) => group(id).lights[i]
// The masthead light keeps its 31.57 m to starboard, which is the rule. Its place along the ship is free.
bracket('masthead', [{ way: [0, -1, 0], keep: 1, from: [79.5, 49.2, 31.57], foot: [79.5, 49.2, 31.33] }])
bracket('side_port', [{ way: [0, 0, 1], keep: 0.3 }])
bracket('side_starboard', [{ way: [0, 0, -1], keep: 0.3 }])
bracket('stern', [{ way: [1, 0, 0], keep: 0.3 }])
bracket('mast_red', [{ way: [0, 1, 0], keep: 0.25, from: [77.4, 53.15, 28.3] }])
bracket('island_status', [0, 1, 2].map((i) => ({ way: [0, 1, 0], keep: 0.12, from: [i ? at('island_status', i)[0] : 87.51, 32.8, i ? at('island_status', i)[2] : 20.51] })))
bracket('wall_lamps', [
  { way: [-1, 0, 0], keep: 0.35 },
  { way: [0, 1, 0], keep: 0.35, from: [86.4, 27.2, 33.2] },
  { way: [0, 1, 0], keep: 0.35, from: [85.1, 27.2, 20.7] },
  { way: [0, 1, 0], keep: 0.35, from: [84.9, 27.1, 20.05] },
  { way: [0, 1, 0], keep: 0.35 },
])

// ---- the drop line: a steel ladder down the stern carries the lamps, see Ocean/fittings.js
{
  const g = group('drop_line')
  g.lights = g.lights.map(([, y, z]) => [2.97, y, z])
  g.fit = 'ladder'
}
for (const id of ['flood_amber', 'flood_blue']) group(id).fit = 'own'

// ---- the landing aid. Its lamps follow Ocean/landing-aid.js, which builds it.
{
  const { lamps } = await import(pathToFileURL(path.join(root, 'Ocean/landing-aid-plan.js')))
  const put = (id, color, evidence, size, note) => {
    let g = group(id)
    if (!g) {
      g = { id, color, evidence, lights: [], size, facing: [-1, 0.06, 0], arc: 0.25 }
      table.groups.splice(table.groups.findIndex((x) => x.id === 'lens_waveoff') + 1, 0, g)
    }
    Object.assign(g, { evidence, size, note, fit: 'aid', lights: lamps[id].map((p) => R(p)) })
  }
  put('lens_datum', 'green', 'document', 0.4, 'Ten lamps on each side. A Navy training manual gives the number, the side is deduced')
  put('lens_ball', 'amber', 'document', 0.6, 'One of twelve cells, 1.7 degrees in all. The viewer moves it for each eye')
  put('lens_waveoff', 'red', 'document', 0.6, 'Only during a wave-off. In columns beside the lens. The number is an estimate')
  put('lens_cut', 'green', 'document', 0.5, 'Four above the lens. The landing officer asks for power with them')
}

const text = JSON.stringify({ ...table, placed: path.basename(file) }).replaceAll('{"id"', '\n{"id"')
fs.writeFileSync(data, text + '\n')
for (const g of table.groups) console.log(g.id, g.fit, g.lights.length, JSON.stringify(g.lights.slice(0, 2)), g.feet ? JSON.stringify(g.feet) : '', g.rides ? JSON.stringify(g.rides) : '')
