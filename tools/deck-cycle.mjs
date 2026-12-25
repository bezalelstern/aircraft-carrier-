// Plan the event of eight aircraft and write apps/deck/Cycle.json. About 12 seconds.
//   node tools/deck-cycle.mjs [--check]
import fs from 'node:fs'
import { deck } from './deck-bundle.mjs'

const file = new URL('../apps/deck/Cycle.json', import.meta.url),
  { planCycle, bake, map } = await deck(),
  data = JSON.stringify(bake(planCycle(map, { log: console.log })))
    .replace(/("\w+":)(\[\[|\{"id")/g, '\n$1$2')
    .replaceAll('},{"id"', '},\n{"id"')
if (process.argv.includes('--check')) {
  if (fs.readFileSync(file, 'utf8') !== data + '\n') throw Error('Cycle.json is old. Run node tools/deck-cycle.mjs')
  console.log('Cycle.json is up to date')
} else {
  fs.writeFileSync(file, data + '\n')
  console.log('Cycle.json', (data.length / 1000).toFixed(0) + ' kB')
}
