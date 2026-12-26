// Let the handler run the day that the viewer plays first, and write apps/deck/Day.json.
// About a minute.   node tools/deck-day.mjs [--check]
import fs from 'node:fs'
import { pathToFileURL } from 'node:url'
import { deck } from './deck-bundle.mjs'

// The same as PLANS in apps/experience/panels/live.js.
export const PLAN = { waves: [{ F18F: 8, E2D: 1 }, { F18F: 8, E2D: 1 }], rescue: true, exchange: 2, preset: 'day' }
export const file = new URL('../apps/deck/Day.json', import.meta.url)
export async function record({ runHandler, map }) {
  const day = { plan: PLAN, tracks: [], people: [], decisions: [], flights: [] }
  await new Promise((done) =>
    runHandler(map, PLAN, 1, (n) => {
      for (const t of n.tracks) {
        const known = day.tracks.find((q) => q.id === t.id)
        known ? known.parts.push(...t.parts) : day.tracks.push(t)
      }
      for (const p of n.people) {
        const known = day.people.find((q) => q.key === p.key)
        known ? (known.legs.push(...p.legs), known.acts.push(...p.acts)) : day.people.push(p)
      }
      day.decisions.push(...n.decisions)
      day.flights.push(...n.flights)
      Object.assign(day, { rides: n.rides, values: n.values, zero: n.zero, report: n.report })
      if (n.done) done()
    }, { whole: true }),
  )
  if (day.report.fault) throw Error(day.report.fault)
  day.tracks.sort((a, b) => (a.id < b.id ? -1 : 1))
  day.decisions.sort((a, b) => a.t - b.t || (a.jet + a.what < b.jet + b.what ? -1 : 1))
  day.flights.sort((a, b) => a.at - b.at)
  // Millimetres and thousandths of a radian are enough, and centimetres for people.
  const legs = day.people.flatMap((p) => p.legs)
  for (const l of legs) l.points = l.points.map((q) => q.map((x) => Math.round(x * 100) / 100))
  return JSON.stringify(day, (k, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)).replaceAll('},{"id"', '},\n{"id"').replaceAll('},{"key"', '},\n{"key"').replace(/("(?:decisions|flights|values|tracks|people)":)/g, '\n$1') + '\n'
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const data = await record(await deck())
  if (process.argv.includes('--check')) {
    if (fs.readFileSync(file, 'utf8') !== data) throw Error('Day.json is old. Run node tools/deck-day.mjs')
    console.log('Day.json is up to date')
  } else {
    fs.writeFileSync(file, data)
    console.log('Day.json', (data.length / 1000).toFixed(0) + ' kB')
  }
}
