// node --test tests/flightworker.test.mjs
import test from 'node:test'
import assert from 'node:assert/strict'
import path from 'node:path'
import vm from 'node:vm'
import { createRequire } from 'node:module'
import map from '../apps/deck/Map.json' with { type: 'json' }
import { createPlans } from '../apps/experience/flightplan.js'

const { build } = createRequire(new URL('../Ocean/package.json', import.meta.url))('esbuild'),
  at = (p) => new URL(p, import.meta.url).pathname

test('a flight that the worker solves is the same as one solved in the page', async () => {
  // Bundled as Ocean/experience.mjs does it.
  const { outputFiles } = await build({ entryPoints: [at('../apps/deck/worker.js')], bundle: true, write: false, format: 'iife', nodePaths: [path.resolve(at('../Ocean/node_modules'))] })
  const told = [],
    box = vm.createContext({ postMessage: (m) => told.push(structuredClone(m)), performance, setTimeout, console, AbortController, URL, TextDecoder, TextEncoder })
  vm.runInContext(outputFiles[0].text, box)
  const places = { catapults: map.catapults, recovery: map.recovery, gear: map.gear }
  for (const [n, q] of [{ key: 'launch', cat: 3 }, { key: 'landing', pass: 7 }, { key: 'trap', pass: 2 }].entries()) {
    box.onmessage({ data: structuredClone({ fly: { id: n + 1, places, ...q } }) })
    const own = createPlans(places)
    if (q.cat) own.settings.catapult = q.cat
    else own.settings[q.key].pass = q.pass
    assert.equal(told[n].flown, n + 1)
    assert.deepEqual(told[n].run, structuredClone(own.solve(q.key)))
  }
})
