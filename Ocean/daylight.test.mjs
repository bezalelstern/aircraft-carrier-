import assert from 'node:assert/strict'
import {daylight,evening} from './daylight.js'

for(const hz of [12,30,60,120]){
 const clock=daylight(0),day=clock.direction.clone()
 clock.set(1)
 for(let i=1;i<=4*hz;i++){
  const previous=clock.value
  clock.advance(1/hz)
  assert(clock.value>=previous)
  assert(Math.abs(clock.direction.length()-1)<1e-9)
  assert(clock.direction.y>0)
  if(i===2*hz)assert(Math.abs(clock.value-.5)<1e-9)
 }
 assert(clock.direction.distanceTo(evening)<1e-9)
 clock.set(0)
 clock.advance(1.7)
 const before=clock.direction.clone()
 clock.set(1)
 clock.advance(0)
 assert(clock.direction.distanceTo(before)<1e-9)
 clock.advance(5)
 assert.equal(clock.value,1)
 clock.set(0,true)
 clock.advance(0)
 assert(clock.direction.distanceTo(day)<1e-9)
}
const reduced=daylight(1,true)
reduced.set(0)
assert.equal(reduced.advance(0),0)
console.log('Sunset timing, normalized direction, reversals and reduced motion OK')
