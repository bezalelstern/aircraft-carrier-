// Carrier sounds for the launch and the landing: catapult, deflector, tires, arresting wire, aircraft mechanisms, wind and sea.
// Everything is computed. Pitch and level follow speeds from the flight model. Independent of three.js.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),SPEED=343
export function deckSound(ctx,bus,noise,eng,sampled=false){                 // bus: node after the engine sound's own filter. noise(sec,f0,seed): seamless noise buffer
 const R=ctx.sampleRate,G=(v=0)=>{const g=ctx.createGain();g.gain.value=v;return g},F=(t,f,q=.7)=>{const b=ctx.createBiquadFilter();b.type=t;b.frequency.value=f;b.Q.value=q;return b}
 const loop=b=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.start(0,Math.random()*0+1);return s},osc=(t,f)=>{const o=ctx.createOscillator();o.type=t;o.frequency.value=f;o.start();return o}
 let sd=7;const rnd=()=>(sd=(sd*16807)%2147483647)/1073741823.5-1
 const make=(sec,fn)=>{const n=Math.round(sec*R),b=ctx.createBuffer(1,n,R),o=b.getChannelData(0);let m=0;for(let i=0;i<n;i++){o[i]=fn(i/R,i);m=Math.max(m,Math.abs(o[i]))}const f=Math.round(R*.01);for(let i=0;i<n;i++)o[i]*=.9/m*Math.min(1,(n-i)/f);return b}
 const ring=(f,d,a)=>t=>f.reduce((s,q,i)=>s+a[i]*Math.sin(6.28318*q*t+i*1.7)*Math.exp(-t/d[i]),0);let lp=0,lq=0
 const metal=ring([212,347,503,781,1190,1833,2740],[.34,.30,.22,.16,.11,.07,.04],[.7,1,.8,.7,.5,.4,.3]),small=ring([890,1420,2210,3370,4900],[.07,.06,.05,.03,.02],[1,.8,.7,.5,.4]),cable=ring([88,139,203,318,497,802,1290],[1.0,.8,.62,.45,.3,.2,.12],[1,.9,.8,.6,.45,.35,.25])
 const thud=(a,b,d)=>{let p=0;return t=>{p+=6.28318*(b+(a-b)*Math.exp(-t/.05))/R;return Math.sin(p)*Math.exp(-t/d)}},nz=(k)=>{let y=0;return()=>y+=k*(rnd()-y)}
 const HIT={}
 {const a=thud(120,36,.20),n=nz(.06);HIT.thump=make(.9,t=>a(t)+n()*2.4*Math.exp(-t/.09))}
 {const a=thud(95,30,.30),n=nz(.12);HIT.brake=make(1.5,t=>a(t)*1.1+metal(t)*.42+n()*2.2*Math.exp(-t/.13))}
 {const n=nz(.5);HIT.clank=make(1.1,t=>metal(t)*.5+n()*Math.exp(-t/.012))}
 {const n=nz(.6);HIT.latch=make(.3,t=>small(t)*.4+n()*.8*Math.exp(-t/.008))}
 {const n=nz(.45);let p=0;HIT.wire=make(2.4,t=>{p+=6.28318*(190+2900*Math.exp(-t/.075))/R;return cable(t)*.42+Math.sin(p)*.42*Math.exp(-t/.14)+n()*1.1*Math.exp(-t/.018)})}
 {let p=0;HIT.chirp=make(.42,t=>{lp+=.20*(rnd()-lp);lq+=.05*(lp-lq);p+=6.28318*(980-900*t+260*lp)/R;const e=Math.min(1,t/.006)*Math.exp(-t/.085);return(Math.sin(p)*.55+(lp-lq)*1.6)*e})}
 // the landing blow: crack, body, deep boom, then the steel deck ringing. Driven into saturation so that it is dense, not only loud.
 {const n=nz(.62),m1=nz(.075),m2=nz(.018);let p=0,q=0;const deck=ring([61,94,143,226,338,517],[.62,.55,.42,.30,.2,.13],[1,.9,.7,.5,.32,.2]);HIT.slam=make(2.0,t=>{const f=44+150*Math.exp(-t/.040);p+=6.28318*f/R;q+=6.28318*f*1.98/R
  const crack=n()*1.5*Math.exp(-t/.016),a=m1(),b=m2(),smack=(a-b)*11*Math.exp(-t/.10),boom=(Math.sin(p)*1.1+Math.sin(q)*.5)*Math.exp(-t/.24)
  return Math.tanh((crack+smack+boom+deck(t)*.30*(1-Math.exp(-t/.012))+metal(t)*.22)*1.9)})}
 // a place in the scene: level, delay, distance filter and direction
 const place=()=>{const i=G(1),l=F('lowpass',9000,.3),d=ctx.createDelay(1.2),g=G(1),p=ctx.createStereoPanner?ctx.createStereoPanner():G(1);i.connect(l).connect(d).connect(g).connect(p).connect(bus);return{i,l,d,g,p}}
 const clip=ctx.createWaveShaper(),cv=new Float32Array(2049);for(let i=0;i<2049;i++){const x=(i/1024-1);cv[i]=.94*Math.tanh(x*1.5)/Math.tanh(1.5)}clip.curve=cv;const slamP=place();slamP.p.disconnect();slamP.p.connect(eng.impact);eng.impact.connect(clip).connect(eng.out)
 const P={cat:place(),jbd:place(),jet:place(),wire:place()},N={mid:noise(6.1,520,41),low:noise(7.7,90,43),hi:noise(5.3,1500,47)},C={}
 const layer=(k,at,src,...fx)=>{const g=G();let p=src;for(const f of fx)p=p.connect(f);p.connect(g).connect(at);C[k]={src,g,fx}}
 layer('emals1',P.cat.i,osc('sawtooth',30),F('lowpass',600));layer('emals2',P.cat.i,osc('triangle',60));layer('track',P.cat.i,loop(N.low))
 layer('hyd',P.jbd.i,osc('sawtooth',172),F('bandpass',690,3));layer('hydn',P.jbd.i,loop(N.hi),F('bandpass',1300,1.2))
 layer('motor',P.jet.i,osc('sawtooth',310),F('bandpass',930,2.5));layer('roll',P.jet.i,loop(N.low));layer('scrape',P.jet.i,loop(N.hi),F('bandpass',2600,1.6))
 layer('pay',P.wire.i,loop(N.mid),F('bandpass',300,2.2));layer('groan',P.wire.i,osc('sawtooth',34),F('lowpass',240))
 layer('wind',bus,loop(N.mid),F('bandpass',420,.45));layer('sea',bus,loop(N.low),F('lowpass',700));layer('cabin',bus,loop(N.hi),F('bandpass',1100,.6))
 const to=(p,v,at,k=.05)=>p.setTargetAtTime(v,at,k),L=(k,v,at,t)=>to(C[k].g.gain,v,at,t)
 return{trapInput:P.jet.i,
  // the blow bypasses the limiter and pushes the other sounds down for a moment
  slam(gain,at,rate=1,inside=false){eng.duck(at,.30,.16);const s=ctx.createBufferSource(),g=G(gain);s.buffer=HIT.slam;s.playbackRate.value=rate;slamP.l.frequency.setValueAtTime(inside?700:Math.max(2500,slamP.f||9000),at);s.connect(g).connect(slamP.i);s.start(at)},
  hit(name,where,gain=1,at=ctx.currentTime,rate=1){const s=ctx.createBufferSource(),g=G(gain);s.buffer=HIT[name];s.playbackRate.value=rate;s.connect(g).connect(P[where].i);s.start(at)},
  // s: places {cat,jbd,jet,wire:{dist,pan}}, speeds {shuttle,jbd,gear,flaps,fold,hook,pay} per second, roll m/s on deck, scrape 0..1, wind m/s, inside, slow, cut
  update(s,at=ctx.currentTime){
   {const w=s.places.jet,d=Math.max(3,w.dist);slamP.f=1200+10000*Math.exp(-d/130);to(slamP.g.gain,s.inside?.85:(17/(d+2))**.35,at,.03);s.cut?slamP.d.delayTime.setValueAtTime(clamp(d/SPEED,0,1.1),at):to(slamP.d.delayTime,clamp(d/SPEED,0,1.1),at,.05);if(slamP.p.pan)to(slamP.p.pan,clamp(w.pan*.5,-1,1),at)}
   for(const k in P){const q=P[k],w=s.places[k],d=Math.max(3,w.dist),own=k==='jet'&&s.inside;to(q.g.gain,(13/(d+2))**.6*(s.inside?(own?.9:.45):1),at,s.cut?.01:.06);to(q.l.frequency,s.inside?(own?850:500):900+9000*Math.exp(-d/130),at);s.cut?q.d.delayTime.setValueAtTime(clamp(d/SPEED,0,1.1),at+.03):to(q.d.delayTime,clamp(d/SPEED,0,1.1),at,.12);if(q.p.pan)to(q.p.pan,clamp(w.pan*.8,-1,1),at)}
   const h=s.slow?.7:1,v=s.speeds,b=clamp(v.shuttle/70,0,1.05);to(C.emals1.src.frequency,30+6.4*v.shuttle,at,.03);to(C.emals2.src.frequency,60+12.8*v.shuttle,at,.03);to(C.emals1.fx[0].frequency,350+1900*b,at)
   const m=v.shuttle>.4?1:0;L('emals1',h*m*(.07+.10*b),at,m?.03:.02);L('emals2',h*m*(.055+.075*b),at,m?.03:.02);L('track',h*m*1.4*b,at)
   const j=Math.min(1,Math.abs(v.jbd)*2.6);L('hyd',.085*j,at,.08);L('hydn',.10*j,at,.08)
   const mo=Math.min(1,Math.abs(v.gear)*4+Math.abs(v.fold)*4+Math.abs(v.flaps)*2.2+Math.abs(v.hook)*.8);L('motor',.11*mo,at,.07);to(C.motor.src.frequency,235+90*mo,at,.15)
   L('roll',h*1.5*clamp(s.roll/70,0,1),at);L('scrape',h*.35*s.scrape,at,.03)
   const p=clamp(v.pay/65,0,1.1);to(C.pay.fx[0].frequency,170+1500*p,at,.05);L('pay',h*(sampled?.58:1.7)*Math.sqrt(p)*(p>.01),at);to(C.groan.src.frequency,28+62*p,at,.05);L('groan',h*(sampled?.08:.30)*p,at)
   const w=clamp(s.wind/20,0,1.2);L('wind',s.inside?.02:.035+.10*w*w,at,.3);L('sea',s.inside?0:.11,at,.4);L('cabin',s.inside?.11:0,at,.08)}
 }
}
