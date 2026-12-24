// Arrested landing with a pilot, a moving deck and a real wire. It extends the flight model in Simulation/Web/sim.js.
// SI units, radians. Frame: the ship at rest on a calm sea. x is metres forward along the landing line from wire 1, y metres to
// port of the painted centre line, z metres above the calm deck. Values marked (est.) are engineering estimates.
import {F18} from '../../Simulation/Web/sim.js'
const G=9.81,RHO=1.225,KT=.514444,D2R=Math.PI/180
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const tab=(X,Y,x)=>{x=clamp(x,X[0],X[X.length-1]);let i=1;while(i<X.length-1&&X[i]<x)i++;return lerp(Y[i-1],Y[i],(x-X[i-1])/(X[i]-X[i-1]))}
// ---- landing gear, the same struts as sim.js. Heights and speeds are relative to the moving deck
const CC=[0,.2,.4,.6,.8,1],MZ=[-.40,-.323,-.229,-.122,-.006,.026],NZ=[-.277,-.208,-.139,-.07,0,.05]
const LEG={main:{Z:MZ,us:.394,U:.47,max:.426,c0:8e3,c1:6e4},nose:{Z:NZ,us:.277,U:.36,max:.327,c0:5e3,c1:3e4}}
const strutLoad=(L,z,v,Fs,n)=>{const u=-z;if(u<=0)return 0;const uc=Math.min(u,L.max),gas=Fs*(L.U-L.us)/(L.U-uc),dmp=(L.c0+L.c1*uc)*n*(v<0?v*v:-1.6*v*v);return Math.max(0,gas+dmp+(u>L.max?3e7*(u-L.max)-(v<0?2.5e5:0)*v:0))}
const comp=(L,z)=>tab(L.Z.map(q=>q-L.Z[0]),CC,-z)
const GS=3.5*D2R
// What the pass needs to know about an aircraft. nose: nose wheel ahead of the main wheels, main: main wheels ahead of the origin.
// CL0 and CD0 with landing flaps, aoa on speed, IZ yaw inertia (est.). go: pitch attitude after a bolter over the flight path, and its limit.
// fold: when the wings start to fold after the stop, and how long that takes. rest: seconds shown after the stop.
export const JET={f:F18,legs:LEG,nose:5.815,main:.1,CL0:.77,CD0:.09,CLmax:1.9,aoa:8.1*D2R,IZ:3.3e5,go:[10.5*D2R,13*D2R],fold:[5,6],rest:12}
// ---- the wire: 1 7/16 inch steel rope
export const ROPE={mu:5.3,EA:5e7}                                  // kg per metre, stiffness in N (est.)
const CL_=Math.sqrt(ROPE.EA/ROPE.mu)                               // speed of a stretch wave
export function impact(V){                                         // a hook at V m/s bends the wire: strain, tension and the speed of the two kinks
  let a=0,b=.02;for(let i=0;i<40;i++){const e=(a+b)/2,q=Math.sqrt(e*(1+e));CL_*Math.sqrt(Math.max(0,2*e*q-e*e))<V?a=e:b=e}
  const e=(a+b)/2;return{tension:ROPE.EA*e,kink:CL_*(Math.sqrt(e*(1+e))-e)}
}
// ---- sea and air. One slider, 0 to 1. The same seed always gives the same pass
function weather(rough,seed,wind){
  let a=(seed*2654435761+12345)>>>0;const rnd=()=>{a=(a+0x6D2B79F5)|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}
  const P=[...Array(24)].map(rnd),S=(t,T,p)=>Math.sin(6.28318*(t/T+p))
  const heave=t=>rough*1.2*(.62*S(t,9.4,P[0])+.38*S(t,7.1,P[1])),pitch=t=>rough*.65*D2R*(.6*S(t,8.3,P[2])+.4*S(t,6.2,P[3]))
  const roll=t=>rough*1.2*D2R*(.7*S(t,14.5,P[4])+.3*S(t,11,P[5]))
  // gusts that travel with the wind, plus the wake of the ship: air sinks behind the island and rises again far aft (est.)
  const g=(t,k,A)=>A*(.45*S(t,3.7,P[k])+.35*S(t,2.1,P[k+1])+.2*S(t,1.1,P[k+2])),wake=x=>wind*tab([-700,-420,-260,-150,-75,-30,20],[0,.018,.012,-.050,-.062,-.022,0],x)
  return{rnd:P,wake,heave,pitch,roll,up:(t,x)=>g(t,8,.25+1.5*rough)+wake(x),along:(t,x)=>g(t,12,.3+1.7*rough)-wind*tab([-300,-160,-60,40],[0,.05,.07,0],x),side:t=>g(t,16,.15+.9*rough)}
}
const KEYS=['x','y','z','th','yaw','roll','vair','vdeck','sink','g','mc','nc','hook','flaps','pitch','ail','rudder','ab','thr','fold','ev','hx','hy','hz','run','tension','kink','since','ball','lineup','heave','dpitch','droll']

// xs: ship position of wire 1, used for deck motion. yc: middle of the wires, metres to port of the centre line. waveAt: time of a wave-off signal
export function recover({mass=19500,wind=25*KT,aim=0,off=0,rough=.25,seed=1,wires=[0,12.27,25.18],half=16,yc=-.58,deckEnd=183,runout=100,xs=61.45,pitchX=165,ramp=-58,lens=[102,40],waveAt=null,lead=13,plane=JET}={}){
  const{f,legs,nose:NOSE,main:MAIN,CL0,CD0,CLmax,aoa:AOA,IZ,go:GO}=plane,W=weather(rough,seed,wind),[cx,cz]=f.cg,Fn=mass*G*cx/NOSE,Fm=mass*G-Fn,q0=.5*RHO*f.S
  const deckH=(x,t)=>W.heave(t)+W.pitch(t)*(xs+x*.987-pitchX)             // pitch is positive with the bow up
  const deckV=(x,t)=>(deckH(x,t+.005)-deckH(x,t-.005))/.01
  // trimmed approach in still air behind the ship
  let Va=70,T0=5e4,th0=0,gam=0;for(let i=0;i<40;i++){gam=Math.atan((Va-wind)*Math.tan(GS)/Va);th0=AOA-gam;const CL=CL0+f.CLa*AOA,CD=CD0+f.kInd*CL*CL
    T0=(mass*G*Math.sin(-gam)+q0*Va*Va*CD)/Math.cos(AOA);Va=Math.sqrt((mass*G*Math.cos(gam)-T0*Math.sin(AOA))/(q0*CL))}
  const vx=Va-wind,vz=-vx*Math.tan(GS),c0=Math.cos(th0),n0=Math.sin(th0),aH=(f.hookA0+f.hookA1)*D2R
  const tip=(th,h=aH)=>{const c=Math.cos(th),n=Math.sin(th);return[f.hookPin[0]*c-f.hookPin[1]*n-f.hookR*Math.cos(h+th),f.hookPin[0]*n+f.hookPin[1]*c-f.hookR*Math.sin(h+th)]}
  const cgOf=th=>[cx*Math.cos(th)-cz*Math.sin(th),cx*Math.sin(th)+cz*Math.cos(th)],tip0=tip(th0),cg0=cgOf(th0),target=wires[0]+8
  const zI=x=>-(x-target+tip0[0]-cg0[0])*Math.tan(GS)-tip0[1]+cg0[1]      // centre of gravity height on the marked path
  const lensD=x=>Math.max(15,lens[0]-x)
  const sum={mass,wind,rough,seed,approach:Va,closure:vx,wire:-1,bolter:false,wave:null,why:null,td:null,hit:null,stop:null,off:null,rampClear:null,peak:0,tmax:0,touch:null,sinkTd:null}

  function start(){
    const r=W.rnd,x=target-tip0[0]+cg0[0]-vx*lead
    return{t:0,x,z:zI(x)+aim*Math.tan(GS)+(r[6]-.5)*(3+5*rough),th:th0,vx,vz,om:0,y:off+(r[7]-.5)*(5+7*rough),vy:0,yaw:0,wz:0,roll:0,T:T0,es:0,ev:0,dl:0,free:false,td:null,hit:null,stop:null,wave:null,offT:null,hb:null,vb:0,tipX:null,ten:0,mc:0,nc:0,g:0,N:0}
  }
  // one millisecond. Tc is the tension that the arresting engine holds, or null before the wire is caught
  function step(s,Tc,dt=.001){
    const t=s.t,c=Math.cos(s.th),n=Math.sin(s.th),o=(x,z)=>[x*c-z*n,x*n+z*c]
    const air=!s.td,Vx=s.vx+wind+(s.stop?0:W.along(t,s.x)),Vz=s.vz-(s.stop?0:W.up(t,s.x))*(s.td?.2:1),V=Math.hypot(Vx,Vz),ga=Math.atan2(Vz,Vx),al=s.th-ga
    // ---- pilot: sees the ball a little late. Flaps correct the lift directly, pitch and power follow, as in the Navy's landing mode PLM (est.)
    let cmd=null,Tw=s.T
    const err=s.z-zI(s.x),e=err-aim*Math.tan(GS),ed=s.vz+s.vx*Math.tan(GS);s.es+=(e-s.es)*dt/.35;s.ev+=(ed-s.ev)*dt/.25;if(air&&s.wave==null)s.dl+=(clamp(-.050*s.es-.115*s.ev,-.20,.20)-s.dl)*dt/.18;else s.dl*=1-3*dt
    if(s.wave!=null&&!s.hit){cmd=clamp(ga+AOA+1.2*D2R,th0-.01,GO[1]);Tw=t>s.wave+.35?f.mil:s.T}
    else if(air){const near=clamp((-60-s.x)/60,.35,1);cmd=th0-clamp((.006*s.es+.014*s.ev)*near+.8*W.wake(s.x+25)/Va,-.05,.05);Tw=T0+mass*(.55*(Va-Vx)-.10*s.es-.30*s.ev)}
    else if(!s.hit){Tw=f.ab;if(t>s.td+.7)cmd=Math.min(GO[0]+Math.max(ga,0),GO[1])}
    else Tw=s.vx<vx*.45?f.idle:f.mil
    if(s.stop)Tw=f.idle
    s.T+=(clamp(Tw,f.idle,f.ab)-s.T)*dt*(s.stop?1.6:air&&s.wave==null?2.4:s.hit&&s.vx<vx*.45?1.6:1.2)
    const q=q0*V*V,CL=clamp(CL0+s.dl+f.CLa*al,-.5,CLmax)*(s.stop?0:1),CD=CD0+f.kInd*CL*CL,cg=Math.cos(ga),sg=Math.sin(ga),Tn=s.stop?0:s.T
    let X=Tn*c-(s.stop?0:q*CD*cg+q*CL*sg),Z=Tn*n+q*CL*cg-(s.stop?0:q*CD*sg)-mass*G,M=0,Y=0,Mz=0
    const at=(x,z,fx,fz)=>{const[a,b]=o(x-cx,z-cz);X+=fx;Z+=fz;M+=a*fz-b*fx}
    // ---- wheels: strut load, rolling drag and side grip
    const vG=Math.max(1.5,Math.abs(s.vx))
    const wheel=(L,x,Fs,k)=>{const[a,b]=o(x-cx,L.Z[0]-cz),X_=s.x+a;if(X_>deckEnd)return 1
      const h=s.z+b-deckH(X_,t),v=s.vz+a*s.om-deckV(X_,t),F=strutLoad(L,h,v,Fs,k);if(F>0){at(x,L.Z[0],-F*(Math.abs(s.vx)<.03?0:.02*Math.sign(s.vx)),F);const slip=Math.atan((s.vy+(x-cx)*s.wz)/vG)-s.yaw,fy=-.75*F*Math.tanh(9*slip);Y+=fy;Mz+=(x-cx)*fy;s.N+=F}return h}
    s.N=0;const hm=wheel(legs.main,MAIN,Fm,2),hn=wheel(legs.nose,NOSE,Fn,1);if(!s.td&&s.N>0){s.td=t;sum.td??=t;s.sinkTd=-(s.vz-deckV(s.x,t))}
    // ---- hook: held down by its damper, strikes the deck, may bounce, then trails on it
    const p=[s.x-cgOf(s.th)[0],s.z-cgOf(s.th)[1]],[hx,hz]=o(...f.hookPin),px=p[0]+hx,pz=p[1]+hz,free=pz-f.hookR*Math.sin(aH+s.th),dk=deckH(px-1,t)
    let tz=free-dk;if(tz<0||s.hb!=null){if(s.hb==null){s.hb=0;s.vb=.32*Math.abs(s.vz-deckV(px,t));s.touch=t}s.vb-=38*dt;s.hb=Math.max(0,s.hb+s.vb*dt);if(s.hb===0)s.vb=Math.max(0,-.25*s.vb-.05);tz=Math.max(tz,s.hb)}
    const tipAt=h=>px-Math.sqrt(Math.max(0,f.hookR**2-(pz-h)**2)),yh=s.y-(cx+6)*s.yaw
    let tx=tipAt(dk+tz);if(!s.hit&&s.tipX!=null)for(let i=0;i<wires.length;i++)if(s.tipX<wires[i]&&tx>=wires[i]&&tz<.15&&Math.abs(yh-yc)<half-2){s.hit=t;s.wire=i;s.hA=tz;s.imp=impact(s.vx);s.ten=s.imp.tension;s.reach=0;s.phase=0;s.yw=yh}
    s.tipX=tx;s.run=0
    // ---- wire: two kinks run to the housings, then the engine holds the tension. Each half pulls toward its own housing
    if(s.hit!=null){
      tx=tipAt(dk+s.hA);const run=Math.max(0,tx-wires[s.wire]),k=t-s.hit;s.run=run;s.reach=Math.min(half+3,s.reach+s.imp.kink*dt)
      const want=pz-dk-f.hookR*Math.min(1,(s.hA-.1)/Math.max(run,3));s.hA+=(clamp(want,.04,pz-dk)-s.hA)*dt*(s.stop?0:5)
      const hold=s.stop?20e3*Math.exp(-(t-s.stop)/.6)*(t<s.stop+2.2?1:0):k<.10?s.imp.tension:(Tc||0)*lerp(1.12,.93,clamp(run/runout,0,1));s.ten+=(hold-s.ten)*dt/(s.stop?.07:.09)
      const a1=Math.min(s.reach,half-(yh-yc)),a2=Math.min(s.reach,half+(yh-yc)),l1=Math.hypot(run,a1)||1,l2=Math.hypot(run,a2)||1
      const fx=-s.ten*(run/l1+run/l2),fy=s.reach<half?0:s.ten*(a1/l1-a2/l2);if(!(s.stop&&t>s.stop+2.2)){at(...f.hookPin,fx,fx*.05);Y+=fy;Mz+=(cx+6)*(s.yaw*fx-fy)}
      s.phase+=Math.PI*Math.sqrt(Math.max(2e4,s.ten)/ROPE.mu)/Math.hypot(run,half)*dt
    }
    // ---- pitch, roll, line-up
    const lim=q*f.cbar*f.ctl;let u=-1.1*f.I*s.om*Math.min(1,V/70);if(cmd!=null)u=f.I*(3.2*(cmd-s.th)-3.4*s.om);M+=clamp(u,-lim,lim)*(s.stop?0:1);s.ctl=lim>1?clamp(u,-lim,lim)/lim:0
    if(air||s.N===0){const near=s.wave!=null?0:1,rc=clamp((.030*(s.y-off)+.115*s.vy)*near+(s.wave!=null?.08*s.vy:0),-.24,.24);s.rc=rc;s.roll+=(rc-s.roll)*dt*2.6;Y+=-mass*G*Math.tan(s.roll)+mass*.35*W.side(t);s.yaw+=(Math.atan2(s.vy,Vx)*.6-s.yaw)*dt*2;s.wz=0}
    else s.roll+=((s.td?0:0)-s.roll)*dt*7
    s.vy+=Y/mass*dt;s.y+=s.vy*dt;if(s.N>0){s.wz+=Mz/IZ*dt-s.wz*.8*dt;s.yaw+=s.wz*dt}
    if(s.stop){const br=2.2*ease((t-s.stop-.5)/.8),v=s.vx+X/mass*dt;s.vx=Math.abs(v)<=br*dt+.0004?0:v-Math.sign(v)*br*dt;if(t>s.stop+3)s.vx=0;s.vy*=1-6*dt;s.wz*=1-6*dt}else s.vx+=X/mass*dt
    s.vz+=Z/mass*dt;s.om+=M/f.I*dt;s.x+=s.vx*dt;s.z+=s.vz*dt;s.th+=s.om*dt;s.g=X/mass/G
    Object.assign(s,{V:Vx,mc:comp(legs.main,hm),nc:comp(legs.nose,hn),p,px,pz,tz:s.hit!=null?s.hA:tz,tx,yh,dk,err})
    // ---- landing officer: watches the ball, the line-up and the height over the stern
    const d=ramp-tx;if(air&&s.wave==null){
      if(waveAt!=null&&t>=waveAt){s.wave=t;s.why='signal'}
      else if(d>35&&d<330){const a=err/lensD(s.x)/D2R,eta=d/vx,clr=(dk+tz)-deckH(ramp,t)-deckV(ramp,t)*Math.min(.9,eta)-d*Math.tan(GS)+(s.vz-vz)*Math.min(1.2,eta);if(a<-.75||d<165&&clr<1.7)s.wave=t,s.why='low';else if(a>.95)s.wave=t,s.why='high';else if(d<170&&Math.abs(s.y+s.vy*1.2)>4.6)s.wave=t,s.why='lineup'}}
    if(sum.rampClear==null&&tx>=ramp)sum.rampClear=dk+tz-deckH(ramp,t)
    if(s.td&&!s.offT&&p[0]>deckEnd)s.offT=t
    s.t+=dt;return s
  }
  // hook angle that puts the hook point at a given height
  const hookProp=(z,pin,th)=>clamp((Math.asin(clamp((pin-z)/f.hookR,-1,1))/D2R-th/D2R-f.hookA0)/f.hookA1,0,1)
  const rec={fps:60};for(const k of KEYS)rec[k]=[]
  function push(s){
    const t=s.t,k=s.stop!=null?t-s.stop:-1,up=ease((k-2.2)/1.8),h=deckH(s.p[0],t),hk=s.hit==null&&s.wave!=null&&t>s.wave+6?1-ease((t-s.wave-6)/2):hookProp(s.dk+s.tz,s.pz,s.th)*(1-up),ha=(f.hookA0+f.hookA1*hk)*D2R+s.th,on=s.hit!=null&&k<2.3
    const r={x:s.p[0],y:s.y,z:s.p[1]-h,th:s.th-W.pitch(t),yaw:s.yaw,roll:s.roll,vair:s.vx+wind,vdeck:Math.max(0,s.vx),sink:-(s.vz-(s.td?deckV(s.x,t):0)),g:s.hit!=null&&s.stop==null?-s.g:s.td&&s.hit==null?s.g:0,mc:s.mc,nc:s.nc,hook:hk,flaps:s.stop!=null?1-ease((k-4)/3):1,
      pitch:clamp(s.ctl*1.6+.05,-1,1)*(s.stop!=null?0:1),ail:s.td?0:clamp((s.rc-s.roll)*7,-1,1),rudder:s.td?0:clamp(-s.vy*.12,-.5,.5),ab:s.T>f.mil?(s.T-f.mil)/(f.ab-f.mil):0,thr:clamp((s.T-f.idle)/(f.mil-f.idle),0,1),fold:s.stop!=null?ease((k-plane.fold[0])/plane.fold[1]):0,
      ev:s.stop!=null?(k<2.4?6:7):s.hit!=null?5:s.wave!=null?(t<s.wave+3?10:11):s.offT?9:s.td?8:4,hx:on?s.px-f.hookR*Math.cos(ha):0,hy:s.yh,hz:on?s.pz-f.hookR*Math.sin(ha)-s.dk:0,run:s.run,tension:s.hit!=null&&k<2.3?s.ten:0,kink:s.hit!=null?s.reach:0,since:s.phase||0,
      ball:s.err/lensD(s.x)/D2R,lineup:s.y,heave:W.heave(t),dpitch:W.pitch(t),droll:W.roll(t)}
    for(const q of KEYS)rec[q].push(r[q])
  }
  const s=start();let Tc=null
  const upTo=(s,end,Tc,record,dt)=>{while(s.t<end){step(s,Tc,dt);if(record&&s.t*60>=rec.x.length)push(s);if(record===2&&s.hit!=null)return;if(s.hit!=null&&s.stop==null&&s.vx<=.05){s.stop=s.t;s.xs=s.x;s.stopRun=s.run;if(!record)return}}}
  upTo(s,lead+16,null,2)
  if(s.hit!=null){                                                  // the engine picks the tension that stops this weight and speed in the set run
    const keep=JSON.stringify(s);const go=(T,dt)=>{const q=JSON.parse(keep);upTo(q,q.t+7,T,0,dt);return q.stop?q.stopRun:400}
    let a=3e4,b=6e5,A=400,B=go(b,.002);for(let i=0;i<14&&Math.min(A-runout,runout-B)>.15;i++){const m=i<3||i%3===2?(a+b)/2:clamp(a+(A-runout)/(A-B)*(b-a),a+.04*(b-a),b-.04*(b-a)),r=go(m,.002);r<runout?(b=m,B=r):(a=m,A=r)}Tc=A-runout<runout-B?a:b
    let end=lead+22;while(s.t<end){upTo(s,s.t+.05,Tc,1);if(s.stop!=null)end=s.stop+plane.rest;if(s.stop==null){sum.peak=Math.max(sum.peak,-s.g);sum.tmax=Math.max(sum.tmax,s.ten)}}
  }
  for(const k of['g','tension']){const a=rec[k],b=Float32Array.from(a);for(let i=0;i<a.length;i++){let q=0,n=0;for(let j=Math.max(0,i-2);j<=Math.min(a.length-1,i+2);j++){q+=b[j];n++}a[i]=q/n}}
  Object.assign(sum,{wire:s.wire??-1,bolter:s.hit==null&&s.wave==null,wave:s.hit==null?s.wave:null,why:s.why,td:s.td,hit:s.hit,stop:s.stop,off:s.offT,hold:Tc,stopRun:s.stopRun,kink:s.imp?.kink,sinkTd:s.sinkTd,offset:s.hit!=null?s.yw:null,side:s.y})
  return{...rec,sum}
}
