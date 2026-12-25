// Round IDs. A finished round has a manifest in Timelapse/Manifests. A round that a
// chat is working on has a claim, one file for each round in config/rounds/. Two rounds
// therefore never change the same file.
//   node tools/rounds.mjs                          latest rounds, open claims, next free IDs
//   node tools/rounds.mjs claim I14 I13 BRANCH "Short title"
//   node tools/rounds.mjs check [COMMIT]           used by GitHub. Finished rounds of
//                                                  COMMIT (origin/main) must be unchanged
// Push the claim to the branch of the round before the work starts. Other chats see it there.
import fs from 'node:fs'
import { execFileSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

const ID = /^[A-Z]\d\d$/
export const track = (id) => (id[0] === 'I' ? 'integration' : id[0] === 'S' ? 'sea' : 'model')

// manifests: [{id, parent, track}]. claims: [{id, parent, branch, title, date}].
// base: IDs that main already has, or null if unknown.
export function problems(manifests, claims, base = null) {
  const out = [],
    done = new Map(manifests.map((m) => [m.id, m])),
    open = claims.filter((c) => !done.has(c.id)),
    known = new Set([...done.keys(), ...open.map((c) => c.id)]),
    child = new Map()
  const seen = new Set()
  for (const c of claims) {
    if (!ID.test(c.id)) out.push(`${c.id} is not a round ID, use one letter and two digits`)
    if (seen.has(c.id)) out.push(`${c.id} is claimed twice`)
    seen.add(c.id)
    const m = done.get(c.id)
    if (m && m.parent !== c.parent) out.push(`${c.id} was claimed after ${c.parent}, but its manifest follows ${m.parent}`)
    if (!known.has(c.parent)) out.push(`${c.id} follows ${c.parent}, which nobody made or claimed`)
    else if (track(c.parent) !== track(c.id) && !(done.get(c.parent)?.track === track(c.id))) out.push(`${c.id} and its parent ${c.parent} are in different tracks`)
  }
  // Two rounds after the same parent would split the film.
  for (const r of [...manifests, ...open]) {
    if (!r.parent) continue
    if (child.has(r.parent)) out.push(`${child.get(r.parent)} and ${r.id} both follow ${r.parent}`)
    else child.set(r.parent, r.id)
  }
  if (base) for (const m of manifests) if (!base.has(m.id) && !seen.has(m.id)) out.push(`${m.id} is new and has no claim in config/rounds/`)
  return out
}

const root = new URL('../', import.meta.url),
  folder = new URL('config/rounds/', root),
  git = (...a) => execFileSync('git', a, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 1e8 })
export function read() {
  const dir = new URL('Timelapse/Manifests/', root)
  return {
    manifests: fs.readdirSync(dir).map((f) => JSON.parse(fs.readFileSync(new URL(f, dir), 'utf8'))),
    claims: fs.readdirSync(folder).filter((f) => f.endsWith('.json')).sort().map((f) => JSON.parse(fs.readFileSync(new URL(f, folder), 'utf8'))),
  }
}
export function onMain() {
  try {
    return new Set(git('ls-tree', '-r', '--name-only', 'origin/main', 'Timelapse/Manifests').match(/[^/\n]+(?=\.json)/g))
  } catch {
    return null
  }
}
// IDs on any branch that this clone has fetched, so that forgotten work counts too.
function everywhere() {
  const ids = new Set()
  try {
    for (const b of git('for-each-ref', '--format=%(refname)', 'refs/remotes/origin').split('\n').filter(Boolean))
      for (const id of git('ls-tree', '-r', '--name-only', b, 'Timelapse/Manifests', 'config/rounds').match(/[^/\n]+(?=\.json)/g) || []) ids.add(id)
  } catch {}
  return ids
}
// Finished rounds are never edited. files: "blob path" lines of two commits.
export function edited(before, now) {
  const at = new Map(now.map((l) => l.split(' ').reverse()))
  return before.map((l) => l.split(' ')).filter(([blob, f]) => at.get(f) !== blob).map(([, f]) => f)
}
const rounds = (commit) =>
  git('ls-tree', '-r', '--format=%(objectname) %(path)', commit, ...['Manifests', 'Frames', 'Index', 'Snapshots'].map((d) => 'Timelapse/' + d)).split('\n').filter(Boolean)
export function next(letter, ids) {
  const last = Math.max(0, ...[...ids].filter((id) => ID.test(id) && id[0] === letter).map((id) => +id.slice(1)))
  return letter + String(last + 1).padStart(2, '0')
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [what, id, parent, branch, title] = process.argv.slice(2),
    { manifests, claims } = read(),
    used = new Set([...manifests.map((m) => m.id), ...claims.map((c) => c.id), ...everywhere()])
  if (what === 'check') {
    const bad = problems(manifests, claims, onMain())
    let base = id && !/^0*$/.test(id) ? id : 'origin/main'
    try {
      // A branch may be behind main, so compare with the commit where it started.
      base = git('merge-base', base, 'HEAD').trim()
      for (const f of edited(rounds(base), rounds('HEAD'))) bad.push(`${f} belongs to a finished round and was changed`)
    } catch {
      console.log('No commit to compare finished rounds with')
    }
    if (bad.length) {
      console.error(bad.join('\n'))
      process.exit(1)
    }
    console.log(manifests.length, 'rounds,', claims.filter((c) => !manifests.some((m) => m.id === c.id)).length, 'open claims, no conflict')
  } else if (what === 'claim') {
    if (!title) throw Error('claim ID PARENT BRANCH "Title"')
    if (used.has(id)) throw Error(`${id} is taken. Next free: ${next(id[0], used)}`)
    const claim = { id, parent, branch, title, date: new Date().toISOString().slice(0, 10) },
      bad = problems(manifests, [...claims, claim])
    if (bad.length) throw Error(bad.join('\n'))
    fs.writeFileSync(new URL(id + '.json', folder), JSON.stringify(claim, null, 2) + '\n')
    console.log(`Claimed ${id}. Commit config/rounds/${id}.json and push the branch before the work starts.`)
  } else {
    const parents = new Set(manifests.map((m) => m.parent))
    for (const t of ['model', 'sea', 'integration']) console.log(t.padEnd(12), 'latest', manifests.filter((m) => m.track === t && !parents.has(m.id)).map((m) => m.id).join(', '))
    for (const c of claims) if (!manifests.some((m) => m.id === c.id)) console.log('claimed     ', c.id, 'after', c.parent, 'on', c.branch, '|', c.title)
    console.log('next free   ', ['F', 'S', 'I'].map((l) => next(l, used)).join(', '))
  }
}
