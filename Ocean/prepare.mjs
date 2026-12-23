import fs from 'node:fs'
import {createHash} from 'node:crypto'
const file=fs.readFileSync(process.argv[2]||'../Web/Ford-D08-web.glb')
const oid=createHash('sha1').update('blob '+file.length+'\0').update(file).digest('hex')
if(oid!=='755822c3065c2ca0032da5beda5d84c49999ba46')throw Error('Expected D08 web GLB')
fs.writeFileSync('carrier.glb',file)
await import('./waterline.mjs')
