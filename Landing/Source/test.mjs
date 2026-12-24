// Checks of the landing mechanics. Run: node test.mjs. Exits with an error if one fails.
import {recover,impact,ROPE} from '../Web/recovery.js'
const KT=.514444;let bad=0;const ok=(name,pass,info='')=>{console.log(pass?'pass':'FAIL',name,info);if(!pass)bad++},f=(x,n=2)=>(+x).toFixed(n)
const A=recover(),S=A.sum
// wire
const i=impact(56.4),V=56.4,U=i.kink,e=i.tension/ROPE.EA,force=2*i.tension*V/Math.hypot(V,U),rate=2*ROPE.mu*Math.sqrt(ROPE.EA/ROPE.mu*e/(1+e))*V   // pull of both halves, and the momentum per second that the moving rope takes up
ok('pull of the struck wire equals the momentum given to the rope, within 1%',Math.abs(force/rate-1)<.01,`${f(force/1e3,1)} and ${f(rate/1e3,1)} kN`)
ok('bends reach the housings in about a tenth of a second',16/U>.08&&16/U<.12,`${f(16/U,3)} s at ${f(U,0)} m/s`)
const c=A.kink.findIndex(k=>k>0),h=A.kink.findIndex(k=>k>=16);ok('recorded bends move out from the hook',h>c&&(h-c)/60<.13)
// stop
let v=0;for(let k=Math.ceil(S.hit*60);k<Math.floor(S.stop*60);k++)v+=A.g[k]*9.81/60
ok('recorded deceleration adds up to the speed lost, within 3%',Math.abs(v/A.vdeck[Math.ceil(S.hit*60)]-1)<.03,`${f(v,1)} of ${f(A.vdeck[Math.ceil(S.hit*60)],1)} m/s`)
let worst=0;for(const mass of[16e3,19.5e3,21e3])for(const w of[10,25,40]){const q=recover({mass,wind:w*KT,rough:0}).sum;worst=Math.max(worst,Math.abs(q.stopRun-100));if(q.hit==null)worst=99}
ok('every weight and wind stops within 0.6 m of the 100 m run',worst<.6,`${f(worst)} m`)
const back=Math.max(...A.x)-A.x.at(-1);ok('the wire pulls the aircraft back 1 to 4 m',back>1&&back<4,`${f(back,1)} m`)
ok('parked on the wheels at the end',Math.abs(A.mc.at(-1)-.8)<.04&&Math.abs(A.z.at(-1))<.04&&A.vdeck.at(-1)===0,`strut ${f(A.mc.at(-1))}, height ${f(A.z.at(-1),3)} m`)
// touchdown point and line-up
for(const[aim,w]of[[-8,0],[0,1],[10,2],[22,-1]])ok(`touchdown ${aim} m gives ${w<0?'a bolter':'wire '+(w+1)}`,recover({aim,rough:0}).sum.wire===w)
const B=recover({aim:22,rough:0});ok('bolter flies off the angled deck',B.sum.off&&Math.min(...B.z.slice(Math.round(B.sum.off*60)))>-3&&B.z.at(-1)>50,`lowest ${f(Math.min(...B.z.slice(Math.round(B.sum.off*60))))} m`)
const L=recover({off:3,rough:0}).sum,R=recover({off:-3,rough:0}).sum;ok('3 m off center stops inside the landing area, on the same side',L.side>2&&L.side<9&&R.side<-2&&R.side>-9,`${f(L.side,1)} and ${f(R.side,1)} m`)
// pilot, deck and landing officer
ok('the same pass gives the same result',JSON.stringify(recover({seed:9}).sum)===JSON.stringify(recover({seed:9}).sum))
const T={};let clear=9,low=9,calm=0;for(let seed=1;seed<=150;seed++){if(recover({rough:0,seed}).sum.wave!=null)calm++
 const q=recover({rough:1,seed}),s=q.sum,k=s.wave!=null?'wave off':s.bolter?'bolter':'wire '+(s.wire+1);T[k]=(T[k]||0)+1;if(s.rampClear!=null)clear=Math.min(clear,s.rampClear);if(s.wave!=null)low=Math.min(low,Math.min(...q.z))}
ok('no wave-off in 150 calm passes',calm===0);ok('150 passes in the roughest setting: the hook always clears the stern',clear>.5,`closest ${f(clear)} m`);console.log('     results',JSON.stringify(T));ok('a waved-off aircraft never sinks into the deck',low>-.3,`lowest ${f(low)} m`)
const W=recover({waveAt:9.5});ok('signal at 9.5 s: no wire caught, climbs away',W.sum.why==='signal'&&W.sum.hit==null&&W.z.at(-1)>40,`end height ${f(W.z.at(-1),0)} m`)
process.exit(bad?1:0)
