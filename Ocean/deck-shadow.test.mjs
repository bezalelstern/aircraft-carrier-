import assert from 'node:assert/strict'
import {deckDetail,tractorShade} from './deck-shadow.js'
const here={x:40,y:22,z:-15}
assert.equal(deckDetail(here,1024),0)
assert.equal(deckDetail(here,2048),1)
assert.equal(deckDetail({...here,y:110},4096),0)
assert.equal(deckDetail({...here,x:-270},2048),0)
assert.equal(tractorShade(2,0),0)
assert.equal(tractorShade(0,1.2),0)
for(const x of [-.965,.92])for(const z of [-.7,.7]){
 assert.ok(tractorShade(x,z)>.9)
 assert.ok(tractorShade(x,z)>tractorShade(0,0))
}
