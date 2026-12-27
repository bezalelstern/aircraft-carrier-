import assert from 'node:assert/strict'
import {grains,tieDowns,kindOf,NEAR,FAR} from './grit.js'
// The far mips of the grit must be neutral, or the deck would change its tone with distance.
const n=256,g=grains(n)
for(let c=0;c<4;c++){let sum=0;for(let i=c;i<g.length;i+=4)sum+=g[i];const mean=sum/(n*n)/255;assert.ok(Math.abs(mean-.5)<.006,`channel ${c} has mean ${mean}`)}
// No seam at the edge of the tile: the step across it is like any other.
const at=(x,y)=>g[4*((y%n)*n+x%n)+3]
let inner=0,edge=0
for(let y=0;y<n;y++){edge+=Math.abs(at(n-1,y)-at(n,y));inner+=Math.abs(at(100,y)-at(101,y))}
assert.ok(edge<inner*1.5,`seam ${edge} against ${inner}`)
// The way to a tie-down, read back to within two centimetres.
const hole=[128.99,-9.61],map=tieDowns([hole]),i=Math.floor((128.6+10)/.5),j=Math.floor((-9.2+50)/.5),t=(j*700+i)*4
assert.equal(map[t+3],255)
assert.ok(Math.abs(-10+(i+.5)*.5+(map[t]/255*2-1)*1.5-hole[0])<.02&&Math.abs(-50+(j+.5)*.5+(map[t+1]/255*2-1)*1.5-hole[1])<.02)
assert.deepEqual(['Non-Skid_Worn','Marking_White_Worn','Catapult_Track_Worn','Haze_Gray','Hangar_Deck'].map(kindOf),[0,1,2,-1,-1])
assert.ok(NEAR<FAR)
console.log('grit: neutral, seamless, tie-downs in place')
