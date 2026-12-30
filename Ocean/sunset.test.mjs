import test from 'node:test'
import {MeshStandardMaterial,ShaderLib} from 'three'
import assert from 'node:assert/strict'
import {wetness} from './wet.js'

// Choosing a post-storm sunset must not leave water in the weather simulation.
test('sunset selection preserves real wetting and drying history',()=>{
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
})

test('residual water uses a separate channel from rain and spray',()=>{
 const material=new MeshStandardMaterial()
 const root={traverse:visit=>visit({isMesh:true,material})}
 const soak=wetness(root,{})
 const shader={...ShaderLib.standard,uniforms:{}}
 material.onBeforeCompile(shader)
 const {wet,residualWet}=shader.uniforms
 soak(0,0,true,.58)
 assert.equal(wet.value,0)
 assert.equal(residualWet.value,.58)
 assert.match(shader.fragmentShader,/float deck=level\*smoothstep/)
 soak(.4,0,true,.58)
 assert.ok(wet.value>0 && wet.value<.58)
 assert.equal(residualWet.value,.58)
 assert.equal(soak.level(),.58)
 soak(1,0,true,.58)
 assert.equal(wet.value,1)
 assert.equal(residualWet.value,0)
 soak(0,1,false,.58)
 const drying=wet.value
 soak(0,0,false)
 assert.equal(wet.value,drying)
 assert.equal(residualWet.value,0)
})
