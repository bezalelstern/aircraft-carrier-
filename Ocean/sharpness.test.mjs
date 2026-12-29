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
// A phone in Low Power Mode shows 30 pictures a second, however little there is to draw.
{let r;const s=sharpness(3,x=>r=x);for(let i=0;i<3000;i++)s.frame(1000/30+(i%3-1)*.4);assert(r>=1.5,'a cap of 30 is not a slow device')
 // Real trouble under that cap still lowers it, and the cap may end.
 for(let i=0;i<400;i++)s.frame(60);assert(r<1.2,'slow under the cap')
 for(let i=0;i<20000;i++)s.frame(16.7);assert(r>1.7,'the cap is over')}
// A device that is slow for a while gets its sharp picture back.
{let r;const s=sharpness(2,x=>r=x);for(let i=0;i<300;i++)s.frame(45);assert(r<1.2);for(let i=0;i<12000;i++)s.frame(16.7);assert(r>1.6,'stays blurred')}
// An unsteady device around 33 ms is slow, not capped.
{let r;const s=sharpness(3,x=>r=x);for(let i=0;i<6000;i++)s.frame(i%2?22:44.6);assert.equal(r,FLOOR)}
console.log('Sharpness settles at',[fast,middle,slow,desk].map(d=>d.r.toFixed(2)).join(', '))
