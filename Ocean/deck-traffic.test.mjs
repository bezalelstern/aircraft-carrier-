import assert from 'node:assert/strict'
import {deckTraffic,tieDowns} from './grit.js'

// Sample in model space. The first wire crosses (65,0) and runs along z.
// The second number in a parked spot is positive to port.
const rows=[
 {type:'wire',id:'wire_1',node:'hook',axis:[1,0,0]},
 {type:'slide',id:'shuttle_2',node:'shuttle',axis:[1,0,0]}
]
const pos=name=>name==='hook'?{x:65,z:0}:{x:220,z:7}
const original=tieDowns([[3,4],[65,0]])
const bake=()=>deckTraffic(original.slice(),rows,pos,[{x:38,y:26,heading:90}])
const bytes=bake()
assert.deepEqual(bytes,bake())
for(let i=0;i<bytes.length;i++)if(i%4!==3)assert.equal(bytes[i],original[i])
const wear=(x,z)=>bytes[4*(Math.floor((x+10)*2)+700*Math.floor((z+50)*2))+3]
assert.equal(wear(3,4),0)
assert.ok(wear(65,11)>wear(69,11))
assert.ok(wear(73,1.5)>wear(73,0))
assert.ok(wear(73,-2.7)>wear(127,-2.7))
assert.ok(wear(244,9.1)>wear(244,7))
assert.ok(wear(38,-26)>wear(38,26))
assert.ok(wear(38,-22)>wear(42,-26))
console.log('Deck traffic follows wires, landing, launch and parking, preserving tie-down data')
