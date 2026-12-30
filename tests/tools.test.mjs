// node --test tests/tools.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import { affected, all, lanes, SECONDS } from '../tools/affected.mjs'
import { problems, edited, next, read, onMain, newSnapshots, stored } from '../tools/rounds.mjs'

test('documents and Blender files need no browser test', () => {
  assert.deepEqual(affected(['README.md', 'apps/experience/README.md', 'Models/Ford-F03.blend', 'Ocean/wake.test.mjs', 'Timelapse/Manifests/F03.json', 'config/rounds/I17.json']), [])
})
test('a small part asks for its own tests and for the general one', () => {
  assert.deepEqual(affected(['apps/experience/story.js']), ['budget', 'crew', 'deckmap', 'experience', 'story'])
  assert.deepEqual(affected(['tests/lights.py']), ['lights'])
  assert.deepEqual(affected(['apps/experience/bench/panel.js']), ['bench', 'budget', 'experience'])
})
test('the deck simulation needs no browser on GitHub', () => {
  assert.deepEqual(affected(['apps/deck/draw.js', 'apps/deck/Cycle.json', 'tools/deck-cycle.mjs', 'tests/deckmap.py', 'tests/cycle.test.mjs']), [])
  // The viewer still has to agree with the map when its own files change.
  assert.ok(affected(['apps/deck/draw.js', 'apps/experience/path.js']).includes('deckmap'))
  assert.deepEqual(affected(['apps/deck/Day.json']), ['livedeck'])
})
test('shared and unknown viewer files ask for everything', () => {
  for (const f of ['apps/experience/index.js', 'apps/experience/controls.html', 'apps/experience/new.js', 'Ocean/main.js', 'Web/Ford-F03-web.glb', 'config/versions.json', 'Landing/Web/recovery.js']) assert.deepEqual(affected([f]), all, f)
})
test('tests are shared between machines, each once', () => {
  const l = lanes(all)
  assert.equal(l.length, 4)
  assert.deepEqual(l.join(' ').split(' ').sort(), all)
  // With more tests the longest one cannot keep a machine to itself. What counts is that no machine
  // runs much longer than the longest test or an even share.
  const cost = (test) => SECONDS[test] ?? 200,
    time = (tests) => tests.reduce((sum, test) => sum + cost(test), 0),
    fair = Math.max(...all.map(cost), time(all) / 4)
  assert.ok(l.every((x) => time(x.split(' ')) <= 1.25 * fair), 'the tests are shared evenly')
  assert.deepEqual(lanes(['crew']), ['crew'])
  assert.deepEqual(lanes([]), [])
})

const made = [
  { id: 'I01', parent: null, track: 'integration' },
  { id: 'I02', parent: 'I01', track: 'integration' },
  { id: 'S16C', parent: null, track: 'sea' },
]
const claim = (id, parent) => ({ id, parent, branch: 'x', title: 'x', date: 'x' })
test('round claims', () => {
  assert.deepEqual(problems(made, [claim('I03', 'I02'), claim('I04', 'I03'), claim('S17', 'S16C')]), [])
  assert.match(problems(made, [claim('I03', 'I02'), claim('I04', 'I02')])[0], /both follow I02/)
  assert.match(problems(made, [claim('I03', 'I01')])[0], /both follow I01/)
  assert.match(problems(made, [claim('I03', 'I09')])[0], /nobody/)
  assert.ok(problems(made, [claim('I03', 'I02'), claim('I03', 'I02')]).some((p) => /twice/.test(p)))
  assert.match(problems(made, [claim('S17', 'I02')])[0], /different tracks/)
  assert.match(problems(made, [], new Set(['I01', 'S16C']))[0], /I02 is new and has no claim/)
  assert.deepEqual(problems(made, [claim('I02', 'I01')], new Set(['I01', 'S16C'])), [])
  assert.equal(next('I', ['I02', 'I09', 'S40']), 'I10')
})
test('finished rounds stay as they are', () => {
  assert.deepEqual(edited(['a F/1', 'b F/2'], ['a F/1', 'b F/2', 'c F/3']), [])
  assert.deepEqual(edited(['a F/1', 'b F/2'], ['x F/1']), ['F/1', 'F/2'])
})
test('the rounds of this repository have no conflict', () => {
  const { manifests, claims, records } = read()
  assert.deepEqual(problems(manifests, claims, onMain(), records), [])
})
test('a stored snapshot may leave Git, but not change', () => {
  const manifests = [{ id: 'D05', parent: 'D04', track: 'model', source: 'Snapshots/Ford-D05.blend', sha256: 'aa' }]
  const ok = stored(manifests, [{ id: 'D05', path: 'Snapshots/Ford-D05.blend', sha256: 'aa' }])
  assert.deepEqual([...ok], ['Timelapse/Snapshots/Ford-D05.blend'])
  assert.deepEqual([...stored(manifests, [{ id: 'D05', path: 'Snapshots/Ford-D05.blend', sha256: 'bb' }])], [])
  const before = ['a Timelapse/Snapshots/Ford-D05.blend', 'b Timelapse/Manifests/D05.json']
  assert.deepEqual(edited(before, ['b Timelapse/Manifests/D05.json'], ok), [])
  assert.deepEqual(edited(before, ['c Timelapse/Snapshots/Ford-D05.blend', 'b Timelapse/Manifests/D05.json'], ok), ['Timelapse/Snapshots/Ford-D05.blend'])
  assert.deepEqual(edited(before, ['b Timelapse/Manifests/D05.json']), ['Timelapse/Snapshots/Ford-D05.blend'])
  assert.deepEqual(newSnapshots(before, [...before, 'd Timelapse/Snapshots/S60.html']), ['Timelapse/Snapshots/S60.html'])
})
test('a new model or sea round needs its stored snapshot', () => {
  const manifests = [
    { id: 'S52', parent: 'S51', track: 'sea', source: 'Snapshots/S52.html', sha256: 'aa' },
    { id: 'S53', parent: 'S52', track: 'sea', source: 'Snapshots/S53.html', sha256: 'bb' },
    { id: 'I50', parent: 'I49', track: 'integration', source: 'Snapshots/I50.html', sha256: 'cc' },
  ]
  const claims = [{ id: 'S53', parent: 'S52' }, { id: 'I50', parent: 'I49' }]
  const base = new Set(['S52', 'S51', 'I49'])
  const all = [...manifests, { id: 'S51', parent: null, track: 'sea', source: 'Snapshots/S51.html', sha256: 'zz' }, { id: 'I49', parent: null, track: 'integration', source: 'x', sha256: 'y' }]
  assert.match(problems(all, claims, base, []).join(), /S53 is new and its snapshot is not stored/)
  assert.doesNotMatch(problems(all, claims, base, []).join(), /I50/)
  assert.deepEqual(problems(all, claims, base, [{ id: 'S53', path: 'Snapshots/S53.html', sha256: 'bb' }]), [])
  assert.match(problems(all, claims, base, [{ id: 'S53', path: 'Snapshots/S53.html', sha256: 'xx' }]).join(), /differs from its manifest/)
})
