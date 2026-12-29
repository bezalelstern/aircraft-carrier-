// Which browser tests does a change need?
//   node tools/affected.mjs origin/main     from the common commit with that branch
//   node tools/affected.mjs --all           every test
//   node tools/affected.mjs --lanes a b c   the tests shared between up to four machines, as JSON
// Prints one line of test names. A file that is not known here asks for every test.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

export const all = fs
  .readdirSync(new URL('../tests/', import.meta.url))
  .filter((f) => f.endsWith('.py'))
  .map((f) => f.slice(0, -3))
  .sort()

// What the viewer is built from. Nothing else can change it.
const viewer =
  /^(apps\/experience\/|apps\/film\/|Ocean\/|Crew\/Web\/|Landing\/Web\/|Simulation\/Web\/|Ford\/Data\/|Web\/[^/]*-(web|light)\.glb$|Aircraft\/(F18F|AirWing)\/(Web|Viewer)\/|Aircraft\/Layout\/Placement|config\/versions\.json$)/
const aside = /(\.md|\.test\.mjs|\.py|\.html)$|\/LICENSE|\/Source\/|^config\/rounds\/|^Ford\/Data\/Published\.json$/
const simulation = /^(apps\/deck\/|tools\/deck-|tests\/deckmap\.py$)/

// Parts that only a few tests touch. The first match counts.
const parts = [
  [/^apps\/experience\/sound\//, ['sound', 'director']],
  [/^apps\/experience\/bench\//, ['bench']],
  [/^apps\/experience\/(story|rules|path|haul|circuit)\.js$/, ['story', 'crew', 'deckmap']],
  [/^apps\/experience\/panels\/masts\.js$/, ['masts']],
  [/^(apps\/film\/|apps\/experience\/panels\/film\.js$)/, ['film']],
  [/^apps\/experience\/(livedeck|panels\/live)\.js$/, ['livedeck']],
  [/^(apps\/experience\/(decklamps|panels\/lights)|Ocean\/lightset)\.js$/, ['lights', 'layout']],
  [/^apps\/experience\/(contact|runway)\.js$/, ['contact', 'story']],
  [/^apps\/experience\/(follow|curve)\.js$/, ['livedeck']],
  [/^(apps\/experience\/(crew|posts)\.js|Crew\/)/, ['crew', 'story', 'livedeck']],
  [/^(apps\/experience\/(airwing|takeoff|touchdown|parked|rotorsound)\.js|Aircraft\/AirWing\/|Ocean\/wing\.js)/, ['airwing', 'controls', 'experience']],
  [/^(Ocean\/(shiplights|floods|lamps)\.js|Ford\/Data\/Lights\.json)/, ['lights', 'experience']],
  [/^Ocean\/grit\.js$/, ['grit', 'lights']],
  [/^(Ocean\/(stores|loads)\.js|apps\/experience\/arms\.js|Stores\/)/, ['stores', 'crew', 'livedeck']],
  [/^Ocean\/(sea|foam|breaking|spray|whitecaps|kelvin|optics|contact|wake\.glsl|impact|draft|rain|weather)\.js$/, ['experience', 'director', 'lights']],
]

export function affected(files) {
  const need = new Set()
  for (const f of files) {
    // What the living deck of the viewer plays.
    if (/^apps\/deck\/(Day|Map)\.json$|^apps\/deck\/(livepage|tracks|hangar|people)\.js$/.test(f)) need.add('livedeck')
    // The rest of the deck simulation is not part of the viewer. Its Node tests run on every push, and
    // tests/deckmap.py runs here in the working chat. No browser on GitHub waits for it.
    if (simulation.test(f)) continue
    // A published size or an outline, and every model file, is measured again.
    if (/^(Ford\/Data\/Published\.json|apps\/experience\/shapes\.js|Web\/|Aircraft\/|Ocean\/(wing|jet|carrier|layers)\.js)/.test(f) && !/\.md$/.test(f)) need.add('dimensions')
    const own = /^tests\/(\w+)\.py$/.exec(f)
    if (own) need.add(own[1])
    if (f === 'apps/experience/controls.html') return all
    if (aside.test(f) || !viewer.test(f)) continue
    const part = parts.find(([p]) => p.test(f))
    if (!part) return all
    // Every change of the viewer has to load and draw, and to stay inside the budget.
    for (const t of ['experience', 'budget', ...part[1]]) need.add(t)
  }
  return all.filter((t) => need.has(t))
}

export { SECONDS }
// Seconds that each test took on GitHub, to share the tests between machines that work at
// the same time. The longest one decides how long a check takes.
const SECONDS = { lights: 841, controls: 615, quality: 379, airwing: 300, experience: 187, masts: 143, story: 136, sound: 120, contact: 66, director: 58, layout: 52, crew: 39, deckmap: 240, film: 120, livedeck: 240, dimensions: 40, bench: 500, seated: 100 }
export function lanes(tests, most = 4) {
  const cost = (t) => SECONDS[t] ?? 200,
    out = Array.from({ length: Math.min(most, tests.length) }, () => ({ time: 0, tests: [] }))
  for (const t of [...tests].sort((a, b) => cost(b) - cost(a))) {
    const lane = out.reduce((a, b) => (b.time < a.time ? b : a))
    lane.tests.push(t)
    lane.time += cost(t)
  }
  return out.map((l) => l.tests.join(' '))
}
// A line of its own, so that two rounds which add a test do not change the same one.
SECONDS.grit = 300

// What a picture costs, tests/budget.json
SECONDS.budget = 60
// The page goes on after an error, and keeps the view
SECONDS.robust = 60

// Walk is estimated at 100 s until its first complete measured CI run.
SECONDS.walk = 100
if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const base = process.argv[2]
  if (base === '--lanes') {
    console.log(JSON.stringify(lanes(process.argv.slice(3).join(' ').split(' ').filter(Boolean))))
    process.exit()
  }
  if (!base) throw Error('Name a branch to compare with, or --all')
  const files =
    base === '--all'
      ? null
      : execFileSync('git', ['diff', '--name-only', base + '...HEAD'], { encoding: 'utf8' }).split('\n').filter(Boolean)
  console.log((files ? affected(files) : all).join(' '))
}
