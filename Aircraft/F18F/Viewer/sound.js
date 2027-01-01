// Sound of a twin-engine fighter for Web Audio. Independent of three.js, works in live and offline audio contexts.
// Two short recordings give the turbine whine. Roar, crackle, rumble and light-off are computed at start.
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),ss=(x,a,b)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}
const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
function buffer(ctx,x,rms){let e=0;for(const v of x)e+=v*v;const k=rms/Math.sqrt(e/x.length),b=ctx.createBuffer(1,x.length,ctx.sampleRate),o=b.getChannelData(0);for(let i=0;i<x.length;i++)o[i]=x[i]*k;return b}
// Close a signal into a loop: the extra tail fades into the start
function loop(x,n){const m=x.length-n,o=x.slice(0,n);for(let i=0;i<m;i++){const a=i/m*Math.PI/2;o[i]=x[i]*Math.sin(a)+x[n+i]*Math.cos(a)}return o}
// Overlapping random grains turn a few seconds of recording into a longer texture without an audible repeat
function grains(src,rate,n,seed){
 const r=rng(seed),g=Math.round(rate*.36),h=g>>1,o=new Float32Array(n);for(let p=0;p<n;p+=h){const s=Math.floor(r()*(src.length-g-1));for(let i=0;i<g;i++)o[(p+i)%n]+=src[s+i]*Math.sin(Math.PI*i/g)}return o}
// Jet noise: broad peak at f0, then steepened the way loud sound steepens in air. High pressure travels faster, so fronts turn into small shocks: crackle.
export function jetNoise(rate,sec,f0,steep,seed){
 const n=Math.round(rate*sec),N=n+Math.round(rate*.4),r=rng(seed),x=new Float32Array(N);let l1=0,l2=0,h1=0,h2=0,e=0,p1=0
 const a=1-Math.exp(-2*Math.PI*f0*1.5/rate),b=1-Math.exp(-2*Math.PI*f0*.45/rate)
 for(let i=0;i<N;i++){const w=r()*2-1;l1+=a*(w-l1);l2+=a*(l1-l2);h1+=b*(l2-h1);const v=l2-h1;h2+=b*.5*(v-h2);x[i]=v-h2;e+=x[i]*x[i]}
 e=Math.sqrt(e/N);for(let i=0;i<N;i++)x[i]/=e
 if(steep){const T=steep*rate/f0/10,y=new Float32Array(N);let j=0,t0=-1e9,v0=0            // arrival time of each sample, earlier when the pressure is high
  for(let i=0;i<N;i++){const t=i-T*x[i],v=x[i];if(t<=t0){if(v>v0)v0=v;continue}for(;j<=t&&j<N;j++)if(j>=0)y[j]=t0<-1e8?v:v0+(v-v0)*(j-t0)/(t-t0);t0=t;v0=v}
  for(;j<N;j++)y[j]=v0;x.set(y)}
 for(let i=0;i<N;i++){p1+=.0015*(x[i]-p1);x[i]-=p1}
 return loop(x,n)
}
export const SPEED=343
export function jetSound(ctx,out,rec){                    // rec: {idle, turbine} as decoded AudioBuffers
 const R=ctx.sampleRate,G=(v=0)=>{const g=ctx.createGain();g.gain.value=v;return g},F=(type,f,q=.7)=>{const b=ctx.createBiquadFilter();b.type=type;b.frequency.value=f;b.Q.value=q;return b},S=(b,at=0)=>{const s=ctx.createBufferSource();s.buffer=b;s.loop=true;s.start(0,at);return s}
 const n=Math.round(R*9),B={idle:buffer(ctx,grains(rec.idle.getChannelData(0),R,n,3),.1),turb:buffer(ctx,grains(rec.turbine.getChannelData(0),R,n,5),.1),roar:buffer(ctx,jetNoise(R,9.7,330,1.1,11),.1),burn:buffer(ctx,jetNoise(R,10.9,175,2.1,17),.1),low:buffer(ctx,jetNoise(R,7.3,48,0,23),.1),air:buffer(ctx,jetNoise(R,8.1,620,0,29),.1)}
 // Optional carrier recording. Preserve the original standalone mix without it.
 if(rec.exhaust){
  const flight=rec.exhaust.getChannelData(0)
  B.roar=buffer(ctx,grains(flight,R,n,41),.115)
  B.exhaust=buffer(ctx,grains(flight,R,n,89),.1)
 }
 // master: volume, gentle saturation so small speakers still suggest the deep part, limiter
 const vol=G(0),sat=ctx.createWaveShaper(),lim=ctx.createDynamicsCompressor(),c=new Float32Array(2049);for(let i=0;i<2049;i++){const x=i/1024-1;c[i]=Math.tanh((x+.06)*1.5)/1.5-Math.tanh(.09)/1.5}sat.curve=c;sat.oversample='2x';const dip=G(1)
 Object.assign(lim.threshold,{value:-9});lim.ratio.value=14;lim.knee.value=4;lim.attack.value=.003;lim.release.value=.18
 const dc=F('highpass',24),muf=F('lowpass',18000,.5);muf.connect(dc);dc.connect(dip).connect(sat).connect(vol).connect(lim).connect(out);const hitV=G(0)
 const E=[0,1].map(i=>{
  const pan=ctx.createStereoPanner?ctx.createStereoPanner():G(1),del=ctx.createDelay(1.2),air=F('lowpass',16000,.3);air.connect(del).connect(pan).connect(muf)
  const L={};const add=(k,b,...fx)=>{const s=S(B[b],i*3.1+.7),g=G();let p=s;for(const f of fx)p=p.connect(f);p.connect(g).connect(air);L[k]={s,g}}
  const wf=F('peaking',2600,.8);wf.gain.value=3;add('idle','idle',F('highpass',180));add('turb','turb',wf);add('roar','roar');const bf=F('highshelf',1800);bf.gain.value=3;add('burn','burn',bf);add('low','low');if(B.exhaust)add('exhaust','exhaust',F('lowpass',2400))
  return{pan,del,air,L,ab:0}})
 const wind=G();S(B.air).connect(F('bandpass',520,.5)).connect(wind).connect(muf)
 let V=.7;const to=(p,v,at,k=.06)=>p.setTargetAtTime(v,at,k)
 function pop(e,at,k){                                    // burner light-off: a soft pressure thump with a short burst of roar
  const o=ctx.createOscillator(),g=G(),b=ctx.createBufferSource(),h=G();o.frequency.setValueAtTime(88,at);o.frequency.exponentialRampToValueAtTime(31,at+.42);g.gain.setValueAtTime(.0001,at);g.gain.exponentialRampToValueAtTime(.42*k,at+.018);g.gain.exponentialRampToValueAtTime(.0006,at+.62);o.connect(g).connect(e.air);o.start(at);o.stop(at+.7)
  b.buffer=B.burn;h.gain.setValueAtTime(.0001,at);h.gain.exponentialRampToValueAtTime(2.6*k,at+.03);h.gain.exponentialRampToValueAtTime(.002,at+.5);b.connect(h).connect(e.air);b.start(at,2.2,.6)}
 return{bus:dc,impact:hitV,out,duck:(at,to_,back)=>{dip.gain.setTargetAtTime(to_,at,.004);dip.gain.setTargetAtTime(1,at+.10,back)},noise:(sec,f0,seed)=>buffer(ctx,jetNoise(R,sec,f0,0,seed),.1),
  setVolume(v,at=ctx.currentTime){V=v;to(vol.gain,v*v*1.25,at,.08);to(hitV.gain,v*v*2.04,at,.08)},
  // s: {engines:[{dry,ab}], dist, angle, pan, air, slow}. angle: 0 straight behind the jet, 180 in front of the nose. dist in metres.
  // n: speed of an engine that starts or stops, 0..1 of idle. Without it the engine runs.
  // Optional: inside (cockpit), cut (camera jumped: hide the pitch slide), quiet (do not play a light-off), front (level of the roar in front, 0 to 1).
  update(s,at=ctx.currentTime){
   const d=Math.max(2.5,s.dist),near=(13/(d+1.5))**.45,a=s.angle,g=(m,w)=>Math.exp(-(((a-m)/w)**2))
   const floor=s.front??.24,jet=floor+(1-floor)*Math.max(g(48,46),a<48?.70:0),whine=.42+.58*ss(a,55,150),hi=1500+8500*(.25+.75*g(52,50))*Math.exp(-d/160)
   to(muf.frequency,s.inside?620:s.slow?620:18000,at,s.cut?.01:.12);if(s.cut){to(dip.gain,0,at,.006);to(dip.gain,1,at+.04,.015)};to(wind.gain,s.air&&!s.inside?(s.slow?.05:.16):.012,at,.4)
   s.engines.forEach((e,i)=>{const q=E[i],L=q.L,x=e.dry,b=e.ab,h=s.slow?.55:1,n=e.n??1,k=near*h*n,sp=.3+.7*n
    to(q.air.frequency,hi,at,.1);s.cut?q.del.delayTime.setValueAtTime(clamp(d/SPEED,0,1.1),at+.03):to(q.del.delayTime,clamp(d/SPEED,0,1.1),at,.12);if(q.pan.pan)to(q.pan.pan,clamp(s.pan*.75+(i?.16:-.16),-1,1),at,.08)
    to(L.idle.g.gain,k*whine*(.62-.42*x),at);to(L.idle.s.playbackRate,(.92+.34*x+i*.007)*sp,at)
    to(L.turb.g.gain,k*whine*(.03+.30*x**1.6),at);to(L.turb.s.playbackRate,(.60+.38*x-i*.006)*sp,at)
    to(L.roar.g.gain,k*jet*(1.05*x**2.4*(1-.35*b)),at);to(L.roar.s.playbackRate,.80+.22*x,at)
    const f=b>0?.34+.66*Math.sqrt(b):0;to(L.burn.g.gain,k*jet*1.95*f,at,.05);to(L.burn.s.playbackRate,1.10-.12*b,at)
    to(L.low.g.gain,near*h*(.10*x*x+1.0*f)*(.55+.45*jet),at,.08)
    if(L.exhaust){
     // Throttle changes lead the wash. Keep the light-off transient separate.
     to(L.exhaust.g.gain,k*jet*(.29*x+.92*f),at,.18)
     to(L.exhaust.s.playbackRate,(.65+.27*x+.065*b+i*.009)*sp,at,.22)
     to(L.burn.g.gain,k*jet*1.32*f,at,.06)
     to(L.low.g.gain,k*(.31*x*x+.86*f)*(.55+.45*jet),at,.12)
    }
    if(b>.01&&q.ab<=.01&&!s.quiet)pop(q,at,k*(.5+.5*jet));q.ab=b})
  }}
}
export const wake=()=>{try{navigator.audioSession.type='playback'}catch{}}
