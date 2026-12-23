// Runs both maneuvers with the default conditions and writes run.json at 30 samples per second for bake_blend.py.
// Run from this folder: node bake.mjs run.json
import {launch,landing} from '../Web/sim.js'
import fs from 'node:fs'
const pack=x=>{const o={};for(const k in x)if(Array.isArray(x[k])||ArrayBuffer.isView(x[k]))o[k]=[...x[k]].filter((_,i)=>i%2===0).map(v=>+v.toFixed(5));o.sum=x.sum;return o}
fs.writeFileSync(process.argv[2]??'run.json',JSON.stringify({launch:pack(launch()),landing:pack(landing())}))
