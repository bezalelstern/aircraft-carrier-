import assert from 'node:assert/strict'
import {sharpness,FLOOR} from './sharpness.js'
// A device whose frame time grows with the pixel count: base + cost * ratio².
function settle(density,base,cost){
 let r;const s=sharpness(density,x=>r=x),seen=[]
 for(let i=0;i<6000;i++){s.frame(Math.max(16.7,base+cost*r*r));if(seen.at(-1)!==r)seen.push(r)}
 return {r,changes:seen.length}
}
const fast=settle(3,2,2);assert(fast.r>1.75&&fast.r<=2)
const middle=settle(3,6,12);assert(6+12*middle.r**2<27&&middle.r>.9)
const slow=settle(3,30,40);assert.equal(slow.r,FLOOR)
const desk=settle(1,3,4);assert.equal(desk.r,1)
for(const d of [fast,middle,slow,desk])assert(d.changes<12,'keeps changing')
const idle=sharpness(2,()=>{});for(let i=0;i<500;i++)idle.frame(5000);assert.equal(idle.ratio,1.5)
console.log('Sharpness settles at',[fast,middle,slow,desk].map(d=>d.r.toFixed(2)).join(', '))
