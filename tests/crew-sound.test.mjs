import test from 'node:test'
import assert from 'node:assert/strict'
import { crewSound } from '../apps/experience/sound/footsteps.js'
const curve={ T:1, legs:[{lift:0,swing:.4,side:.1},{lift:.5,swing:.4,side:-.1}] }
function fixture(){
  const log=[]
  const c=crewSound({hit(parts,p,g){log.push({name:parts[0][0],p,g})}},(_,p)=>p,()=>0)
  function tick(t,opts={}) {
    const crew=Array.from({length:6},(_,id)=>({id,dist:id+1,x:id,y:20,z:t,curve,time:t,heading:0,wide:1}))
    c.frame({crew,rate:1,dt:.1,jets:[],...opts},t)
  }
  return {tick,log}
}
test('one contact each for the four nearest walkers',()=>{
  const {tick,log}=fixture()
  for(let i=0;i<6;i++)tick(i/10)
  assert.deepEqual(log.map(a=>a.p.x),[.1,1.1,2.1,3.1])
})
test('stationary feet, slides, pause and seek stay silent',()=>{
  for(const options of [{jump:true},{paused:true},{rate:8},{inside:true},{}]){
    const {tick,log}=fixture()
    for(let i=0;i<10;i++)tick(i/10,{...options,crew:[{id:1,x:1,z:0,curve,time:i/10,dist:1},{id:2,x:i/10,dist:1}]})
    assert.equal(log.length,0)
  }
})
test('only a working pair calls. A jump cancels the reply',()=>{
  for(const working of [true,false]){
    const {tick,log}=fixture()
    const crew=[{id:1,x:0,y:20,z:1,working,dist:4},{id:2,x:1,y:20,z:1,working:true,dist:5}]
    for(let i=0;i<150;i++)tick(i/10,{crew,jump:i===124})
    assert.equal(log.length,working?1:0)
  }
})
