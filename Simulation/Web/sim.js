// Flight model for one F/A-18F, in the ship's frame. Three degrees of freedom: along the track, height and pitch.
// SI units, angles in radians. x is metres forward along the track, z is metres above the deck, for the aircraft origin
// (the point on the parked ground plane between the main wheels). Values marked (est.) are engineering estimates.
const G=9.81,RHO=1.225,KT=.514444,D2R=Math.PI/180
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x)),lerp=(a,b,t)=>a+(b-a)*t,ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const tab=(X,Y,x)=>{x=clamp(x,X[0],X[X.length-1]);let i=1;while(i<X.length-1&&X[i]<x)i++;return lerp(Y[i-1],Y[i],(x-X[i-1])/(X[i]-X[i-1]))}
export const F18={S:46.45,I:250000,cg:[.6,2],              // wing area; pitch inertia (est.); centre of gravity (est.)
  CLa:4.2,kInd:.12,cbar:3.5,ctl:.35,                       // lift slope, induced drag, chord, control power (est.)
  mil:125e3,ab:196e3,idle:12e3,                            // total thrust of two F414 engines, N
  bar:[6.62,.05],barPin:[6.06,.53],hookPin:[-4.24,1.365],hookR:1.883,hookA0:-9.2,hookA1:68}
// Wheel contact height against strut compression, measured on the rigged model
const CC=[0,.2,.4,.6,.8,1],MZ=[-.40,-.323,-.229,-.122,-.006,.026],MX=[.267,.16,.093,.024,0,-.004],NZ=[-.277,-.208,-.139,-.07,0,.05]
const LEG={main:{Z:MZ,us:.394,U:.47,max:.426,c0:8e3,c1:6e4},nose:{Z:NZ,us:.277,U:.36,max:.327,c0:5e3,c1:3e4}}
function leg(L,z,v,Fs,n){                                  // z: height of the extended wheel's contact point, v: its rate
  const u=-z;if(u<=0)return 0
  const uc=Math.min(u,L.max),gas=Fs*(L.U-L.us)/(L.U-uc),dmp=(L.c0+L.c1*uc)*n*(v<0?v*v:-1.6*v*v)
  const stop=u>L.max?3e7*(u-L.max)-(v<0?2.5e5:0)*v:0
  return Math.max(0,gas+dmp+stop)
}
const comp=(L,z)=>tab(L.Z.map(q=>q-L.Z[0]),CC,-z)
export function hookProp(tipZ,pinZ,theta){                 // hook angle that puts the hook point at a given height
  const a=Math.asin(clamp((pinZ-tipZ)/F18.hookR,-1,1))/D2R;return clamp((a-theta/D2R-F18.hookA0)/F18.hookA1,0,1)
}
const smooth=(o,k,n)=>{const a=o[k],b=Float32Array.from(a);for(let i=0;i<a.length;i++){let s=0,c=0;for(let j=Math.max(0,i-n);j<=Math.min(a.length-1,i+n);j++){s+=b[j];c++}a[i]=s/c}}

function body(m,CL0,CD0){                                  // equations of motion shared by both runs
  const f=F18,[cx,cz]=f.cg,WB=5.815,Fn=m*G*cx/WB,Fm=m*G-Fn
  return {step(s,dt,{T=0,wind,dCL=0,deck=()=>true,ext=()=>[0,0,0],cmd=null,roll=.02}){
    const c=Math.cos(s.th),n=Math.sin(s.th),R=(x,z)=>[x*c-z*n,x*n+z*c],Va=s.vx+wind,V=Math.hypot(Va,s.vz),gam=Math.atan2(s.vz,Va),al=s.th-gam
    const q=.5*RHO*V*V*f.S,CL=clamp(CL0+dCL+f.CLa*al,-.5,1.9),CD=CD0+f.kInd*CL*CL,cg=Math.cos(gam),sg=Math.sin(gam)
    let X=T*c-q*CD*cg-q*CL*sg,Z=T*n+q*CL*cg-q*CD*sg-m*G,M=0,N=0
    const at=(x,z,fx,fz)=>{const[a,b]=R(x-cx,z-cz);X+=fx;Z+=fz;M+=a*fz-b*fx}
    const wheel=(L,x,Fs,n)=>{const[a,b]=R(x-cx,L.Z[0]-cz),h=s.z+b,v=s.vz+a*s.om;if(!deck(s.x+a)){return 1}const F=leg(L,h,v,Fs,n);if(F>0)at(x,L.Z[0],-F*roll,F);N+=F;return h}
    const hm=wheel(LEG.main,.1,Fm,2),hn=wheel(LEG.nose,WB,Fn,1)
    const[ex,ez,p]=ext(s,R);if(p)at(p[0],p[1],ex,ez)
    const lim=.5*RHO*V*V*f.S*f.cbar*f.ctl;let u=-1.1*f.I*s.om*Math.min(1,V/70);if(cmd!=null)u=f.I*(3.2*(cmd-s.th)-3.4*s.om);M+=clamp(u,-lim,lim)
    s.ctl=clamp(u,-lim,lim)/lim;s.ax=X/m;s.az=Z/m;s.vx+=X/m*dt;s.vz+=Z/m*dt;s.om+=M/f.I*dt;s.x+=s.vx*dt;s.z+=s.vz*dt;s.th+=s.om*dt
    Object.assign(s,{V,al,gam,N,mc:comp(LEG.main,hm),nc:comp(LEG.nose,hn),hm,hn});return s
  }}
}
const origin=s=>{const c=Math.cos(s.th),n=Math.sin(s.th),[a,b]=F18.cg;return[s.x-(a*c-b*n),s.z-(a*n+b*c)]}
const KEYS=['x','z','th','vair','vdeck','g','al','mc','nc','gear','bar','hook','flaps','pitch','roll','rudder','ab','thr','fold','canopy','ev','jbd','shut','hx','hz','N']
function recorder(fps=60){const o={fps};for(const k of KEYS)o[k]=[];return{o,push(r){for(const k of KEYS)o[k].push(r[k]??0)}}}

// ---------------------------------------------------------------- catapult launch
// Seconds from the stop on the shuttle, in the order of the pilot's checklist: launch bar down
// before the stop, holdback fitted, tension at 3.2, full power from 3.6, control check from 5.4,
// burner from 8.2, salute at 9.4 (SALUTE in apps/experience/approval.js), the officer answers,
// the catapult fires at 13.4. The shuttle brakes over the last 12.6 m of the motor, to 103.6 m.
export const SHUTTLE_END=103.6
export const brakeShuttle=(x0,v,s)=>{const d=SHUTTLE_END-x0,u=Math.min(1,s*v/(2*d));return x0+d*u*(2-u)}
export function launch({mass=26000,wind=25*KT,deckEnd=113.5,dt=.001}={}){
  const f=F18,B=body(mass,.62,.085),stroke=91,Vend=Math.sqrt(2*mass*G/(RHO*f.S*1.4)),vd=Math.max(45,Vend-wind),a=vd*vd/(2*stroke)
  const T0=13.4,rec=recorder(),s={x:f.cg[0],z:f.cg[1],th:0,vx:0,vz:0,om:0},ph=Math.atan2(f.barPin[1]-f.bar[1],f.bar[0]-f.barPin[0])
  let rel=null,relX=0,relV=0,off=null,x0=0,minZ=9,F=0,pk=0,last=null
  const sum={mass,wind,endDeck:vd,endAir:Vend,accel:a/G,stroke}
  for(let i=0,t=0;t<T0+16;i++,t+=dt){
    const run=t>=T0,o=origin(s),thr=ease((t-3.6)/1.6),ab=ease((t-8.2)/.8),T=lerp(f.idle,f.mil,thr)+(f.ab-f.mil)*ab,pull=t>3.2&&!rel
    const ten=9e4*ease((t-3.2)/.8)
    if(run&&!rel&&o[0]>=stroke){rel=t;relX=o[0];relV=s.vx}
    // Before the stroke the holdback bar balances thrust. During it the shuttle supplies what thrust does not.
    const ext=(q,R)=>{if(!pull)return[0,0];const fx=run?Math.max(0,mass*a*ease((t-T0)/.12+.15)-T+.5*RHO*(q.vx+wind)**2*f.S*.13):ten;F=fx;return[fx,-fx*Math.tan(ph)*.62,f.barPin]}
    const air=o[0]>deckEnd-1&&!off&&s.mc===0;if(air){off=t;sum.offX=o[0]}
    const Vk=s.V||0,cmd=rel?Math.min(10.5*D2R+(s.gam||0),(Vk>98?11:14)*D2R):null
    if(run)B.step(s,dt,{T,wind,cmd,ext,dCL:off?-.5*ease((t-off-7)/4):0,deck:x=>x<deckEnd})
    else{const v=s.vx,x=s.x;B.step(s,dt,{T:0,wind,ext:(q,R)=>pull?[0,-ten*Math.tan(ph)*.62-T*.10,f.barPin]:[0,0]});s.vx=0;s.x=x+(0)}
    if(run){pk=Math.max(pk,s.ax/G);if(off&&t<off+4){const zz=origin(s)[1];if(zz<minZ)minZ=zz}}
    if(t*60>=rec.o.x.length){
      const p=origin(s),gt=off?t-off:-1,w=t-5.4,wipe=(k,d=.55)=>w>k*d&&w<(k+1)*d?Math.sin((w-k*d)/d*Math.PI):0
      rec.push({x:p[0],z:p[1],th:s.th,vair:(s.vx+wind),vdeck:s.vx,g:run?s.ax/G:0,al:Vk>25?s.al:0,mc:s.mc,nc:s.nc,gear:clamp((gt-1.6)/5.5,0,1),bar:rel?1-ease((t-rel)/.5):1,
        hook:0,flaps:.62*(1-ease((gt-7)/4)),pitch:(wipe(0)-wipe(1))*.8+(rel?clamp(.25+s.ctl*.5,-1,1)*(1-ease((gt-9)/3)*.6):0),roll:wipe(2)-wipe(3),rudder:wipe(4,.45)-wipe(5,.45),ab,thr,
        ev:run?(rel?(off?3:2):2):(t>5.4?1:0),jbd:ease((t-.4)/2.4)*(1-ease((t-T0-3.2)/2.5)),shut:rel?brakeShuttle(relX,relV,t-rel):p[0],N:s.N})
    }
  }
  smooth(rec.o,'g',3);sum.peak=pk;sum.t0=T0;sum.time=rel-T0;sum.rel=rel;sum.off=off;sum.minZ=minZ;return{...rec.o,sum}
}

// ---------------------------------------------------------------- arrested landing
// wires: distance of each wire along the landing line. aim: metres long (+) or short (-) of the planned touchdown.
export function landing({mass=19500,wind=25*KT,aim=0,wires=[0,12.39,25.3],half=16.67,deckEnd=183,runout=100,lead=13,dt=.001}={}){
  const f=F18,al0=8.1*D2R,CL0=.77,CD0=.09,gs=3.5*D2R
  let Va=70,T=5e4,th=0,gam=0;for(let i=0;i<40;i++){gam=Math.atan((Va-wind)*Math.tan(gs)/Va);th=al0-gam;const CL=CL0+f.CLa*al0,CD=CD0+f.kInd*CL*CL,q=.5*RHO*f.S
    T=(mass*G*Math.sin(-gam)+q*Va*Va*CD)/Math.cos(al0);Va=Math.sqrt((mass*G*Math.cos(gam)-T*Math.sin(al0))/(q*CL))}
  const vx=Va-wind,vz=-vx*Math.tan(gs),B=body(mass,CL0,CD0),c=Math.cos(th),n=Math.sin(th)
  const tipDx=f.hookPin[0]*c-f.hookPin[1]*n-f.hookR*Math.cos((f.hookA0+f.hookA1)*D2R+th),tipDz=f.hookPin[0]*n+f.hookPin[1]*c-f.hookR*Math.sin((f.hookA0+f.hookA1)*D2R+th)
  const hookTouch=wires[0]+6+aim,xo0=hookTouch-tipDx,zo0=-tipDz       // aircraft origin when the hook point meets the deck
  const wire=wires.findIndex(w=>w>hookTouch+.3),bolter=wire<0
  function run(Tc,record){
    const rec=record&&recorder(),sum={mass,wind,wire,bolter,approach:Va,closure:vx,sink:-vz}
    const cx=f.cg[0]*c-f.cg[1]*n,cz=f.cg[0]*n+f.cg[1]*c,s={x:0,z:0,th,vx,vz,om:0,mc:0,nc:0,N:0,V:Va,al:al0,gam,ax:0,az:0,ctl:0}
    let free=false,td=null,hit=null,stop=null,pk=0,xs=0,off=null,hookA=null,end=lead+(bolter?16:15),low=1e9
    for(let t=0;t<end;t+=dt){
      if(!free){const k=t-lead;s.x=xo0+vx*k+cx;s.z=zo0+vz*k+cz;if(s.z-cz+(.267*n+MZ[0]*c)<=0){free=true;td=t}}
      const p=origin(s),C=Math.cos(s.th),N_=Math.sin(s.th),px=p[0]+f.hookPin[0]*C-f.hookPin[1]*N_,pz=p[1]+f.hookPin[0]*N_+f.hookPin[1]*C
      let tipZ=pz-f.hookR*Math.sin(58.8*D2R+s.th);if(t>=lead-.05&&tipZ<.04)tipZ=.04
      if(!bolter&&!hit&&t>lead){const tx=px-Math.sqrt(Math.max(0,f.hookR**2-(pz-tipZ)**2));if(tx>=wires[wire]){hit=t;hookA=tipZ}}
      let run_=0,pull=0
      if(hit){const tx=px-Math.sqrt(Math.max(0,f.hookR**2-(pz-hookA)**2));run_=Math.max(0,tx-wires[wire]);const want=pz-f.hookR*Math.min(1,(hookA-.1)/Math.max(run_,3));hookA+=(clamp(want,.04,pz)-hookA)*dt*(stop?0:5);tipZ=hookA
        pull=2*Tc*Math.min(1,(t-hit)/.18)*run_/Math.hypot(run_,half)}
      const thr=free?(hit&&s.vx<vx*.45?0:1):0;s.T=(s.T??T)+((bolter&&free?f.ab:thr?f.mil:hit&&free?f.idle:T)-(s.T??T))*dt*(hit&&s.vx<vx*.45?1.6:1.1)
      if(free&&!stop){
        B.step(s,dt,{T:s.T,wind,deck:x=>x<deckEnd,ext:(q,R)=>pull?[-pull,-pull*.05,f.hookPin]:[0,0],cmd:bolter&&t>td+.7?Math.min(10.5*D2R+Math.max(s.gam,0),13*D2R):null})
        if(hit){pk=Math.max(pk,-s.ax/G);if(s.vx<=.05){stop=t;xs=s.x;sum.stopRun=run_}}
      }else if(stop){const k=t-stop,x=s.x;B.step(s,dt,{T:0,wind:0,roll:0});s.vx=0;s.x=xs-1.6*ease((k-.6)/2);s.ax=0;pull=0}
      if(bolter&&free&&!off&&p[0]>deckEnd)off=t;if(off&&t<off+4)low=Math.min(low,p[1])
      if(record&&t*60>=rec.o.x.length){const k=stop?t-stop:-1,up=ease((k-2.2)/1.8),hk=hookProp(tipZ,pz,s.th)*(1-up),ga=off?t-off:-1
        const ha=(f.hookA0+f.hookA1*hk)*D2R+s.th;const w=Math.sin(t*1.9)*.12+Math.sin(t*3.7+1)*.08
        rec.push({x:p[0],z:p[1],th:s.th,vair:s.vx+wind,vdeck:s.vx,g:free&&!stop?(bolter?s.ax:-s.ax)/G:0,al:s.V>25&&!stop?s.al:0,mc:s.mc,nc:s.nc,gear:0,bar:0,hook:hk,flaps:stop?1-ease((k-4)/3):1,
          pitch:free?(bolter?.4:.1*(1-ease((t-td)/2))):w,roll:free?0:Math.sin(t*2.6)*.14,rudder:free?0:Math.sin(t*1.7)*.06,ab:bolter&&free?ease((t-td-.8)/.8):0,thr:clamp((s.T-f.idle)/(f.mil-f.idle),0,1),
          fold:stop?ease((k-5)/6):0,ev:stop?(k<2.4?6:7):off?9:hit?5:free?(bolter?8:4):4,jbd:0,shut:0,hx:hit?px-f.hookR*Math.cos(ha):0,hz:hit&&!(k>2.3)?pz-f.hookR*Math.sin(ha):0,N:s.N})}
    }
    Object.assign(sum,{peak:pk,td,hit,stop,off,low,tension:Tc,run:sum.stopRun});return{rec,sum}
  }
  let Tc=0;if(!bolter){let a=2e4,b=6e5;for(let i=0;i<16;i++){Tc=(a+b)/2;const r=run(Tc,false).sum;(r.stop&&r.stopRun<runout)?b=Tc:a=Tc}Tc=b}
  const r=run(Tc,true);smooth(r.rec.o,'g',4);return{...r.rec.o,sum:r.sum}
}
