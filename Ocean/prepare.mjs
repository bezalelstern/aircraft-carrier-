// Copy the current ship and its deck equipment, then rebuild the waterline data.
// Another round: node prepare.mjs ../Web/Ford-E03-web.glb ../Web/Ford-Equipment-Q02-web.glb
import fs from 'node:fs'
const [ship='../Web/Ford-E02-web.glb',gear='../Web/Ford-Equipment-Q01-web.glb']=process.argv.slice(2)
fs.copyFileSync(ship,'carrier.glb');fs.copyFileSync(gear,'equipment.glb')
const round=/-([A-Z]\d\d)-/
fs.writeFileSync('ship.json',JSON.stringify({ship:round.exec(ship)[1],equipment:round.exec(gear)[1]})+'\n')
await import('./waterline.mjs')
