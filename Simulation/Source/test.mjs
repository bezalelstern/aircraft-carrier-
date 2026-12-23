// Checks of the flight model. Run: node test.mjs. Exits with an error if one fails.
import {launch,landing} from '../Web/sim.js'
const KT=.514444;let bad=0;const ok=(name,pass,info='')=>{console.log(pass?'pass':'FAIL',name,info);if(!pass)bad++}
const L=launch(),A=landing(),S=L.sum,R=A.sum
// Launch
const i0=Math.round(S.t0*60),iR=Math.round(S.rel*60)
ok('catapult end speed within 1% of the target',Math.abs(L.vdeck[iR]/S.endDeck-1)<.01,`${(L.vdeck[iR]/KT).toFixed(1)} of ${(S.endDeck/KT).toFixed(1)} kt over the deck`)
ok('mean acceleration agrees with speed squared over twice the stroke',Math.abs(L.vdeck[iR]/(S.rel-S.t0)/9.81/S.accel-1)<.03,`${(L.vdeck[iR]/(S.rel-S.t0)/9.81).toFixed(2)} and ${S.accel.toFixed(2)} g`)
ok('origin shifts under 3 cm before the stroke, from the nose squat',Math.abs(L.x[i0-2])<.03,`${(100*L.x[i0-2]).toFixed(1)} cm`)
ok('aircraft climbs away',L.z.at(-1)>100,`lowest ${S.minZ.toFixed(2)} m, end ${L.z.at(-1).toFixed(0)} m`)
// Landing
ok('stops within 0.5 m of the 100 m run',Math.abs(R.stopRun-100)<.5,`${R.stopRun.toFixed(2)} m`)
ok('catches wire 2 on target',R.wire===1)
let v=0;for(let i=Math.round(R.hit*60);i<Math.round(R.stop*60);i++)v+=A.g[i]*9.81/60
ok('recorded deceleration adds up to the speed lost',Math.abs(v/A.vdeck[Math.round(R.hit*60)]-1)<.02,`${v.toFixed(1)} of ${A.vdeck[Math.round(R.hit*60)].toFixed(1)} m/s`)
ok('parked on the wheels at the end',Math.abs(A.mc.at(-1)-.8)<.03&&Math.abs(A.z.at(-1))<.03,`main strut ${A.mc.at(-1).toFixed(2)}, height ${A.z.at(-1).toFixed(3)} m`)
for(const [aim,w] of[[-10,0],[-4,1],[0,1],[10,2],[22,-1]])ok(`touchdown ${aim} m gives ${w<0?'a bolter':'wire '+(w+1)}`,landing({aim}).sum.wire===w)
const B=landing({aim:22}).sum;ok('bolter leaves the angled deck flying',B.off&&B.low>0,`lowest point after the edge ${B.low.toFixed(2)} m`)
// Smaller time step, same answer
const L2=launch({dt:.0005}).sum,A2=landing({dt:.0005}).sum
ok('half the time step changes the launch by under 2 cm',Math.abs(L2.minZ-S.minZ)<.02,`${(100*(L2.minZ-S.minZ)).toFixed(1)} cm`)
ok('half the time step changes peak deceleration by under 1%',Math.abs(A2.peak/R.peak-1)<.01,`${(100*(A2.peak/R.peak-1)).toFixed(2)}%`)
// Range of the sliders
console.log('\nlaunch: weight t, wind kt, end airspeed kt, mean g, lowest point m')
for(const m of[20,26,30])for(const w of[10,25,40]){const s=launch({mass:m*1000,wind:w*KT}).sum;console.log(m,w,(s.endAir/KT).toFixed(0),s.accel.toFixed(2),s.minZ.toFixed(1))}
console.log('\nlanding: weight t, wind kt, approach kt, sink m/s, peak g, stop s')
for(const m of[16,19.5,21])for(const w of[10,25,40]){const s=landing({mass:m*1000,wind:w*KT}).sum;console.log(m,w,(s.approach/KT).toFixed(0),s.sink.toFixed(2),s.peak.toFixed(2),(s.stop-s.hit).toFixed(1))}
process.exit(bad?1:0)
