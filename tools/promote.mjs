// Point config/versions.json at the newest complete model exports.
//   node tools/promote.mjs           update the file
//   node tools/promote.mjs --check   report only
// It only moves forward, and leaves layout and standaloneSimulation alone.
import fs from 'node:fs'

const root = new URL('../', import.meta.url)
const at = (p) => new URL(p, root)

// The first file of a family carries the round ID. The others must exist too.
const families = {
  ship: ['Web', (id) => `Ford-${id}-web.glb`],
  equipment: ['Web', (id) => `Ford-Equipment-${id}-web.glb`],
  aircraft: [
    'Aircraft/F18F/Web',
    (id) => `F18F-${id}-web.glb`,
    (id) => `F18F-${id}-Layout-web.glb`,
  ],
  // Then the rigged E-2D and MH-60, without their own textures.
  airwing: [
    'Aircraft/AirWing/Web',
    (id) => `AirWing-${id}-web.glb`,
    ...['E2D', 'MH60R', 'MH60S'].map((type) => (id) => `${type}-${id}-Geometry-web.glb`),
  ],
}

// A truncated export or a Git LFS pointer must not be promoted.
function whole(path) {
  if (!fs.existsSync(at(path))) return false
  const size = fs.statSync(at(path)).size
  if (size < 12) return false
  const head = Buffer.alloc(12)
  const file = fs.openSync(at(path), 'r')
  fs.readSync(file, head, 0, 12, 0)
  fs.closeSync(file)
  return head.toString('latin1', 0, 4) === 'glTF' && head.readUInt32LE(8) === size
}

const check = process.argv.includes('--check')
const config = at('config/versions.json')
let text = fs.readFileSync(config, 'utf8')
const current = JSON.parse(text)
const changes = []

for (const [key, [dir, ...names]] of Object.entries(families)) {
  const main = new RegExp('^' + names[0]('([A-Z]\\d\\d)') + '$')
  const newer = fs
    .readdirSync(at(dir))
    .map((f) => main.exec(f)?.[1])
    .filter((id) => id && id > current[key])
    .sort()
    .reverse()
  const next = newer.find((id) => {
    const broken = names.map((n) => `${dir}/${n(id)}`).filter((p) => !whole(p))
    if (broken.length) console.warn(`skip ${key} ${id}: ${broken.join(', ')} is missing or not a whole GLB`)
    return !broken.length
  })
  if (!next) continue
  changes.push({ key, from: current[key], to: next })
  // The top-level keys come first in the file, so the first match is the right one.
  text = text.replace(new RegExp(`("${key}"\\s*:\\s*)"${current[key]}"`), `$1"${next}"`)
}

for (const c of changes) if (JSON.parse(text)[c.key] !== c.to) throw Error(`Could not update ${c.key}`)
if (changes.length && !check) fs.writeFileSync(config, text)

const summary = changes.map((c) => `${c.key} ${c.from} -> ${c.to}`).join(', ')
console.log(summary || 'All models are already at the newest version.')
if (process.env.GITHUB_OUTPUT)
  fs.appendFileSync(
    process.env.GITHUB_OUTPUT,
    `changed=${changes.length > 0}\nname=${changes.map((c) => `${c.key}-${c.to}`).join('-')}\nsummary=${summary}\n`,
  )
