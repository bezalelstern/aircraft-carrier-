// Checks the light table against the rules and measurements in Docs/Ford-Lights.md
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {ballFrom,lamps,CELLS,HALF,MID,X,Z,LINE,PATH} from '../Ocean/landing-aid-plan.js'
const table=JSON.parse(fs.readFileSync(new URL('../Ford/Data/Lights.json',import.meta.url)))
const group=id=>table.groups.find(g=>g.id===id),near=(a,b,e=.03)=>assert.ok(Math.abs(a-b)<=e,`${a} is not ${b}`)
const {origin:[ox,oz],degrees,edge,step}=table.landing,A=degrees*Math.PI/180
const across=([x,,z])=>-(x-ox)*Math.sin(A)-(z-oz)*Math.cos(A),along=([x,,z])=>(x-ox)*Math.cos(A)-(z-oz)*Math.sin(A)
test('navigation lights follow 32 CFR 706.2 for CVN 78',()=>{
 near(group('masthead').lights[0][2],31.57)
 for(const s of ['port','starboard']){const g=group('side_'+s);near(20-g.lights[0][1],.13);assert.equal(g.between[1],115.6)}
 assert.ok(group('side_port').lights[0][2]<0&&group('side_starboard').lights[0][2]>0)
 assert.equal(group('side_port').color,'red');assert.equal(group('side_starboard').color,'green')
 near(Math.acos(group('masthead').arc)*360/Math.PI,225,.2);near(Math.acos(group('stern').arc)*360/Math.PI,135,.2)
})
test('landing area has 17 center lights 45 ft apart, edges on the paint',()=>{
 const c=group('landing_center').lights;assert.equal(c.length,17);near(step,13.72)
 c.forEach((p,i)=>{near(across(p),0);if(i)near(along(p)-along(c[i-1]),step)})
 for(const p of group('landing_edge').lights)near(Math.abs(across(p)),edge)
 for(const p of group('drop_line').lights)near(across(p),0)
})
test('landing lights point aft, status lights follow the starboard side',()=>{
 for(const id of ['landing_center','landing_edge','landing_ramp','drop_line'])assert.ok(group(id).facing[0]<-.9)
 for(const p of group('deck_status').lights)assert.ok(across(p)<-edge,p)
})
test('every group names its evidence and every light has a place',()=>{
 for(const g of table.groups){assert.ok(['rule','document','photo','video'].includes(g.evidence),g.id);assert.ok(g.lights.length,g.id);for(const p of g.lights)assert.ok(p.length===3&&p.every(Number.isFinite))}
})
test('no lamp hangs in the air: each one lies on the deck or has a short bracket',()=>{
 for(const g of table.groups){
  assert.ok(['flush','edge','bracket','ladder','own','aid'].includes(g.fit),g.id)
  if(g.up)assert.equal(g.up.length,g.lights.length)
  // The deck is at 20 m and falls at the stern ramp.
  if(g.fit==='flush'||g.fit==='edge')for(const p of g.lights)assert.ok(p[1]<=20.16&&p[1]>19.5,`${g.id} ${p}`)
  if(g.fit==='bracket'){assert.equal(g.feet.length,g.lights.length);g.lights.forEach((p,i)=>assert.ok(Math.hypot(...p.map((x,k)=>x-g.feet[i][k]))<.75,`${g.id} ${i}`))}
 }
 assert.deepEqual(Object.keys(group('deck_edge').rides).length,7)
})
test('the landing aid of the table is the one that the viewer builds',()=>{
 for(const id in lamps){const l=group(id).lights;assert.equal(l.length,lamps[id].length,id);l.forEach((p,i)=>p.forEach((x,k)=>near(x,lamps[id][i][k],.006)))}
 assert.equal(CELLS,12);assert.equal(lamps.lens_datum.length,20)
})
test('the ball rises with the eye and is gone outside the beam',()=>{
 const from=(deg,far=600,turn=LINE)=>{const a=turn*Math.PI/180;return ballFrom([X-far*Math.cos(a),MID+far*Math.tan(deg*Math.PI/180),Z+far*Math.sin(a)])}
 near(from(PATH),0,1e-9);near(from(PATH+.425),.5,1e-9);near(from(PATH-.8,1500),-.9412,1e-3)
 assert.equal(from(PATH+1),null);assert.equal(from(PATH-1),null)
 assert.equal(from(PATH,600,LINE+25),null);assert.equal(ballFrom([X+50,MID+3,Z]),null)
 assert.ok(HALF>1)
})
