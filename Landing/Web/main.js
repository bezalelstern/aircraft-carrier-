import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {recover} from './recovery.js'
import {wire} from './wire.js'
import {deckSound} from '../../Simulation/Web/deck.js'
import {jetSound,wake} from '../../Aircraft/F18F/Viewer/sound.js'
// Arrested landing on ship round E04. recovery.js holds the pilot, the moving deck, the flight model and the wire. The wires, the landing aid and the deck
// parts are the real moving nodes of the ship file. Axes: metres, Y up, bow toward +X, starboard toward +Z, flight deck at Y 20.
const $=id=>document.getElementById(id),V=(x=0,y=0,z=0)=>new THREE.Vector3(x,y,z),D=Math.PI/180,KT=.514444
const clamp=THREE.MathUtils.clamp,mix=THREE.MathUtils.lerp,ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const DECK=20.02,CAP=location.hash==='#capture'
const NOZ={y:2.12,z:.49}
const mobile=Math.min(innerWidth,innerHeight)<700
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:CAP})
let ratio=Math.min(devicePixelRatio,mobile?1.6:2);renderer.setPixelRatio(ratio)
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.shadowMap.autoUpdate=false
const scene=new THREE.Scene();scene.fog=new THREE.Fog('#c0ccd2',900,7500)
const cam=new THREE.PerspectiveCamera(35,1,.3,16000),lens=new THREE.PerspectiveCamera(2,1,5,16000),ctl=new OrbitControls(cam,renderer.domElement);ctl.enableDamping=true;ctl.minDistance=4;ctl.maxDistance=1500;ctl.maxPolarAngle=1.62
const SUN=V(90,235,-290).normalize()
// Sky, also used once for reflections
const skyM=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{sun:{value:SUN}},vertexShader:'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
fragmentShader:`varying vec3 d;uniform vec3 sun;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float a=.5,s=0.;for(int i=0;i<5;i++){s+=a*n(p);p=p*2.07+3.1;a*=.5;}return s;}
void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(vec3(.47,.60,.68),vec3(.10,.27,.52),pow(y,.52));
 float s=max(dot(v,sun),0.);c+=vec3(1.,.85,.62)*(pow(s,6.)*.10+pow(s,180.)*.5);
 if(v.y>.015){vec2 p=v.xz/(v.y+.09);float k=smoothstep(.50,.78,fb(p*.85+4.))*smoothstep(.015,.16,v.y);c=mix(c,vec3(.86,.89,.92)-.16*fb(p*2.2),k*.85);}
 gl_FragColor=vec4(c,1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}`})
const sky=new THREE.Mesh(new THREE.SphereGeometry(9000,48,24),skyM);sky.frustumCulled=false;scene.add(sky)
{const e=new THREE.Scene(),g=new THREE.SphereGeometry(50,48,24),p=g.attributes.position,col=new Float32Array(p.count*3),c=new THREE.Color(),m=(a,b,t)=>c.set(a).lerp(new THREE.Color(b),t)
 for(let i=0;i<p.count;i++){const h=p.getY(i)/50;h>0?m('#e6eef2','#5f97c9',Math.min(1,h**.55)):m('#7f9aa6','#1b4256',Math.min(1,(-h)**.4));c.multiplyScalar(h>0?1.25:.8).toArray(col,i*3)}
 g.setAttribute('color',new THREE.BufferAttribute(col,3));e.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})))
 const pm=new THREE.PMREMGenerator(renderer);scene.environment=pm.fromScene(e,.02).texture;scene.environmentIntensity=.75;pm.dispose()}
const sun=new THREE.DirectionalLight('#fff0da',3.6);sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile||CAP?2048:4096);Object.assign(sun.shadow.camera,{left:-195,right:195,top:120,bottom:-120,near:20,far:900})
sun.target.position.set(168,10,0);sun.position.copy(sun.target.position).addScaledVector(SUN,420);sun.shadow.normalBias=.09;sun.shadow.bias=-.0004;scene.add(sun,sun.target)
// Sea: small waves in the surface normal, foam along the hull and in the wake. The water moves aft at ship speed.
const seaU={time:{value:0}},seaM=new THREE.MeshStandardMaterial({color:'#0b2f42',roughness:.24,metalness:0})
seaM.onBeforeCompile=s=>{s.uniforms.time=seaU.time
 s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 wp;').replace('#include <begin_vertex>','#include <begin_vertex>\nwp=(modelMatrix*vec4(position,1.)).xyz;')
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
uniform float time;varying vec3 wp;float foam;
float h2(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float wv(vec2 p){float t=time;return n2(p*.035+vec2(t*.12,t*.05))*2.4+n2(p*.11+vec2(-t*.2,t*.16))*.95+n2(p*.33+vec2(t*.4,-t*.3))*.34+n2(p*.95+vec2(-t*.7,t*.6))*.11;}`)
 .replace('#include <color_fragment>',`#include <color_fragment>
 vec2 q=wp.xz+vec2(time*10.3,0.);float x=wp.x,z=abs(wp.z),W=x>270.?20.*clamp((333.-x)/63.,0.,1.):20.;
 float edge=smoothstep(7.,0.,z-W)*step(3.,x)*step(x,334.);float arm=smoothstep(9.+(334.-x)*.03,0.,abs(z-W-(334.-x)*.16))*step(x,334.)*exp(-(334.-x)/260.);
 float back=x<6.?smoothstep(15.+(6.-x)*.05,4.,z)*exp((x-6.)/900.):0.;float g=n2(q*.5)*.55+n2(q*1.7)*.3+n2(q*.13)*.35;
 float cap=smoothstep(.80,.93,n2(q*.09)*.62+n2(q*.55)*.42)*.55;
 foam=clamp(smoothstep(.42,.95,g+max(max(edge*.45,arm*.35),back*.62)-.12)*max(max(edge,arm),back)+cap*smoothstep(1500.,200.,length(vViewPosition)),0.,1.);
 diffuseColor.rgb=mix(diffuseColor.rgb+vec3(.0,.035,.04)*back,vec3(.62,.70,.72),foam);`)
 .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nfloat far_=length(vViewPosition);roughnessFactor=mix(mix(.2,.42,smoothstep(100.,2500.,far_)),.9,foam);')
 .replace('#include <normal_fragment_maps>',`{float e=.35+far_*.0012;vec2 k=wp.xz+vec2(time*10.3,0.);float a=wv(k),b=wv(k+vec2(e,0.)),c=wv(k+vec2(0.,e));float f=.62/(1.+far_*.0011);normal=normalize((viewMatrix*vec4(normalize(vec3((a-b)/e*f,1.,(a-c)/e*f)),0.)).xyz);}`)}
const sea=new THREE.Mesh(new THREE.CircleGeometry(9000,96).rotateX(-Math.PI/2),seaM);sea.receiveShadow=true;scene.add(sea)


let glassM,hudM,ship,gear,jet,rig,node={},flames=[],glow=[],puffs=[],wires=[],ball,run,exit,END=1,t=0,playing=true,rate=1,view='film',ready=false,last
const YC=-.58                                              // the wires sit 0.58 m to starboard of the painted centre line
let TRACK={p:V(61.45,0,-1.325),a:9.11*D,edge:183},WIRE=[0,12.27,25.18],HALF=16,LENS=[102,40],waveAt=null,seed=1
// Everything on the ship rides in this group, so that the deck can heave, pitch and roll over the sea. Turning point: 165 m from the stern
const PX=165,deckG=new THREE.Group(),hull=new THREE.Group();hull.position.x=-PX;deckG.add(hull);deckG.position.x=PX;deckG.rotation.order='YZX';scene.add(deckG)
const jetRoot=new THREE.Group();jetRoot.rotation.order='YZX';hull.add(jetRoot)
const track=(s,off,h)=>{const T=TRACK,c=Math.cos(T.a),n=Math.sin(T.a);return V(T.p.x+s*c-off*n,DECK+h,T.p.z-s*n-off*c)}    // metres along the landing line, metres to port, height
// Afterburner: nested additive cones with standing shock diamonds
const flameM=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:{value:0},p:{value:0}},
 vertexShader:'varying vec2 u;varying vec3 n,e;void main(){u=uv;vec4 m=modelViewMatrix*vec4(position,1.);n=normalize(normalMatrix*normal);e=normalize(-m.xyz);gl_Position=projectionMatrix*m;}',
 fragmentShader:'varying vec2 u;varying vec3 n,e;uniform float time,p;void main(){float x=1.-u.y;float f=pow(abs(dot(n,e)),2.2);float d=pow(.5+.5*cos(x*30.+.6),3.);float fl=.9+.1*sin(time*70.+x*20.);vec3 c=mix(vec3(1.,.62,.28),vec3(.45,.42,1.),smoothstep(0.,.55,x));c=mix(c,vec3(1.,.8,.55),d*.6*(1.-x));gl_FragColor=vec4(c*1.25+d*.5,clamp(f*fl*p*pow(1.-x,1.4)*(.10+d*.55),0.,.8));}'})
function flame(y,z){
 const g=new THREE.Group();for(const [r,l] of[[.36,4.6],[.2,3.2]]){const c=new THREE.CylinderGeometry(r,r*.25,l,28,24,true);c.rotateZ(-Math.PI/2);c.translate(-l/2,0,0);g.add(new THREE.Mesh(c,flameM))}
 const disc=new THREE.Mesh(new THREE.CircleGeometry(.33,28).rotateY(-Math.PI/2),new THREE.MeshBasicMaterial({color:'#ffb066',transparent:true,blending:THREE.AdditiveBlending,depthWrite:false}));disc.position.x=.75;g.add(disc);glow.push(disc)
 g.position.set(-5.95,y,z);jet.add(g);flames.push(g)
}
const puffT=(()=>{const c=document.createElement('canvas');c.width=c.height=64;const x=c.getContext('2d'),g=x.createRadialGradient(32,32,2,32,32,31);g.addColorStop(0,'rgba(255,255,255,.8)');g.addColorStop(1,'rgba(255,255,255,0)');x.fillStyle=g;x.fillRect(0,0,64,64);return new THREE.CanvasTexture(c)})()
for(let i=0;i<14;i++){const s=new THREE.Sprite(new THREE.SpriteMaterial({map:puffT,color:'#cfd4d6',transparent:true,depthWrite:false}));s.visible=false;scene.add(s);puffs.push(s)}

// Pose tables: each control adds its own small rotation and shift to the nodes that it moves
const qa=new THREE.Quaternion(),qb=new THREE.Quaternion()
function pose(p){
 for(const n in node){const o=node[n],r=rig.nodes[n];o.quaternion.fromArray(r.q);o.position.fromArray(r.t)}
 for(const k in rig.props){const P=rig.props[k],x=clamp(((p[k]??0)-P.min)/(P.max-P.min),0,1)*(P.n-1),i=Math.min(P.n-2,Math.floor(x)),f=x-i
  for(const n in P.nodes){const o=node[n],d=P.nodes[n];if(!o)continue
   if(d.q){qa.fromArray(d.q,i*4);qb.fromArray(d.q,i*4+4);qa.set(mix(qa.x,qb.x,f),mix(qa.y,qb.y,f),mix(qa.z,qb.z,f),mix(qa.w,qb.w,f)).normalize();o.quaternion.multiply(qa)}
   if(d.t){o.position.x+=mix(d.t[i*3],d.t[i*3+3],f);o.position.y+=mix(d.t[i*3+1],d.t[i*3+4],f);o.position.z+=mix(d.t[i*3+2],d.t[i*3+5],f)}}}
 for(const n in node)if(/Wheel/.test(n))node[n].quaternion.multiply(qa.setFromAxisAngle(V(0,0,1),-(p.roll_m||0)/(/NLG/.test(n)?.28:.396)))
}

// ---- the ship's moving parts. Every row in the file holds the node names, the axis and the limits
const lampM={}
function prepare(){
 ship.updateMatrixWorld(true);const M=ship.getObjectByName('CVN78_Ford').userData.motions
 wires=M.filter(m=>m.type==='wire').map(m=>wire(THREE,ship,m));const A=wires[0].U,p=wires[0].mid
 TRACK={p:V(p.x,0,p.z),a:Math.atan2(-A.z,A.x),edge:183};WIRE=wires.map(w=>w.mid.clone().sub(p).dot(A));HALF=wires[0].m.half;TRACK.p.addScaledVector(wires[0].port,-YC)
 const m=M.find(m=>m.id==='landing_ball'),o=ship.getObjectByName(m.node);ball={m,o,y:o.position.y,p:o.position.clone()};{const l=ball.p.clone().sub(track(0,0,0)),c=Math.cos(TRACK.a),n=Math.sin(TRACK.a);LENS=[l.x*c-l.z*n,-l.x*n-l.z*c]}
 ship.traverse(o=>{const n=o.isMesh&&o.material.name;if(/^Lens_/.test(n)){lampM[n]=o.material;o.material.emissive.copy(o.material.color);o.material.emissiveIntensity=n==='Lens_Red'?.02:2.6}})
 lampM.amber=lampM.Lens_Amber.color.clone()
}
const val=(k,s=t)=>{const a=run[k],x=clamp(s*60,0,a.length-1.001),i=Math.floor(x);return mix(a[i],a[i+1],x-i)}

// ---- after the stop: the aircraft folds its wings, turns to starboard and leaves the landing area
const WB=5.815,GO=6.5
function taxi(){                                           // the main wheels follow a path of set curvature, the nose wheel angle follows from it
 const S=run.sum;exit=null;if(S.stop==null)return
 const p=track(run.x[run.x.length-1],run.y[run.y.length-1],0),R=11;let back=R*50*D,o
 for(let n=0;n<6;n++){                                     // solve the length of the second turn so that the aircraft ends parallel to the ship
  const plan=[[3,0],[R*62*D,-1/R],[13,0],[back,1/R],[9,0]],L=plan.reduce((a,q)=>a+q[0],0);let x=p.x,y=-p.z,a=TRACK.a+run.yaw[run.yaw.length-1],s=0,v=0,k=0;o=[]
  while(s<L-.02&&o.length<3600){
   let u=s+1.2,j=0;while(j<plan.length-1&&u>plan[j][0])u-=plan[j++][0]
   v=Math.min(3.4,Math.sqrt(1.1*Math.max(.001,L-s)),v+.7/60);k+=clamp(plan[j][1]-k,-.075/60*v,.075/60*v);s+=v/60;a+=k*v/60;x+=Math.cos(a)*v/60;y+=Math.sin(a)*v/60;o.push([x,-y,a,Math.atan(k*WB)/D/75,s])}
  back-=R*o[o.length-1][2]}
 exit={t:S.stop+GO,o}
}
function where(){                                          // aircraft position, heading, steering, metres rolled after the stop
 if(exit&&t>exit.t){const f=clamp((t-exit.t)*60,0,exit.o.length-1.001),i=Math.floor(f),A=exit.o[i],B=exit.o[i+1],m=j=>mix(A[j],B[j],f-i);return{p:V(m(0),DECK+val('z'),m(1)),a:m(2),steer:m(3),s:m(4)}}
 return{p:track(val('x'),val('y'),val('z')),a:TRACK.a+val('yaw'),steer:0,s:0}
}
// ---- landing aid. The pilot reads the height above or below the 3.5 degree path from the ball between the green lights
const EYE=V(6.42,3.05,0)
const ballAt=()=>t>(run.sum.td??run.sum.offPath)||val('x')>LENS[0]-14?null:val('ball')
const SAY=()=>{const S=run.sum;if(exit&&t>exit.t)return t<exit.t+exit.o.length/60?'Taxiing clear of the landing area':'Clear. The wire is back in place'
 return({4:t<5?'Approach: 3.5° glideslope, hook down':'Pilot corrects toward the ball',10:`Wave off: ${{low:'too low',high:'too high',lineup:'too far off center',signal:'red lights'}[S.why]}`,11:'Full power, climbing away',5:`Wire ${S.wire+1} caught, stopping`,6:'Stopped, wire pulls the aircraft back',7:`Hook up, wire ${S.wire+1} retracts`,8:'No wire caught: full power, go around',9:'Bolter: airborne again'})[run.ev[Math.min(run.ev.length-1,Math.round(t*60))]]}

function shot(w){                                          // position, target, vertical field of view
 const j=w.p.clone().add(V(0,2,0)),a=w.a,R=(f,l,u)=>V(j.x+f*Math.cos(a)-l*Math.sin(a),j.y-2+u,j.z-f*Math.sin(a)-l*Math.cos(a)),S=run.sum,at=track,zoom=(c,k,lo,hi)=>[c,j,clamp(k/c.distanceTo(j),lo,hi)]
 if(view==='chase')return[R(-30,3,5.6),R(16,0,1.6),34]
 if(view==='pilot'){const f=v=>hull.worldToLocal(jetRoot.localToWorld(v));return[f(EYE.clone()),f(V(30,1.6,0)),58]}
 if(view==='tower')return zoom(V(84,41,17),1500,9,46)
 if(view==='lso')return zoom(V(41,21.9,-37),900,4,52)
 if(view==='deck')return zoom(at(58,-15,1.75),900,7,42)
 if(view==='plat'){const c=at(46,0,.32);if(t<(S.hit??S.td??S.wave+4)-.25&&j.distanceTo(c)>14)return[c,at(-160,0,206*Math.tan(3.5*D)+1),13];return zoom(V(86,38,18),1500,10,46)}
 if(t<5.6)return[R(-27+t*.9,5.5,4.6),R(20,0,-.4),30]
 if(t<9.4){const c=at(88,-7.5,2.4);return[c,j.clone().add(V(0,-.42*(j.y-DECK),0)),clamp(2300/c.distanceTo(j),5.2,20)]}   // low over the wires: the aircraft comes in over the stern
 if(t<(S.wave??1e9)&&t<11.9){const c=at(42,-12.5,2.2);return[c,j.clone().add(V(0,-.4,0)),clamp(780/c.distanceTo(j),3.2,40)]}
 if(S.wave!=null){if(t<S.wave+3.2)return zoom(at(30,-13,2.4),820,4,46);const k=t-S.wave-3.2;return[R(24,-11,2+k*.3),R(-6,0,1.6),36]}
 if(!S.bolter&&t<S.hit+1.15||S.bolter&&t<S.td+.9){const c=at(24,20.5,1.5);return[c,j.clone().add(V(0,-.7,0)),clamp(800/c.distanceTo(j),20,46)]}
 if(S.bolter){if(t<S.off+2)return zoom(at(196,-13,3.2),620,7,46);const k=t-S.off-2;return[R(25,10,2.4+k*.2),R(-7,0,1.6),36]}
 if(t<S.stop+.5){const q=S.stop-S.hit,k=(t-S.hit)/q,c=at(mix(121,127,ease(k)),-20,17);return[c,R(mix(-6,-3,k),mix(0,-2.5,k),0),clamp(1350/c.distanceTo(j),16,46)]}
 if(t<S.stop+4.6)return[R(-16.5,9.5,3),R(-4.6,.6,.9),40]
 const k=ease((t-exit.t-2)/6),b=at(val('x',S.stop)-24,-10,9);return[at(val('x',S.stop)+17-k*2,13+k*4,3.4+k*7),j.clone().add(V(0,-.2,0)).lerp(b,k*.12),mix(38,34,k)]
}
let dg=null
function apply(){
 const x=val('x'),S=run.sum,w=where(),td=S.td??1e9
 deckG.position.y=val('heave');deckG.rotation.set(val('droll'),0,val('dpitch'))
 jetRoot.position.copy(w.p);jetRoot.rotation.set(t<td?val('roll')-val('droll'):val('roll'),w.a,val('th'))
 pose({gear:0,main_compress:val('mc'),nose_compress:val('nc'),hook:val('hook'),flaps:val('flaps'),pitch:val('pitch'),roll:val('ail'),rudder:val('rudder'),wing_fold:val('fold'),steer:w.steer,roll_m:t<td?0:Math.max(0,x-val('x',td))+w.s})
 const ab=val('ab');flameM.uniforms.p.value=ab;flameM.uniforms.time.value=t;for(const f of flames)f.children.forEach((c,i)=>{c.visible=i<2?ab>.01:true;if(i<2)c.scale.x=.55+.45*ab+.03*Math.sin(t*61+i)})
 for(const d of glow)d.material.opacity=.05+.25*val('thr')+.7*ab
 // wire: pulled by the hook, then wound back by the engine below deck
 wires.forEach((o,i)=>{if(i!==S.wire||S.hit==null||t<S.hit)return o.set()
  if(t<S.let)return o.set({run:val('run'),side:val('hy')-YC,up:val('hz'),kink:val('kink'),phase:val('since'),k:t-S.hit,tension:val('tension')})
  const k=t-S.let;o.set({run:S.left*(1-ease(k/20)),side:S.leftY*(1-ease(k/20)),up:mix(S.up,.05,ease(k/.35))+.08*ease((k-19)/1),tension:1.2e4,loose:Math.exp(-k/2.2)*(1-ease((k-14)/5)),phase:0,t:k})})
 dg=ballAt();const red=S.wave!=null&&t>S.wave&&t<S.wave+5&&Math.floor((t-S.wave)*3.4)%2===0,off=S.wave!=null&&t>S.wave&&t<S.wave+5
 lampM.Lens_Red.emissiveIntensity=red?2.4:.02;lampM.Lens_Green.emissiveIntensity=off?.02:2.6
 if(dg!=null){const half=ball.m.max,v=clamp(dg/(ball.m.degrees/2),-1,1);ball.o.position.y=ball.y+v*half;const low=v<-.66;lampM.Lens_Amber.color.set(low?'#ff2a10':'#ffb02a');lampM.Lens_Amber.emissive.copy(lampM.Lens_Amber.color)}
 $('ball').textContent=dg==null?'':off?'Wave off':Math.abs(dg)<.04?'Ball centered':(dg>0?'High ':'Low ')+Math.abs(dg).toFixed(2)+'°'
 puffs.forEach((p,i)=>{const k=S.td==null?-1:t-S.td-Math.floor(i/2)*.035,sd=i%2?1:-1;p.visible=k>0&&k<1.3;if(p.visible){const q=track(val('x',S.td)+Math.floor(i/2)*1.7-k*9,val('y',S.td)+sd*1.6+Math.sin(i*7)*k*.5,.25+k*1.1);p.position.copy(q);p.scale.setScalar(.7+k*3.4);p.material.opacity=.42*(1-k/1.3)}})
 seaU.time.value=t+40
 const down=t>=td&&!(S.off&&t>S.off),caught=S.hit!=null&&t>=S.hit,num=(k,l,v,u)=>{if($('l-'+k).textContent!==l)$('l-'+k).textContent=l;$('t-'+k).textContent=v;$('u-'+k).textContent=u},neg=v=>v.startsWith('-')?'\u2212'+v.slice(1):v
 down?num('v','Deck speed',Math.round((exit&&t>exit.t?Math.min(3.4,(t-exit.t)*.7)*(t<exit.t+exit.o.length/60-3?1:0):val('vdeck'))/KT),'kt'):num('v','Airspeed',Math.round(val('vair')/KT),'kt')
 caught?num('h','Wire tension',Math.round(val('tension')/1e3),'kN'):num('h','Above deck',neg(val('z')<10?val('z').toFixed(1):val('z').toFixed(0)),'m')
 down?num('g','G force',Math.max(0,val('g')).toFixed(1),'g'):num('g','Sink rate',neg(val('sink').toFixed(1)),'m/s')
 caught?num('w','Wire out',Math.round(wires[S.wire].run),'m'):num('w','Off center',Math.abs(val('lineup')).toFixed(1),'m')
 $('wo').disabled=!(t<Math.min(td,S.wave??1e9)&&val('x')<-60)
 const say=SAY();if($('say').textContent!==say)$('say').textContent=say;$('seek').value=t/END
 return w
}
function aim(){
 const w=apply();scene.updateMatrixWorld(true)
 if(view!=='free'){const [p,q,f]=shot(w);if(glassM){glassM.opacity=view==='pilot'?.05:.32;hudM.opacity=view==='pilot'?.10:.35}deckG.updateMatrixWorld(true);hull.localToWorld(p);hull.localToWorld(q);cam.up.set(0,1,0);cam.position.copy(p);cam.lookAt(q)
  const A=cam.aspect;if(A<1&&(view==='film'||view==='chase')&&p.distanceTo(q)<60)cam.position.sub(q).multiplyScalar(1.4).add(q)   // keep the subject inside narrow screens
  if(cam.position.y<20.3&&cam.position.x<334&&cam.position.x>0&&Math.abs(cam.position.z)<38)cam.position.y=20.3
  cam.fov=A<1.5?2*Math.atan(Math.tan(f*D/2)*Math.min(1.5/A,view==='pilot'?1.35:view==='plat'?1:2.3))/D:f}
 else{const c=hull.localToWorld(w.p.clone().add(V(0,2,0)));cam.position.add(c.clone().sub(ctl.target));ctl.target.copy(c);ctl.update();cam.fov=cam.aspect<1?50:38}
 cam.near=view==='pilot'?.12:.3;if(self.sim?.stop&&sim.clean)cam.clearViewOffset();else cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*(cam.aspect<1?.05:.07),innerWidth,innerHeight);cam.updateProjectionMatrix();sky.position.copy(cam.position);sea.position.set(cam.position.x,0,cam.position.z)
 $('cross').hidden=!(view==='plat'&&t<(run.sum.hit??run.sum.td??run.sum.wave+4)-.25)
}
function draw(){
 aim();renderer.setScissorTest(false);renderer.setViewport(0,0,innerWidth,innerHeight);renderer.shadowMap.needsUpdate=true;renderer.render(scene,cam)
 // small picture: the landing aid as the pilot sees it, enlarged
 const on=dg!=null;$('lens').hidden=!on;if(!on)return
 const b=$('lensbox').getBoundingClientRect(),e=jetRoot.localToWorld(EYE.clone()),c=hull.localToWorld(ball.p.clone().setY(ball.y));lens.position.copy(e);lens.lookAt(c);lens.fov=2*Math.atan(1.75/e.distanceTo(c))/D;lens.aspect=b.width/b.height;lens.updateProjectionMatrix()
 jetRoot.visible=false;renderer.setScissorTest(true);renderer.setScissor(b.left,innerHeight-b.bottom,b.width,b.height);renderer.setViewport(b.left,innerHeight-b.bottom,b.width,b.height);renderer.render(scene,lens);jetRoot.visible=true;renderer.setScissorTest(false)
}
function solve(keep){
 const n=k=>+$(k).value,o={mass:n('mass')*1000,wind:n('wind')*KT,aim:n('aim'),off:n('off'),rough:n('rough')/100,seed,waveAt,wires:WIRE,half:HALF,yc:YC,deckEnd:TRACK.edge,xs:TRACK.p.x,lens:LENS,ramp:-58}
 run=recover(o);const S=run.sum;S.offPath=S.off??run.x.length/60
 if(S.hit!=null){let i=run.hz.length-1;while(i>0&&!(run.hz[i]>0))i--;S.let=i/60;S.left=run.run[i];S.leftY=run.hy[i]-YC;S.up=run.hz[i]}
 taxi();END=S.hit==null?run.x.length/60:Math.max(S.let+20.5,exit.t+exit.o.length/60+1.5)
 $('o-mass').textContent=o.mass/1000+' t';$('o-wind').textContent=n('wind')+' kt';$('o-aim').textContent=n('aim')?(n('aim')>0?'+':'\u2212')+Math.abs(n('aim'))+' m':'On target';$('o-off').textContent=n('off')?Math.abs(n('off'))+' m '+(n('off')>0?'left':'right'):'Centered';$('o-rough').textContent=n('rough')?n('rough')+'%':'Calm'
 const cl=S.rampClear!=null?` The hook cleared the stern by ${S.rampClear.toFixed(1)} m.`:''
 $('res').textContent=S.wave!=null?`Waved off ${{low:'because the aircraft was too low',high:'because the aircraft was too high',lineup:'because the aircraft was too far off center',signal:'by your signal'}[S.why]}.${cl}`:S.bolter?`The hook missed every wire, so the aircraft goes around.${cl}`:`Wire ${S.wire+1}. Touched down at ${S.sinkTd.toFixed(1)} m/s, stopped in ${(S.stop-S.hit).toFixed(1)} s and ${Math.round(S.stopRun)} m. Peak ${S.peak.toFixed(1)} g, ${Math.round(S.tmax/1e3)} kN in each half of the wire.${cl}`
 $('pass').textContent=seed;t=keep??0
}
function play(p){playing=p;$('play').textContent=p?'Pause':'Play'}
$('play').onclick=()=>{if(!ready)return;if(t>=END-.02)t=0,play(true);else play(!playing)}
$('rate').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;$('rate').textContent={1:'1×',.5:'½×',.25:'¼×'}[rate]}
$('seek').oninput=()=>{if(ready){t=+$('seek').value*END;play(false)}}
$('cam').onchange=()=>{view=$('cam').value;if(view==='free'){const c=hull.localToWorld(where().p);cam.position.copy(c).add(V(22,9,24));ctl.target.copy(c)}ctl.enabled=view==='free'}
$('setb').onclick=()=>{const h=$('set').hidden=!$('set').hidden;$('setb').setAttribute('aria-expanded',!h);$('setb').setAttribute('aria-pressed',!h)}
let later;$('mass').value=19.5;$('wind').value=25;$('aim').value=0;$('off').value=0;$('rough').value=30;for(const k of['mass','wind','aim','off','rough'])$(k).oninput=()=>{clearTimeout(later);later=setTimeout(()=>{if(ready){waveAt=null;solve();play(true)}},70)}
$('next').onclick=()=>{if(!ready)return;seed++;waveAt=null;solve();play(true)}
$('wo').onclick=()=>{waveAt=t;solve(t);play(true)}   // the red lights: the same pass, flown differently from this moment
ctl.enabled=false
function size(){renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',size);size()
// Paths are relative to this page inside the repository. The single-file version carries the same files in self.SIM_FILES as base64.
const FILES=['../../Web/Ford-E04-web.glb','../../Aircraft/F18F/Web/F18F-G07-web.glb','../../Aircraft/F18F/Web/F18F-rig.json','../../Web/Ford-Equipment-Q01-light.glb','../../Aircraft/F18F/Viewer/sound/idle.mp3','../../Aircraft/F18F/Viewer/sound/turbine.mp3']
let MP3,got=0;async function grab(u){if(self.SIM_FILES)return Uint8Array.from(atob(SIM_FILES[u]),c=>c.charCodeAt(0)).buffer;const r=await fetch((self.SIM_BASE??'')+(self.SIM_BASE!=null?u.split('/').pop():u));if(!r.ok)throw Error(u+' HTTP '+r.status);const q=[],d=r.body.getReader();for(;;){const{done,value}=await d.read();if(done)break;q.push(value);got+=value.length;$('lt').textContent=`Loading ship and aircraft, ${(got/1e6).toFixed(1)} of 12.6 MB`;$('bar').style.width=Math.min(100,got/12.6e4)+'%'}return new Blob(q).arrayBuffer()}
// Decode the packed images straight from the file. The loader's own way goes through blob: links, which some previews block, and the paint is lost.
const inline=parser=>({name:'EXT_texture_webp',async loadTexture(i){
 const j=parser.json,d=j.textures[i],s=j.images[d.extensions?.EXT_texture_webp?.source??d.source],q=j.samplers?.[d.sampler]??{};if(s.bufferView==null)return parser.loadTextureImage(i,d.extensions?.EXT_texture_webp?.source??d.source,parser.textureLoader)
 const blob=new Blob([await parser.getDependency('bufferView',s.bufferView)],{type:s.mimeType}),im=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'}).catch(()=>createImageBitmap(blob))
 const t=new THREE.Texture(im);t.flipY=false;t.name=d.name||s.name||'';t.wrapS=t.wrapT=q.wrapS===33071?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;parser.associations.set(t,{textures:i});return t}})
const gl=b=>new GLTFLoader().register(inline).setMeshoptDecoder(MeshoptDecoder).parseAsync(b,'')
try{
 const [a,b,r,q,...mp3]=await Promise.all(FILES.map(grab));MP3=mp3;$('lt').textContent='Preparing the scene';rig=JSON.parse(new TextDecoder().decode(r))
 ship=(await gl(a)).scene;jet=(await gl(b)).scene;gear=(await gl(q)).scene
 for(const g of[ship,gear])g.traverse(o=>{if(o.isMesh){o.castShadow=o.name!=='TieDowns';o.receiveShadow=true;for(const k of['map','normalMap','roughnessMap'])if(o.material[k])o.material[k].anisotropy=8}})
 jet.traverse(o=>{if(rig.nodes[o.name])node[o.name]=o;if(o.isMesh){o.castShadow=o.receiveShadow=true;const m=o.material;if(m.map)m.map.anisotropy=8;if(/^F18_(Liner|Flameholder|Turbine)$/.test(m.name)&&!m.userData.dim){m.userData.dim=1;m.color.multiplyScalar(m.name==='F18_Liner'?.3:.5);m.envMapIntensity=.45}if(/Lamp(ApproachAmber|Position)/.test(m.name)){m.emissive.copy(m.color);m.emissiveIntensity=3}if(m.name==='Glass'){glassM=m;m.transparent=true;m.opacity=.32;m.roughness=.04;m.metalness=0;m.color.set('#4a3a26');m.depthWrite=false;o.castShadow=false}if(m.name==='HUD'){hudM=m;m.transparent=true;m.opacity=.35;m.depthWrite=false;o.castShadow=false}}})
 hull.add(ship,gear);jetRoot.add(jet);prepare();flame(NOZ.y,-NOZ.z);flame(NOZ.y,NOZ.z)
 ready=true;$('load').remove();solve();play(true);draw()
}catch(e){$('lt').textContent='The models could not be loaded: '+e.message+'. Reload the page to try again.';throw e}
// ---------------------------------------------------------------- sound: starts after a tap, silent while paused
let ctx,eng,deck,heard=false,prevT=0,prevRun,nextS=0;const camOld=V(),jetOld=V(),nz=V(),off_=V(),rt=V(),fw=V()
const spot=p=>{off_.copy(p).sub(cam.position);const dist=off_.length();return{dist,pan:off_.dot(rt.set(1,0,0).applyQuaternion(cam.quaternion))/Math.max(dist,4)}}
function events(){                                         // [time, sound, place, level, pitch]
 const S=run.sum,g=(a,...b)=>a==null?[]:[[a,...b]];
 let n=null;for(let i=Math.ceil((S.td??1e9)*60);i<run.nc.length;i++)if(run.nc[i]>.08){n=i/60;break}
 return[[(S.td??1e9),'chirp','jet',1.0,1],[(S.td??1e9)+.035,'chirp','jet',.8,1.12],[(S.td??1e9),'slam','jet',1,1],[(S.td??1e9)+.032,'slam','jet',.55,1.12],...g(n,'slam','jet',.5,1.3),...g(n&&n+.01,'chirp','jet',.4,1.3),...g(S.hit,'wire','wire',1.7,1),...g(S.hit&&S.hit+.02,'clank','jet',.6,.8),...g(S.stop&&S.stop+.25,'clank','wire',.45,.7),...g(S.stop&&S.stop+4.0,'latch','jet',.4,.8),...g(S.stop&&S.stop+11.0,'clank','jet',.3,1.5),...g(S.let&&S.let+19.6,'clank','wire',.35,.9)]}
function hear(at,playNow=playing){
 const S=run.sum,j=nz.set(-6,2.1,0).applyMatrix4(jetRoot.matrixWorld),e=spot(j);off_.multiplyScalar(-1);const angle=Math.acos(clamp(off_.dot(fw.set(-1,0,0).transformDirection(jetRoot.matrixWorld))/Math.max(e.dist,.01),-1,1))/D
 const gap=t-prevT,jump=prevRun!==run||gap<-.001||gap>.4,cut=jump||cam.position.distanceTo(camOld)-j.distanceTo(jetOld)>5;camOld.copy(cam.position);jetOld.copy(j)
 const inside=view==='pilot',slo=rate<1,dv=(k)=>(val(k,t+.02)-val(k,Math.max(0,t-.02)))/(t<.02?t+.02:.04),x=val('x')
 const E={dry:Math.max(clamp(val('thr'),0,1)**.55,t>(S.td??1e9)?(exit&&t>exit.t?.18:0):.64),ab:val('ab')};eng.update({engines:[E,E],dist:e.dist,angle,pan:e.pan,air:false,slow:slo,inside,cut,quiet:jump,front:.42},at)
 const w=S.wire>=0?WIRE[S.wire]:0,on=t>=S.hit&&!(t>=S.stop),out=S.let!=null&&t>S.let&&t<S.let+20?9:0,go=exit&&t>exit.t&&t<END-1.6?3:0,deckRoll=t>(S.td??1e9)&&!(S.off&&t>S.off)?val('vdeck')+go:0
 deck.update({places:{cat:spot(track(120,0,.3)),jbd:spot(V(204,21,-3.3)),jet:spot(jetRoot.position),wire:spot(track(w,0,.3))},speeds:{shuttle:0,jbd:0,gear:0,flaps:dv('flaps'),fold:dv('fold'),hook:S.stop==null||t<S.stop?0:dv('hook'),pay:on?val('vdeck'):out},
  roll:deckRoll,scrape:t>(S.td??1e9)&&val('hook')>.3&&(S.hit==null||t<S.hit+.05)?1:0,wind:+$('wind').value*KT,inside,slow:slo,cut},at)
 if(playNow&&!jump)for(const[a,n,p,g,r]of events())if(a>prevT&&a<=t)n==='slam'?deck.slam(g,at+.004,r,inside):deck.hit(n,p,g*(inside?.6:1),at+.004,r)
 prevT=t;prevRun=run}
async function build(c){const[i,j]=await Promise.all(MP3.map(b=>c.decodeAudioData(b.slice(0))));// last stage: linear up to 0.7, then a soft knee that never passes 0.95
 const pre=c.createGain(),end=c.createWaveShaper(),k=new Float32Array(4097);for(let n=0;n<4097;n++){const x=(n/2048-1)*2.5,a=Math.abs(x);k[n]=Math.sign(x)*(a<.7?a:.7+.25*Math.tanh((a-.7)/.25))}
 pre.gain.value=.4;end.curve=k;pre.connect(end).connect(c.destination);eng=jetSound(c,pre,{idle:i,turbine:j});deck=deckSound(c,eng.bus,eng.noise,eng)}
const tip=s=>{$('tip').textContent=s;$('tip').hidden=false;setTimeout(()=>$('tip').hidden=true,5000)}
async function sound(o){heard=o;$('snd').setAttribute('aria-pressed',o);
 try{if(o&&!ctx){wake();ctx=new(self.AudioContext??self.webkitAudioContext)();ctx.resume();await build(ctx)}
  if(!ctx)return;if(o){await ctx.resume();if(/iP(hone|ad|od)/.test(navigator.userAgent)||navigator.maxTouchPoints>1&&/Mac/.test(navigator.platform))tip('No sound? Check the silent switch and the volume.')}else{eng?.setVolume(0);setTimeout(()=>{if(!heard)ctx.suspend()},400)}
 }catch(e){console.error(e);heard=false;$('snd').setAttribute('aria-pressed',false);tip('Sound is blocked in this preview. Open the file in a browser.')}}
$('snd').onclick=()=>{if(ready)sound(!heard)}
addEventListener('visibilitychange',()=>{if(ctx&&heard)document.hidden?ctx.suspend():ctx.resume()})
let slow=0,fr=0
self.sim={get run(){return run},get exit(){return exit},get END(){return END},set seed(x){seed=x},set waveAt(x){waveAt=x},hull,set t(x){t=x},get t(){return t},solve,draw,aim,hear,build,events,get eng(){return eng},set view(v){view=v;$('cam').value=v},scene,cam,renderer,wires,node,stop:CAP,THREE}
if(!sim.stop)renderer.setAnimationLoop(now=>{const dt=Math.min(.1,(now-(last??now))/1000);last=now;if(document.hidden)return
 if(playing){t+=dt*rate;if(t>=END){t=END;play(false)}}
 draw();if(deck&&heard){eng.setVolume(playing?+$('vol').value:0);hear(ctx.currentTime)}fr++;if(dt>.045)slow++;if(fr===60){if(slow>30&&ratio>.8){ratio=Math.max(.8,ratio*.8);size()}fr=slow=0}})
