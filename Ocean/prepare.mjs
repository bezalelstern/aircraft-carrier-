// Copy the current ship and its deck equipment, then rebuild the waterline data.
// Another round: node prepare.mjs ../Web/Ford-E03-web.glb ../Web/Ford-Equipment-Q02-web.glb
import fs from 'node:fs'
const [ship='../Web/Ford-E02-web.glb',gear='../Web/Ford-Equipment-Q01-web.glb']=process.argv.slice(2)
fs.copyFileSync(ship,'carrier.glb');fs.copyFileSync(gear,'equipment.glb')
// Parked F/A-18F, their numbers, E-2D and MH-60, and both deck layouts
const air='../Aircraft/F18F/Web/'
fs.copyFileSync(air+'F18F-G06-Layout-web.glb','aircraft.glb')
fs.copyFileSync(air+'F18F-Numbers.webp','assets/numbers.webp');fs.copyFileSync(air+'F18F-Numbers.json','numbers.json')
fs.copyFileSync(air+'F18F-Lamps.json','lamps.json')
fs.copyFileSync('../Aircraft/AirWing/Web/AirWing-W01-web.glb','airwing.glb')
fs.copyFileSync('../Aircraft/Layout/Placement.json','placement.json')
const round=/-([A-Z]\d\d)-/
fs.writeFileSync('ship.json',JSON.stringify({ship:round.exec(ship)[1],equipment:round.exec(gear)[1],aircraft:'G06',airwing:'W01'})+'\n')
await import('./waterline.mjs')
