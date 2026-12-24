import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { execFileSync } from 'node:child_process'
import { chain } from '../tools/chain.mjs'

test('chains and conflicts of branches', () => {
  const cwd = fs.mkdtempSync(path.join(os.tmpdir(), 'chain-')),
    git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim(),
    put = (file, text) => {
      fs.writeFileSync(path.join(cwd, file), text)
      git('add', '.')
      git('commit', '-qm', file + text)
      return git('rev-parse', 'HEAD')
    },
    on = (b, from) => git('checkout', '-qb', b, from),
    see = (b, others = ['a', 'b', 'c', 'old']) => chain(b, others, { cwd, main: 'main', ref: (x) => x })
  git('init', '-qb', 'main')
  put('v.json', '{\n  "ship": "F02",\n\n  "wing": "W03"\n}\n')
  on('a', 'main')
  const a = put('a.js', '1')
  on('b', 'a')
  put('v.json', '{\n  "ship": "F02",\n\n  "wing": "W04"\n}\n')
  on('c', 'main')
  put('v.json', '{\n  "ship": "F03",\n\n  "wing": "W03"\n}\n')
  on('old', 'main')
  assert.deepEqual(see('b').contains, [{ branch: 'a', commit: a }])
  // One line for each version, with space between them: two rounds that raise different ones merge.
  assert.deepEqual(see('b').conflicts, [])
  assert.deepEqual(see('a').contains, [])
  assert.deepEqual(see('b').paths, ['a.js', 'v.json'])
  // A later commit in the first round is missing in the second.
  git('checkout', '-q', 'a')
  put('a.js', '2')
  assert.deepEqual(see('b').contains, [{ branch: 'a', commit: a, behind: true }])
  git('checkout', '-q', 'main')
  put('v.json', '{\n  "ship": "F04",\n\n  "wing": "W03"\n}\n')
  assert.deepEqual(see('c').conflicts, [{ with: 'main', files: ['v.json'] }])
  assert.deepEqual(see('b').conflicts, [])
  fs.rmSync(cwd, { recursive: true })
})
test('the version registry keeps space between its lines', () => {
  const text = fs.readFileSync(new URL('../config/versions.json', import.meta.url), 'utf8')
  assert.doesNotMatch(text, /",\n {2}"/)
  assert.doesNotMatch(text, /", *"[a-zA-Z]+":(?!.*\}$)/m)
})
