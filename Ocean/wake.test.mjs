import assert from 'node:assert/strict'
import {history} from './wake.glsl.js'
for(const hz of [15,30,60]){
 const dt=1/hz,trail=history(),a=trail.tex.image.data
 const tick=(speed,seconds)=>{for(let i=0;i<seconds*hz;i++)trail.step(speed,dt,false)}
 tick(0,1)
 assert.equal(Math.max(...a),0)
 tick(22,10)
 assert(a[90]>130 && a[140]<10)
 const initial=a[45]
 trail.step(0,0,false)
 assert.equal(a[45],initial)
 tick(0,1)
 assert(a[45]>.90*initial && a[45]<initial)
 tick(0,38)
 assert(Math.abs(a[45]/initial-Math.exp(-1))<.01)
 tick(0,240)
 assert.equal(Math.max(...a),0)
 tick(32,4)
 assert(a[20]>220 && a[95]<8)
 console.log(hz,'Hz: start, pause, coast, fade and restart passed')
}
