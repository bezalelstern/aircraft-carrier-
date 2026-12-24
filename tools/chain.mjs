// How a branch stands to main and to the other open pull requests. A review in the
// dashboard carries the result, so that the page can approve a chain of rounds at once
// and warns before a merge that cannot work.
//   git fetch origin '+refs/heads/*:refs/remotes/origin/*'
//   node tools/chain.mjs [BRANCH]            this branch, or another one
//   node tools/chain.mjs BRANCH OTHER ...    without asking GitHub for the open pull requests
// Prints {commit, contains, conflicts, paths} for the review.
import { execFileSync, spawnSync } from 'node:child_process'
import { pathToFileURL } from 'node:url'

// Files that say what a change is about. Pictures, films and texts do not.
const told = (f) => !/^(Timelapse|Previews|Checks|Docs|References|Archives|Models|Parts|Textures|config)\/|\.(md|jpg|png|mp4|blend)$/.test(f)

export function chain(branch, others, { cwd = process.cwd(), main = 'origin/main', ref = (b) => 'origin/' + b } = {}) {
  const git = (...a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 1e8 }).trim(),
    inside = (a, b) => spawnSync('git', ['merge-base', '--is-ancestor', a, b], { cwd }).status === 0,
    clash = (a, b) => {
      const r = spawnSync('git', ['merge-tree', '--write-tree', '--name-only', '--no-messages', a, b], { cwd, encoding: 'utf8', maxBuffer: 1e8 })
      if (r.status > 1 || r.status == null) throw Error(r.stderr || 'git merge-tree failed')
      return r.status ? r.stdout.trim().split('\n').slice(1).filter(Boolean) : []
    }
  const commit = git('rev-parse', ref(branch)),
    contains = [],
    conflicts = []
  const own = clash(main, commit)
  if (own.length) conflicts.push({ with: 'main', files: own })
  for (const b of others) {
    if (b === branch) continue
    const head = git('rev-parse', ref(b))
    // Merged already, or it stands on this branch: the other review says so.
    if (inside(head, main) || (inside(commit, head) && commit !== head)) continue
    if (inside(head, commit)) {
      contains.push({ branch: b, commit: head })
      continue
    }
    // An earlier commit of the other branch is in this one. Its later commits are missing here.
    const bases = git('merge-base', '--all', commit, head).split('\n').filter((c) => !inside(c, main))
    if (bases.length) contains.push({ branch: b, commit: bases[0], behind: true })
    const files = clash(commit, head)
    if (files.length) conflicts.push({ with: b, files })
  }
  const paths = git('diff', '--name-only', `${main}...${commit}`).split('\n').filter(Boolean).filter(told)
  return { commit, contains, conflicts, paths: paths.slice(0, 200) }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const run = (c, ...a) => execFileSync(c, a, { encoding: 'utf8' }).trim()
  let [branch, ...others] = process.argv.slice(2)
  branch ||= run('git', 'branch', '--show-current')
  if (!others.length) {
    const repo = run('git', 'remote', 'get-url', 'origin').match(/([^/:]+\/[^/]+?)(\.git)?$/)[1]
    others = run('gh', 'api', `repos/${repo}/pulls?state=open&per_page=100`, '--jq', '.[].head.ref').split('\n').filter(Boolean)
  }
  console.log(JSON.stringify(chain(branch, others), null, 2))
}
