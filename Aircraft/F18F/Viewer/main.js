import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {makePlume,noise3,cell} from './plume.js'
import {makePost} from './post.js'
import {jetSound,wake} from './sound.js'
// Metres, Y up, nose toward +X, starboard toward +Z. The aircraft stands on Y 0.
const $=id=>document.getElementById(id),V=(x,y,z)=>new THREE.Vector3(x,y,z),D=Math.PI/180,clamp=THREE.MathUtils.clamp,mix=THREE.MathUtils.lerp,ss=THREE.MathUtils.smoothstep
const CAP=location.hash==='#capture',mobile=Math.min(innerWidth,innerHeight)<700,calm=matchMedia('(prefers-reduced-motion:reduce)').matches
const S={time:'night',place:'ground',power:'max',cam:'side',slow:false,pos:true,form:true,strobe:!calm,taxi:false,master:true,aoa:'onspeed'}
const renderer=new THREE.WebGLRenderer({canvas:$('c'),powerPreference:'high-performance',preserveDrawingBuffer:CAP});renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap
let ratio=CAP?1:Math.min(devicePixelRatio,mobile?1.5:1.75)
const scene=new THREE.Scene(),jets=new THREE.Scene(),cam=new THREE.PerspectiveCamera(32,1,.1,6000),ctl=new OrbitControls(cam,renderer.domElement);ctl.enableDamping=true;ctl.dampingFactor=.08;ctl.minDistance=2.2;ctl.maxDistance=90
const noise=noise3(),post=makePost(renderer,noise,4)

// ---------------------------------------------------------------- sky and light for three times of day
const col=(...a)=>new THREE.Color(...a),SKY={
 day:{n:0,el:34,az:-115,zen:col(.095,.235,.50),hor:col(.52,.655,.75),glow:col(1.,.86,.66),gnd:col(.20,.19,.175),sun:col(1.,.93,.82),si:3.5,env:.85,exp:.92,cloud:.8},
 dusk:{n:.62,el:2.6,az:118,zen:col(.030,.052,.125),hor:col(.115,.105,.150),glow:col(1.,.34,.10),gnd:col(.050,.046,.052),sun:col(1.,.45,.20),si:.9,env:1.45,exp:1.15,cloud:.45},
 night:{n:1,el:36,az:-128,zen:col(.0022,.0036,.0085),hor:col(.0075,.0115,.021),glow:col(.05,.06,.09),gnd:col(.0022,.0024,.003),sun:col(.55,.68,1.),si:.30,env:2.4,exp:1.45,cloud:.16}}
const cur=Object.fromEntries(Object.entries(SKY.night).map(([k,v])=>[k,v.isColor?v.clone():v]))
const SUND=V(0,0,0),sky={sun:{value:SUND},zen:{value:cur.zen},hor:{value:cur.hor},glow:{value:cur.glow},gnd:{value:cur.gnd},cloud:{value:1},night:{value:1},time:{value:0},air:{value:0}}
const skyM=u=>new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,toneMapped:false,uniforms:u,vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform vec3 sun,zen,hor,glow,gnd;uniform float cloud,night,time,air;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.),s=max(dot(v,sun),0.),low=1.-smoothstep(.02,.35,sun.y);vec3 c=mix(hor,zen,pow(y,.50));
 float az=max(dot(normalize(v.xz+1e-5),normalize(sun.xz+1e-5)),0.);c+=glow*low*(pow(az,3.)*exp(-y*7.)*.75+pow(s,24.)*.8)*(1.-night*.9);
 c+=glow*(pow(s,8.)*.10+pow(s,260.)*mix(1.2,3.,night))*(1.-low);c+=vec3(1.,.95,.85)*smoothstep(.99985,.99993,s)*mix(30.,14.,night);
 if(night>.7&&v.y>0.){vec3 a=v*170.;vec3 i=floor(a);float r=h(i.xy+i.z*37.1);if(r>.9955){float q=length(fract(a)-.5);c+=vec3(.8,.88,1.)*smoothstep(.42,.0,q)*(r-.9955)*170.*smoothstep(.03,.25,v.y)*(night-.7)/.3;}}
 if(v.y>.012){vec2 p=v.xz/(v.y+.10)+vec2(time*.004*air,0.);float k=smoothstep(.50,.80,fb(p*.9+4.))*smoothstep(.012,.17,v.y);c=mix(c,(hor*.75+glow*.32*(low*az+.5*(1.-low)))*(1.15-.4*fb(p*2.2)),k*cloud);}
 if(v.y<0.){vec3 g=gnd;if(air>.5){vec2 p=v.xz/(-v.y+.02);p.x+=time*.09;float k=smoothstep(.46,.74,fb(p*.55));vec3 seaC=mix(zen*.55+hor*.06,hor*.4,pow(1.-min(-v.y*1.3,1.),4.));g=mix(seaC,hor*.95+glow*.16*(1.-night),k*.8);g=mix(c,g,smoothstep(0.,.16,-v.y));}c=mix(c,g,smoothstep(0.,.035,-v.y));}
 gl_FragColor=vec4(c,1.);}`})
const dome=new THREE.Mesh(new THREE.SphereGeometry(4000,48,32),skyM(sky));dome.frustumCulled=false;scene.add(dome)
const sunDir=(el,az,out=V())=>out.set(Math.cos(el*D)*Math.cos(az*D),Math.sin(el*D),Math.cos(el*D)*Math.sin(az*D))
const ENV={};{const pm=new THREE.PMREMGenerator(renderer);for(const k in SKY){const q=SKY[k],e=new THREE.Scene(),u={};for(const i in sky)u[i]={value:q[i]??0};u.sun.value=sunDir(q.el,q.az);u.night.value=q.n;const m=new THREE.Mesh(new THREE.SphereGeometry(50,48,32),skyM(u));e.add(m);ENV[k]=pm.fromScene(e,.015).texture;m.geometry.dispose();m.material.dispose()}pm.dispose()}
const sun=new THREE.DirectionalLight('#fff',3);sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1536:2048);Object.assign(sun.shadow.camera,{left:-13,right:13,top:13,bottom:-13,near:5,far:80});sun.shadow.normalBias=.02;sun.shadow.bias=-.0004;sun.target.position.set(1.5,1.5,0);scene.add(sun,sun.target)
// Concrete apron: slabs with sealed joints, drawn in the shader
const groundM=new THREE.MeshStandardMaterial({color:'#8d8b86',roughness:.78,fog:false,transparent:true});groundM.onBeforeCompile=s=>{
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;')
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
varying vec3 wp;float gr;float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}`)
 .replace('#include <color_fragment>',`#include <color_fragment>
 vec2 q=wp.xz+vec2(2.1,3.05),c=floor(q/6.1),e=abs(fract(q/6.1)-.5)*6.1;float fw=max(fwidth(q.x),fwidth(q.y)),j=smoothstep(3.05-.022-fw,3.05-.012,max(e.x,e.y))/(1.+fw*14.);
 float far_=smoothstep(90.,20.,length(vViewPosition));gr=n2(q*.35)*.5+n2(q*1.6)*.3+n2(q*9.)*.12*far_+n2(q*60.)*.10*far_;
 float soot=smoothstep(2.2,.2,abs(wp.z))*smoothstep(-6.,-11.,wp.x)*smoothstep(-42.,-12.,wp.x);
 diffuseColor.rgb*=(.80+.34*gr)*(.94+.12*h2(c))*(1.-.62*j)*(1.-.22*soot);`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(.60+gr*.34,0.,1.);diffuseColor.a=smoothstep(620.,60.,length(vViewPosition));')}
const ground=new THREE.Mesh(new THREE.CircleGeometry(1200,64).rotateX(-Math.PI/2),groundM);ground.receiveShadow=true;scene.add(ground)

// ---------------------------------------------------------------- aircraft
const root=new THREE.Group();root.rotation.order='YZX';scene.add(root)
const jroot=new THREE.Group();jroot.rotation.order='YZX';jets.add(jroot)
const node={},LENS={},ENG=[];let rig,jet,noz,liner,holder,turbine,glare,ready=false
const COLOR={form:col(.30,1.,.50),red:col(1.,.035,.02),green:col(.03,1.,.36),white:col(1.,.93,.80),amber:col(1.,.40,.03),slow:col(.05,1.,.20)}
const GAIN={formation:1.5,position:26,strobe:120,taxi:160,id:150,fast:22,onspeed:22,slow:22}   // lens brightness, tuned by eye against night photos
const level=Object.fromEntries(Object.keys(GAIN).map(k=>[k,0]))
const P={gear:0,flaps:0,hook:0,main_compress:.8,nose_compress:.8,pitch:0,roll:0,rudder:0,wing_fold:0},qa=new THREE.Quaternion(),qb=new THREE.Quaternion();let posed=''
function pose(){const key=Object.values(P).map(v=>v.toFixed(4)).join();if(key===posed)return;posed=key
 for(const n in node){const o=node[n],r=rig.nodes[n];o.quaternion.fromArray(r.q);o.position.fromArray(r.t)}
 for(const k in rig.props){const T=rig.props[k],x=clamp(((P[k]??0)-T.min)/(T.max-T.min),0,1)*(T.n-1),i=Math.min(T.n-2,Math.floor(x)),f=x-i
  for(const n in T.nodes){const o=node[n],d=T.nodes[n];if(!o)continue
   if(d.q){qa.fromArray(d.q,i*4);qb.fromArray(d.q,i*4+4);qa.set(mix(qa.x,qb.x,f),mix(qa.y,qb.y,f),mix(qa.z,qb.z,f),mix(qa.w,qb.w,f)).normalize();o.quaternion.multiply(qa)}
   if(d.t){o.position.x+=mix(d.t[i*3],d.t[i*3+3],f);o.position.y+=mix(d.t[i*3+1],d.t[i*3+4],f);o.position.z+=mix(d.t[i*3+2],d.t[i*3+5],f)}}}}
// Light that the lamps and the jet throw on the aircraft and the ground
const lampL=[];function point(p,c,k,r){const l=new THREE.PointLight(c,0,r,2);l.position.copy(p);l.userData.k=k;root.add(l);lampL.push(l);return l}
const Lw=[point(V(.15,2.05,-6.75),COLOR.red,.32,6),point(V(.15,2.05,6.75),COLOR.green,.32,6)],Ls=[point(V(-3.55,4.65,-2.25),COLOR.red,2.6,12),point(V(-3.55,4.65,2.25),COLOR.red,2.6,12)]
const Lj=[point(V(-7.9,2.35,0),col(1,1,1),1,30),point(V(-11,2.0,0),col(1,1,1),1,30)]
const taxi=new THREE.SpotLight(COLOR.white,0,70,17*D,.6,2);taxi.position.set(6.2,1.27,0);taxi.target.position.set(24,-.2,0);root.add(taxi,taxi.target)
function lampsUp(){
 rig.lamps.forEach(l=>{const o=jet.getObjectByName(l.node),m=o.material=new THREE.MeshBasicMaterial({color:0,fog:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2});o.castShadow=o.receiveShadow=false;LENS[l.node]={o,m,group:l.group,c:COLOR[l.color],k:l.k??1}})
 // Glare: long strips get several points
 const pts=[];for(const l of rig.lamps){const a=V(...l.a),len=a.length(),k=l.group==='formation'?Math.max(1,Math.round(len/.045)):1;for(let i=0;i<k;i++)pts.push({o:jet.getObjectByName(l.node),p:V(...l.p).addScaledVector(a,k>1?(i+.5)/k*2-1:0).addScaledVector(V(...l.n),.03),n:V(...l.n),c:COLOR[l.color],g:l.group,w:1/k,s:l.k??1})}
 const g=new THREE.BufferGeometry(),N=pts.length;for(const[k,s]of[['position',3],['nrm',3],['tint',3],['size',1]])g.setAttribute(k,new THREE.BufferAttribute(new Float32Array(N*s),s).setUsage(THREE.DynamicDrawUsage))
 pts.forEach((q,i)=>g.attributes.size.array[i]={formation:.055,position:.16,strobe:.42,taxi:.40,id:.34}[q.g]??.13)
 const m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,toneMapped:false,blending:THREE.AdditiveBlending,uniforms:{px:{value:800}},vertexShader:'attribute vec3 nrm,tint;attribute float size;uniform float px;varying vec3 c;void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec3 e=normalize(cameraPosition-(modelMatrix*vec4(position,1.)).xyz);c=tint*smoothstep(-.12,.55,dot(e,nrm));float w=size*px/-v.z,q=max(w,3.);c*=min(1.,w/q*1.4);gl_PointSize=c.r+c.g+c.b<.002?0.:q;v.z+=.10;gl_Position=projectionMatrix*v;}',fragmentShader:'varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;gl_FragColor=vec4(c*(exp(-r*r*22.)*1.6+exp(-r*3.8)*.30)*(1.-r),1.);}'})
 glare=new THREE.Points(g,m);glare.frustumCulled=false;glare.userData.pts=pts;scene.add(glare)
}
const tv=V(),nm=new THREE.Matrix3()
function lamps(t){
 const air=S.place!=='ground',down=P.gear<.02,on=S.master?1:0,cyc=(x,p)=>((x%p)+p)%p
 const fl=(dt)=>dt>=0&&dt<.16?Math.exp(-dt/.030)*Math.min(1,dt/.004+.25):0,a=cyc(t,3.14)                // three flashes, then a 2.44 s pause
 const want={formation:on*S.form,position:on*S.pos,strobe:on*S.strobe*(fl(a)+fl(a-.32)+fl(a-.64)),taxi:S.taxi&&down?1:0,id:!S.master&&air&&down?fl(cyc(t,1)):0}
 for(const k of['fast','onspeed','slow'])want[k]=air&&down&&S.aoa===k?1:0
 for(const k in level)level[k]=k==='strobe'||k==='id'?want[k]:mix(level[k],want[k],.25)
 const n=cur.n,look=mix(.85,1,n),strip=mix(.42,1,n)
 for(const k in LENS){const l=LENS[k],v=level[l.group]*l.k;      // k: only the two wing tip lights have full strength
  l.o.visible=v>.004;l.m.color.copy(l.c).multiplyScalar(GAIN[l.group]*v*(l.group==='formation'?strip:look));const w=mix(.25,.10,n)*GAIN[l.group]*v*.12;l.m.color.r+=w*l.c.r;if(l.group!=='formation'){l.m.color.g+=w*.35;l.m.color.b+=w*.25}}
 const G=glare.geometry.attributes,gn=mix(.10,1,n)
 glare.userData.pts.forEach((q,i)=>{tv.copy(q.p).applyMatrix4(q.o.matrixWorld).toArray(G.position.array,i*3);tv.copy(q.n).applyNormalMatrix(nm.setFromMatrix4(q.o.matrixWorld)).toArray(G.nrm.array,i*3);const v=q.s*GAIN[q.g]*level[q.g]*gn*(q.g==='formation'?.16:.5);G.tint.array[i*3]=q.c.r*v;G.tint.array[i*3+1]=q.c.g*v;G.tint.array[i*3+2]=q.c.b*v});for(const k of['position','nrm','tint'])G[k].needsUpdate=true
 for(const l of Lw)l.intensity=l.userData.k*level.position*mix(.35,1,n);for(const l of Ls)l.intensity=l.userData.k*.35*level.strobe*mix(.5,1,n);taxi.intensity=level.taxi*.45*mix(500,620,n)
}

// ---------------------------------------------------------------- engines: military power first, then the afterburner lights
const POWER={idle:[0,0],mil:[1,0],min:[1,.22],max:[1,1]}
const engines=[{z:-.49,dry:0,ab:0,noz:.6,kick:0,lag:0,seed:.13},{z:.49,dry:0,ab:0,noz:.6,kick:0,lag:.16,seed:.61}]
function spool(dt){
 const [dry,ab]=POWER[S.power]
 for(const e of engines){
  e.dry+=clamp(dry-e.dry,-dt/1.6,dt/1.9)
  const go=ab>0&&e.dry>.96;e.wait=go?(e.wait??0)+dt:0
  if(go&&e.wait>.30+e.lag){if(e.ab<.01){e.ab=.05;e.kick=1}e.ab+=clamp(ab-e.ab,-dt/.7,dt/1.15)}else if(!go)e.ab=Math.max(0,e.ab-dt/.35)
  e.kick*=Math.exp(-dt/.20)
  const idle=S.place==='ground'?.75:.25,n=e.ab>0?mix(-.25,1,Math.sqrt(e.ab)):mix(idle,-1,ss(e.dry,.15,.95));e.noz+=(n-e.noz)*(1-Math.exp(-dt/.28))
 }
}
const JD=col(1.,.62,.34),JN=col(.60,.50,1.),jc=col()
function plumes(t){
 const n=cur.n,I=noz.morphTargetInfluences;let A=0
 const v=engines.reduce((s,e)=>s+e.noz,0)/2;I[noz.morphTargetDictionary[rig.nozzle.open]]=Math.max(0,v);I[noz.morphTargetDictionary[rig.nozzle.close]]=Math.max(0,-v)
 engines.forEach((e,i)=>{const m=ENG[i],u=m.material.uniforms,R=rig.nozzle,rad=v>0?mix(R.radius_rest,R.radius_open,v):mix(R.radius_rest,R.radius_closed,-v);A+=e.ab/2
  m.updateMatrixWorld();u.ro.value.copy(cam.position).applyMatrix4(tmp.copy(m.matrixWorld).invert());u.time.value=t+i*3.7;u.seed.value=e.seed;u.ab.value=e.ab;u.heat.value=.30+.55*e.dry+.5*e.ab;u.rex.value=rad*.97;u.cl.value=cell(rad*.94);u.kick.value=e.kick;u.night.value=n;m.visible=e.dry>.02||e.ab>.002||S.power!=='idle'})
 const f=A*(.93+.07*Math.sin(t*61)+.05*Math.sin(t*97+1));jc.copy(JD).lerp(JN,n);Lj[0].color.copy(jc);Lj[1].color.copy(JD).lerp(JN,Math.min(1,n*1.1));Lj[0].intensity=f*mix(8,10,n);Lj[1].intensity=f*mix(5,8,n)
 liner.emissiveIntensity=f*mix(.85,.55,n);holder.emissiveIntensity=f*mix(3.4,2.4,n);turbine.emissiveIntensity=(engines[0].dry*.05+f*1.2)*mix(1,.8,n)
}
const tmp=new THREE.Matrix4()

// ---------------------------------------------------------------- views
const VIEW={side:{p:V(-19.5,3.0,-17.5),t:V(-6.0,2.2,0),f:35},tail:{p:V(-13.8,3.0,-4.4),t:V(-6.2,2.15,0),f:34},nozzle:{p:V(-9.3,2.65,-1.9),t:V(-5.6,2.1,.05),f:32},diamonds:{p:V(-9.8,2.55,-8.2),t:V(-9.6,2.05,0),f:44},front:{p:V(17.5,3.2,-12.5),t:V(.5,2.3,0),f:33},tip:{p:V(3.6,2.7,-12.2),t:V(-.6,2.3,-5.2),f:28},gear:{p:V(10.6,1.05,-1.5),t:V(5.8,1.25,0),f:24},above:{p:V(-9,16,-12),t:V(-2.5,1.5,0),f:36}}
let from=null,to=null,ft=1
function setView(k,now){S.cam=k;const v=VIEW[k],a=innerWidth/innerHeight,w=a<1.3?Math.min(2.4,1.3/a)**.9:1;const tilt=(S.place==='ground'?0:S.place==='approach'?8.1:2.5)*D,Z=V(0,0,1);to={p:v.p.clone().sub(v.t).multiplyScalar(w).add(v.t).applyAxisAngle(Z,tilt),t:v.t.clone().applyAxisAngle(Z,tilt),f:a<1?Math.min(56,v.f*1.25):v.f};if(S.place==='ground'&&to.p.y<.5)to.p.y=.5;from={p:cam.position.clone(),t:ctl.target.clone(),f:cam.fov};ft=now?1:0;if(now){cam.position.copy(to.p);ctl.target.copy(to.t);cam.fov=to.f}$('cam').value=k}
ctl.addEventListener('start',()=>{ft=1})

// ---------------------------------------------------------------- frame
let T=0,Tw=0,last=0,slow=1
function step(dt,now){                                     // now: jump to the end of every transition
 const k=now?1:1-Math.exp(-dt/.55),q=SKY[S.time];for(const i in q)q[i].isColor?cur[i].lerp(q[i],k):cur[i]=mix(cur[i],q[i],k)
 slow=S.slow?.06:1;T+=dt;Tw+=dt*slow
 if(now)for(let i=0;i<700;i++)spool(.02);else spool(dt)
 const g=S.place==='ground',app=S.place==='approach',m=(o,v,s)=>P[o]=now?v:P[o]+clamp(v-P[o],-dt/s,dt/s)
 m('gear',g||app?0:1,3.2);m('flaps',app?1:g?.62:0,2.5);m('hook',app?1:0,2);const st=g?.8:0;m('main_compress',st,.8);m('nose_compress',st,.8)
 const w=g?0:1;P.roll=w*Math.sin(T*.9)*.05;P.pitch=w*(app?.12:.02)+w*Math.sin(T*1.3)*.03
 for(const r of[root,jroot]){r.rotation.set(w*Math.sin(T*.31)*3.2*D,0,w*((app?8.1:2.5)+Math.sin(T*.23)*.5)*D);r.position.set(0,w*Math.sin(T*.4)*.10,0)}
 pose();root.updateMatrixWorld(true);jroot.updateMatrixWorld(true)
 sky.cloud.value=cur.cloud;sky.night.value=cur.n;sky.time.value=T;sky.air.value=w;sunDir(cur.el,cur.az,SUND);sun.color.copy(cur.sun);sun.intensity=cur.si;sun.position.copy(sun.target.position).addScaledVector(SUND,40);ground.visible=g
 scene.environment=ENV[cur.n<.3?'day':cur.n<.82?'dusk':'night'];scene.environmentIntensity=cur.env;renderer.toneMappingExposure=cur.exp
 if(ft<1){ft=Math.min(1,ft+dt/1.1);const e=ft*ft*(3-2*ft);cam.position.lerpVectors(from.p,to.p,e);ctl.target.lerpVectors(from.t,to.t,e);cam.fov=mix(from.f,to.f,e)}
 ctl.maxPolarAngle=g?Math.PI/2-.005:Math.PI-.05;ctl.update();if(g&&cam.position.y<.25)cam.position.y=.25;cam.updateProjectionMatrix();cam.updateMatrixWorld();dome.position.copy(cam.position)
 lamps(T);plumes(Tw)
}
function draw(){
 const d=cam.position.distanceTo(ctl.target);for(const m of ENG){const u=m.material.uniforms;u.td.value=post.A.depthTexture;u.res.value.set(post.P.width,post.P.height);u.cam.value.set(cam.near,cam.far)}
 glare.material.uniforms.px.value=post.A.height/(2*Math.tan(cam.fov*D/2));const f=post.fin.uniforms;f.bloom.value=mix(.028,.060,cur.n);f.night.value=cur.n;f.size.value=clamp(d*Math.tan(cam.fov*D/2)*1.9,2,30);post.draw(scene,jets,cam,Tw)
}
function size(){const w=innerWidth,h=innerHeight;renderer.setPixelRatio(ratio);renderer.setSize(w,h,false);post.size(Math.floor(w*ratio),Math.floor(h*ratio));cam.aspect=w/h;const sh=mobile?.10:.04;cam.setViewOffset(w,h,0,h*sh,w,h);cam.updateProjectionMatrix()}
addEventListener('resize',()=>{size();setView(S.cam,true)});size()
const press=()=>{for(const b of document.querySelectorAll('[data-k]'))b.setAttribute('aria-pressed',String(S[b.dataset.k])===b.dataset.v);for(const i of document.querySelectorAll('[data-c]'))i.checked=S[i.dataset.c];$('aoaw').hidden=S.place!=='approach';for(const i of['pos','form','strobe'])$('l-'+i).toggleAttribute('data-off',!S.master);$('slow').setAttribute('aria-pressed',S.slow)}
document.addEventListener('click',e=>{const b=e.target.closest('[data-k]');if(b){S[b.dataset.k]=b.dataset.v;press();if(b.dataset.k==='place')setView(S.cam)}})
document.addEventListener('change',e=>{const c=e.target.dataset.c;if(c){S[c]=e.target.checked;press()}})
$('cam').onchange=()=>setView($('cam').value);$('slow').onclick=()=>{S.slow=!S.slow;press()};$('lb').onclick=()=>{const h=$('panel').hidden=!$('panel').hidden;$('lb').setAttribute('aria-expanded',!h);$('lb').setAttribute('aria-pressed',!h)}
// ---------------------------------------------------------------- sound: starts only after a tap, stops with the page
let MP3,ctx,snd,heard=false,nextS=0
const nozzleW=V(),toCam=V(),aft=V(),right=V()
function listen(){                                        // where the camera is relative to the jet
 nozzleW.set(-6,2.1,0).applyMatrix4(root.matrixWorld);toCam.copy(cam.position).sub(nozzleW);aft.set(-1,0,0).transformDirection(root.matrixWorld);const dist=toCam.length();right.set(1,0,0).applyQuaternion(cam.quaternion)
 return{engines,dist,angle:Math.acos(clamp(toCam.dot(aft)/dist,-1,1))/D,pan:clamp(-toCam.dot(right)/dist*1.3,-1,1),air:S.place!=='ground',slow:S.slow}}
async function sound(on){
 heard=on;$('snd').setAttribute('aria-pressed',on);$('vol').hidden=!on
 try{if(on&&!ctx){wake();ctx=new(self.AudioContext??self.webkitAudioContext)();ctx.resume();const[i,j]=await Promise.all(MP3.map(b=>ctx.decodeAudioData(b.slice(0))));snd=jetSound(ctx,ctx.destination,{idle:i,turbine:j})}
  if(!ctx)return;if(on){await ctx.resume();if(snd){snd.update(listen());snd.setVolume(+$('vol').value)}if(/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform)){$('tip').hidden=false;setTimeout(()=>$('tip').hidden=true,5000)}}else{snd?.setVolume(0);setTimeout(()=>{if(!heard)ctx.suspend()},400)}
 }catch(e){console.error(e);heard=false;$('snd').setAttribute('aria-pressed',false);$('vol').hidden=true;$('tip').textContent='Sound is blocked in this preview. Open the file in a browser.';$('tip').hidden=false;setTimeout(()=>$('tip').hidden=true,5000)}}
$('snd').onclick=()=>{if(ready)sound(!heard)};$('vol').oninput=()=>snd?.setVolume(+$('vol').value)
addEventListener('visibilitychange',()=>{if(ctx&&heard)document.hidden?ctx.suspend():ctx.resume()})
let avg=16,cnt=0;function loop(t){requestAnimationFrame(loop);const dt=Math.min(.05,(t-last)/1000||0);avg=mix(avg,t-last,.05);last=t;step(dt);draw();if(snd&&heard&&t>nextS){nextS=t+30;snd.update(listen())}
 if(++cnt>70&&avg>30&&ratio>.75){ratio=Math.max(.75,ratio*.82);cnt=0;avg=16;size()}}
const FILES=['../Web/F18F-G07-web.glb','../Web/F18F-rig.json','sound/idle.mp3','sound/turbine.mp3'],SIZE=3.5
let got=0;async function grab(u){if(self.SIM_FILES)return Uint8Array.from(atob(SIM_FILES[u]),c=>c.charCodeAt(0)).buffer;const r=await fetch(u);if(!r.ok)throw Error(u+' HTTP '+r.status);const q=[],d=r.body.getReader();for(;;){const{done,value}=await d.read();if(done)break;q.push(value);got+=value.length;$('bar').style.width=Math.min(100,got/1e4/SIZE)+'%'}return new Blob(q).arrayBuffer()}
// Decode the packed images straight from the file. The loader's own way goes through blob: links, which some previews block, and the paint is lost.
const inline=parser=>({name:'EXT_texture_webp',async loadTexture(i){
 const j=parser.json,d=j.textures[i],s=j.images[d.extensions?.EXT_texture_webp?.source??d.source],q=j.samplers?.[d.sampler]??{};if(s.bufferView==null)return parser.loadTextureImage(i,d.extensions?.EXT_texture_webp?.source??d.source,parser.textureLoader)
 const blob=new Blob([await parser.getDependency('bufferView',s.bufferView)],{type:s.mimeType}),im=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'}).catch(()=>createImageBitmap(blob))
 const t=new THREE.Texture(im);t.flipY=false;t.name=d.name||s.name||'';t.wrapS=t.wrapT=q.wrapS===33071?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;parser.associations.set(t,{textures:i});return t}})
const gl=b=>new GLTFLoader().register(inline).setMeshoptDecoder(MeshoptDecoder).parseAsync(b,'')
try{
 const [a,b,...mp3]=await Promise.all(FILES.map(grab));MP3=mp3;rig=JSON.parse(new TextDecoder().decode(b));jet=(await gl(a)).scene;root.add(jet)
 jet.traverse(o=>{if(rig.nodes[o.name])node[o.name]=o;if(!o.isMesh)return;const m=o.material;o.castShadow=o.receiveShadow=true;if(m.name==='Glass'||m.name==='HUD'){m.transparent=true;m.opacity=m.name==='Glass'?.32:.35;m.roughness=.06;m.metalness=0;m.depthWrite=false;o.castShadow=false}
  if(m.name==='F18_Liner'){liner=m;m.emissive.set('#ff5a14')}if(m.name==='F18_Flameholder'){holder=m;m.emissive.set('#ff9440')}if(m.name==='F18_Turbine'){turbine=m;m.emissive.set('#ff3c0c')}if(m===liner||m===holder||m===turbine){m.color.multiplyScalar(m===liner?.3:.5);m.envMapIntensity=.45}      // inside a pipe: little sky reaches it
  for(const k of['map','normalMap','roughnessMap'])if(m[k])m[k].anisotropy=8})
 // Two materials make the nozzle a group of two meshes; both follow the same shape keys
 const N=[];jet.getObjectByName('F18F_Nozzle').traverse(o=>{if(o.isMesh)N.push(o)});noz=N[0];for(const o of N.slice(1))o.morphTargetInfluences=noz.morphTargetInfluences;N.forEach(o=>o.frustumCulled=false)
 lampsUp();for(const e of engines){const m=makePlume(noise,mobile?22:34);m.position.set(rig.nozzle.x,rig.nozzle.z,e.z);jroot.add(m);ENG.push(m)}
 setView('side',true);press();step(0);$('load').remove();ready=true
 self.sim={S,spool,listen,jetSound,get MP3(){return MP3},THREE,renderer,cam,ctl,engines,post,set(o,t){Object.assign(S,o);press();if(o.cam)setView(o.cam,true);T=t??T;Tw=T;for(let i=0;i<3;i++)step(0,true)},step,draw}
 if(!CAP)requestAnimationFrame(t=>{last=t;loop(t)})
}catch(e){console.error(e);$('lt').textContent='The aircraft did not load. Reload the page to try again.'}
