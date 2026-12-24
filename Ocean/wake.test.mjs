import assert from 'node:assert/strict'
import {history,metres,fade} from './wake.glsl.js'
for(const hz of [15,30,60]){
 const dt=1/hz,trail=history(),a=trail.tex.image.data
 // Metres of track to table index
 const at=d=>Math.round(d/metres)
 const tick=(speed,seconds)=>{for(let i=0;i<seconds*hz;i++)trail.step(speed,dt,false)}
 tick(0,1)
 assert.equal(Math.max(...a),0)
 tick(22,10)
 assert(a[at(75)]>130 && a[at(165)]<10)
 const initial=a[at(45)]
 trail.step(0,0,false)
 assert.equal(a[at(45)],initial)
 tick(0,1)
 assert(a[at(45)]>.95*initial && a[at(45)]<initial)
 tick(0,fade-1)
 assert(Math.abs(a[at(45)]/initial-Math.exp(-1))<.01)
 tick(0,6.2*fade)
 assert.equal(Math.max(...a),0)
 tick(32,4)
 assert(a[at(15)]>215 && a[at(110)]<8)
 console.log(hz,'Hz: start, pause, coast, fade and restart passed')
}
