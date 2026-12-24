import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {DataUtils} from 'three'
import {loads,launchHistory,count} from './impact.js'
import {widthAt} from './contact.js'
import {sink} from './draft.js'
const sections=readFileSync(new URL('sections.bin',import.meta.url))
assert.equal(sections.length,45*677)
// The sections start 10 m below the drawn waterline, two rows a metre.
// At rest the ship sits `sink` lower, so compare at that height.
const row=20+2*sink,low=Math.floor(row),part=row-low
const half=x=>[low,low+1].map(r=>sections[r*677+336+x*2]*.1).reduce((a,b)=>a+(b-a)*part)
for(let x=-158;x<=153;x++)assert.ok(Math.abs(half(x)-widthAt(x))<.23,'section '+x)
const ship={position:{x:0,y:-sink,z:0},rotation:{x:0,y:0,z:0}}
const state=loads()
state.step(0,0,0,0,ship,()=>0)
assert.ok(state.field.every(x=>x===0))
state.step(.1,1,22,0,ship,()=>0)
assert.ok(state.field[4*(162+144)+1]>.3)
for(let j=0;j<count*4;j++)assert.ok(state.field[j]===state.field[j+4*count])
state.step(.2,2,22,1,ship,()=>0)
assert.ok(state.field.every(Number.isFinite))
assert.notEqual(state.field[4*300+2],state.field[4*(count+300)+2])
const frozen=state.field.slice()
state.step(.2,2,22,1,ship,()=>0)
assert.deepEqual(state.field,frozen)
for(const hz of [15,30,60]){
 const {tex,step}=launchHistory()
 const sample=new Float32Array(count*8)
 for(let i=0;i<=hz*3;i++){
  sample.fill(i/hz);step(i/hz,sample)
 }
 for(let tick=29;tick<=60;tick++){
  const observed=DataUtils.fromHalfFloat(tex.image.data[(tick%32)*sample.length])
  assert.ok(Math.abs(observed-tick*.05)<.003)
 }
 sample.fill(.5);step(.5,sample)
 assert.ok(tex.image.data.every(x=>x===DataUtils.toHalfFloat(.5)))
 console.log(hz+' Hz launch buffer, interpolation and seek OK')
}
console.log('Hull, calm stop, symmetry, storm response and pause OK')
