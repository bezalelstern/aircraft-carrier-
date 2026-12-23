import {height} from './swell.js'
import {lightning} from './weather.js'
import assert from 'node:assert/strict'
import {panel} from './panel.js'
let n=100000,s=0,b=0
for(let i=0;i<n;i++){
 const h=height(0,0,i*.15)
 s+=h;b+=h*h
}
const hs=4*Math.sqrt(b/n-(s/n)**2)
assert(hs>9 && hs<10)
assert.equal(lightning(4.24,0),0)
assert.equal(lightning(4.24,1),1)
assert.equal(lightning(4.24,.24),0)
const nodes={}
globalThis.document={getElementById:id=>nodes[id]??={setAttribute(){}}}
const control=panel(0,true)
nodes.ramp.onclick()
assert.equal(control.advance(15),.5)
assert.equal(control.advance(15),1)
nodes.ramp.onclick()
assert.equal(control.advance(30),0)
nodes.gale.onclick()
assert.equal(control.advance(1.4),1)
nodes.calm.onclick()
assert.equal(control.advance(1.4),0)
nodes.swell.onclick()
assert.equal(control.advance(1.4),.24)
nodes.light.onclick()
assert(!control.light)
console.log('Weather controls passed. Long-wave Hs',hs)
