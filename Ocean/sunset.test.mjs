import assert from 'node:assert/strict'
import {wetness} from './wet.js'

// Choosing a post-storm sunset must not leave water in the weather simulation.
const deck = () => wetness({traverse(){}}, {})
const real=deck(), styled=deck()
for (const storm of [0,.24,.8,1,.4,0]){
 real(storm,1,false)
 styled(storm,1,false,.72)
 assert.equal(styled.level(),Math.max(.72,real.level()))
 styled(storm,0,false)
 assert.equal(styled.level(),real.level())
}
styled(1,0,true,.72)
assert.equal(styled.level(),1)
styled(0,0,true)
assert.equal(styled.level(),0)
