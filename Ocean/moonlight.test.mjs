import test from 'node:test'
import assert from 'node:assert/strict'
import {details} from './details.js'
import {moon} from './sunclock.js'
import {moonSampler} from './moonlight.js'

const through=moonSampler(details())
test('shared lunar light matches the I45 shader on an open and an obscured moon',()=>{
 // Swell, blue channel of details(), measured with 8-bit WebGL readback.
 assert.ok(Math.abs(through(moon,4,.24)-240/255)<1/255)
 assert.ok(Math.abs(through(moon,124,.24)-19/255)<1/255)
 assert.equal(through(moon,4,1),0)
 // Seeking backwards must immediately restore the old light.
 assert.ok(Math.abs(through(moon,4,.24)-240/255)<1/255)
})
test('cloud attenuation is continuous across wrapping texture boundaries and weather changes',()=>{
 for(const t of [-120,0,30,90,124,375,580,1120]){
  let prior=1
  for(let i=0;i<=100;i++){
   const value=through(moon,t,i/100)
   assert.ok(value>=0 && value<=prior+1e-8)
   assert.ok(Math.abs(value-through(moon,t+.001,i/100))<.003)
   prior=value
  }
 }
})
