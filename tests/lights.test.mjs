// Checks the light table against the rules and measurements in Docs/Ford-Lights.md
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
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
