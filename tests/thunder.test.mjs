import test from 'node:test'
import assert from 'node:assert/strict'
import { thunderSound, distance } from '../apps/experience/sound/thunder.js'

function fixture() {
  const log=[]
  const thunder=thunderSound({hit(parts,w,g,at,opt) {
    assert.equal(w.dist,0)
    const cancel=()=>opt.group.delete(cancel)
    for (const end of opt.group) if (end.done<=at) end()
    cancel.done=at+6
    opt.group.add(cancel)
    assert.ok(opt.group.size<=2)
    log.push({at,parts,g})
  }})
  function tick(t,flash,opt) {
    thunder.frame({skyTime:t, dt:.01, storm:1, lightning:true, rate:1,flash,...opt},t)
  }
  return {tick,log}
}

test('one delayed roll per rising pulse, repeatable range and four takes',()=>{
  const {tick,log}=fixture()
  for(let i=0;i<3800;i++){
    const t=i/100
    const f=[4,11,17.8,24.8].find(a=>t>=a && t<a+.3)
    tick(t, f ? .1+t-f : 0)
  }
  assert.equal(log.length,4)
  for(const [i,t] of [4,11,17.8,24.8].entries()){
    assert.ok(Math.abs(log[i].at-t-distance(i)/343)<.011)
    assert.equal(log[i].parts[0][0],'roll'+i)
  }
  assert.equal(log[0].parts.length,2)
  assert.equal(log[1].parts.length,1)
})

test('a cut, pause, switch or high speed drops waiting thunder',()=>{
  for(const opt of [{jump:true},{paused:true},{lightning:false},{rate:8},{skyTime:100}]) {
    const {tick,log}=fixture()
    for(let i=0;i<1200;i++) tick(i/100,i===4?1:0,i===6?opt:{})
    assert.equal(log.length,0)
  }
})

test('only outside thunder gains 2 dB at playback', () => {
  for (const inside of [false, true]) {
    const { tick, log } = fixture()
    for (let i = 0; i < 800; i++) tick(i / 100, i === 400 ? 1 : 0, { inside: inside && i > 400 })
    const original = .15 + .14 * ((2000 - distance(0)) / 1300)
    assert.equal(log[0].g, original * (inside ? 1 : 10 ** (2 / 20)))
  }
})
