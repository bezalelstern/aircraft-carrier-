// Run with node test-crew.mjs from the repository root after applying the patch.
import fs from 'node:fs'
import assert from 'node:assert/strict'
const load = name => import('data:text/javascript;base64,'+fs.readFileSync('Crew/Web/'+name+'.js').toString('base64'))
const {createRig}=await load('rig'), {react}=await load('reaction')
const file = 'Crew/Web/Crew-Motion.', info = JSON.parse(fs.readFileSync(file+'json'))
const rig = createRig(info, new Uint8Array(fs.readFileSync(file+'bin')).buffer,1)
for(const [clip,meta] of Object.entries(info.clips)){
 for(let i=0;i<meta.frames;i++){
  const p={clip,time:i/info.fps,phase:13,yaw:0,pitch:0}
  react(p,p.time,p.time-1,clip==='wait'?1:0,clip==='brace'?1:0,0)
  rig.solve(0,p)
  assert(rig.out.every(Number.isFinite),clip+' frame '+i)
 }
}
for(const clip of ['launch','launchR']){
 const suffix=clip==='launch'?'r':'l'
 const solve=t=>{rig.solve(0,{clip,time:t});return rig.out.slice()}
 const contact=solve(3.27)
 assert(rig.joint(rig.id['middle_03_'+suffix])[1]<.033)
 solve(4.2)
 const dy=rig.joint(rig.id['index_03_'+suffix])[1]-rig.joint(rig.id['index_01_'+suffix])[1]
 assert(Math.abs(dy)<.009,'index alignment '+dy)
 assert.deepEqual(solve(3.27),contact)
}
const brace=(t,phase)=>{const body={phase,pitch:0,yaw:0};react(body,t,t,0,1,0);rig.solve(0,{...body,clip:'brace',time:1});return [rig.joint(rig.id.foot_r),rig.joint(rig.id.foot_l),body.lean]}
const a=brace(.23,1), b=brace(.23,17), c=brace(3,1)
assert.notEqual(a[2],b[2]);assert.equal(c[2],0)
assert.deepEqual(a.slice(0,2),c.slice(0,2))
console.log('PASS',Object.keys(info.clips).length,'clips, both signals, replay, brace timing, foot placement')
for(const clip of ['launch','launchR']){
  const suffix=clip==='launch'?'r':'l'
  const knee=rig.id['calf_'+suffix]
  const prev=[]
  for(let i=0;i<=912;i++){
    const t=i/120
    rig.solve(0,{clip,time:t})
    const q=rig.joint(knee)
    const spread=Math.abs(rig.joint(rig.id.foot_l)[0]-rig.joint(rig.id.foot_r)[0])
    if(t>=3 && t<=5.4){
      assert(Math.abs(q[1]-.09)<.003,'knee height at '+t)
      assert(spread<.87 && spread>.80,'ankle spacing at '+t)
    }
    if(prev.length)assert(Math.hypot(...q.map((v,j)=>v-prev[j]))<.023,'knee jump at '+t)
    prev.splice(0,3,...q)
  }
}
const hand=yaw=>{rig.solve(0,{clip:'come',time:.9,yaw,headOnly:1});return rig.joint(rig.id.hand_r)}
assert.deepEqual(hand(.24),hand(0))
console.log('PASS mirrored knee motion, stance width, isolated pilot gaze')
const {partners,exchange,wheelContact} = await load('team')
const actor=(x,heading)=>({at:{x,z:0},tall:1,wide:1,yaw:0,pitch:0,lean:0,phase:0,heading})
const p1=actor(-.67,.58),p2=actor(.67,-.59)
const posts=[p1,p2].map(body=>({...body.at,heading:body.heading,body,clip:'wait'}))
assert.equal(partners(posts).length,1)
assert.equal(partners([posts[0],{...posts[1],errand:true}]).length,0)
exchange(p1,p2,1.47)
assert(p1.pitch>.12 && p2.pitch===0 && p1.yaw>0 && p2.yaw<0)
exchange(p1,p2,2.72)
assert(p2.pitch>.12 && p1.pitch===0)
const busy={...p1,yaw:0,busy:1}
exchange(busy,p2,2)
assert.equal(busy.yaw,0)
for(const sign of [-1,1]){
  const side=sign<0?'r':'l',body=actor(0,0)
  const axle={x:.29*sign,y:.262,z:.91}
  let maxError=0
  for(let k=0;k<300;k++){
    body.time=1+k/90
    const touch=wheelContact(body,axle,0,1)
    rig.solve(0,{...body,clip:'kneel',touch})
    assert(rig.out.every(Number.isFinite))
    if(touch.weight===1){
      const j=rig.joint(rig.id['middle_03_'+side])
      maxError=Math.max(maxError,Math.hypot(j[0]-touch.x,j[1]-touch.y,j[2]-touch.z))
      const e=rig.joint(rig.id['lowerarm_'+side]), knee=rig.joint(rig.id['calf_'+side])
      assert(Math.hypot(...e.map((v,i)=>v-knee[i]))>.12)
    }
  }
  assert(maxError<.003)
  assert.equal(wheelContact(body,{...axle,z:5},0,1),null)
  console.log(side,'finger bone to target, max mm',maxError*1000)
}
for(const clip of ['comeW','turnRW','turnLW','stop']){
  for(let frame=0;frame<info.clips[clip].frames;frame+=3){
    const pose={clip,time:frame/info.fps}
    rig.solve(0,pose)
    const wrist=rig.joint(rig.id.hand_l)
    rig.solve(0,{...pose,wands:true})
    assert.deepEqual(wrist,rig.joint(rig.id.hand_l))
    assert(rig.out.every(Number.isFinite))
  }
}
console.log('PASS paired response, wheel contact, wands')
