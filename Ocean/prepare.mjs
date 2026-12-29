// Copy the current ship and its deck equipment, then rebuild the waterline data.
// config/versions.json names them. Another round: node prepare.mjs ../Web/Ford-F04-web.glb ../Web/Ford-Equipment-Q01-web.glb
import fs from 'node:fs'
const v=JSON.parse(fs.readFileSync(new URL('../config/versions.json',import.meta.url)))
const [ship=`../Web/Ford-${v.ship}-web.glb`,gear=`../Web/Ford-Equipment-${v.equipment}-web.glb`]=process.argv.slice(2)
fs.copyFileSync(ship,'carrier.glb');fs.copyFileSync(gear,'equipment.glb')
// Parked F/A-18F, their numbers, E-2D and MH-60, and both deck layouts
const air='../Aircraft/F18F/Web/'
fs.copyFileSync(air+`F18F-${v.aircraft}-Layout-web.glb`,'aircraft.glb')
fs.copyFileSync(air+'F18F-Numbers.webp','assets/numbers.webp');fs.copyFileSync(air+'F18F-Numbers.json','numbers.json')
fs.copyFileSync(air+'F18F-Lamps.json','lamps.json')
fs.copyFileSync(`../Aircraft/AirWing/Web/AirWing-${v.airwing}-web.glb`,'airwing.glb')
fs.copyFileSync('../Aircraft/Layout/Placement.json','placement.json')
await import('./waterline.mjs')
