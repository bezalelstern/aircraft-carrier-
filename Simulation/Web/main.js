import * as THREE from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {launch,landing} from './sim.js'
import {jetSound,wake} from '../../Aircraft/F18F/Viewer/sound.js'
import {deckSound} from './deck.js'
// Axes: metres, Y up, bow toward +X, starboard toward +Z, waterline at Y 0, flight deck at Y 20.
const $=id=>document.getElementById(id),V=(x,y,z)=>new THREE.Vector3(x,y,z),D=Math.PI/180,KT=.514444
const clamp=THREE.MathUtils.clamp,mix=THREE.MathUtils.lerp,ease=t=>{t=clamp(t,0,1);return t*t*(3-2*t)}
const DECK=20.02,SHIPV=20*KT
// Tracks measured on ship models D14 to D18: bow catapult 2 and the angled landing line through the middle of the wires
const TRACK={launch:{p:V(221.62,0,-4.29),a:1.499*D,edge:113.5},landing:{p:V(60.83,0,-1.83),a:9.09*D,edge:183}}
const WIRE=[0,12.39,25.3],HALF=16.67,HINGE=V(205.76,20.03,-3.3)
const NOZ={y:2.12,z:.445}
const mobile=Math.min(innerWidth,innerHeight)<700
const renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:true,powerPreference:'high-performance',preserveDrawingBuffer:location.hash==='#capture'})
let ratio=Math.min(devicePixelRatio,mobile?1.6:2);renderer.setPixelRatio(ratio)
renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=.95
renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap
const scene=new THREE.Scene();scene.fog=new THREE.Fog('#c0ccd2',900,7500)
const cam=new THREE.PerspectiveCamera(35,1,.3,16000),ctl=new OrbitControls(cam,renderer.domElement);ctl.enableDamping=true;ctl.minDistance=4;ctl.maxDistance=1500;ctl.maxPolarAngle=1.62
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
const sun=new THREE.DirectionalLight('#fff0da',3.6);sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile||location.hash==='#capture'?2048:4096);Object.assign(sun.shadow.camera,{left:-195,right:195,top:120,bottom:-120,near:20,far:900})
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

let glassM,hudM,ship,jet,rig,node={},jbd,struts=[],shuttle,wires=[],cables=[],flames=[],glow=[],puffs=[],run,mode='launch',t=0,playing=true,rate=1,view='film',ready=false,last,cutId=''
const jetRoot=new THREE.Group();jetRoot.rotation.order='YZX';scene.add(jetRoot)
const mat=(c,r=.6,m=0)=>new THREE.MeshStandardMaterial({color:c,roughness:r,metalness:m})
// Move the triangles that pass test(x,y,z of the centre) out of a merged ship mesh, onto a pivot.
function cut(name,pivot,test){
 const g=new THREE.Group();g.position.copy(pivot);scene.add(g);let n=0;const a=V(),c=V()
 ship.getObjectByName(name).traverse(o=>{if(!o.isMesh)return;const P=o.geometry.attributes.position,I=o.geometry.index.array,keep=[],take=[]
  for(let i=0;i<I.length;i+=3){c.set(0,0,0);for(let k=0;k<3;k++)c.add(a.fromBufferAttribute(P,I[i+k]).applyMatrix4(o.matrixWorld));c.divideScalar(3);(test(c)?take:keep).push(I[i],I[i+1],I[i+2])}
  if(!take.length)return;n+=take.length/3;const q=o.geometry.clone();q.setIndex(take);o.geometry.setIndex(keep);const m=new THREE.Mesh(q,o.material);m.applyMatrix4(o.matrixWorld);m.position.sub(pivot);m.castShadow=m.receiveShadow=true;g.add(m)})
 g.userData.tris=n;return g
}
const shipZ=(p,s,off,a)=>[p.x+s*Math.cos(a)-off*Math.sin(a),p.z-s*Math.sin(a)-off*Math.cos(a)]    // along the track, metres to port
const at=(m,s,off,h)=>{const T=TRACK[m],[x,z]=shipZ(T.p,s,off,T.a);return V(x,DECK+h,z)}
function prepare(){
 ship.updateMatrixWorld(true)
 jbd=cut('BlastDeflectors',HINGE,c=>c.x>201&&c.x<205.76&&c.z>-8.85&&c.z<2.25&&c.y>20.011)
 const top=cut('FlightDeck',HINGE,c=>c.x>200.95&&c.x<205.9&&c.z>-8.9&&c.z<2.3);jbd.add(top);top.position.set(0,.012,0)
 const pit=new THREE.Mesh(new THREE.PlaneGeometry(4.75,10.9).rotateX(-Math.PI/2),mat('#17191a',.9));pit.position.set(203.4,20.012,-3.3);pit.receiveShadow=true;scene.add(pit)
 const slab=new THREE.Mesh(new THREE.BoxGeometry(4.5,.16,10.6),mat('#4b4f50',.7,.2));slab.position.set(-2.3,-.13,0);slab.castShadow=true;jbd.add(slab)
 for(let i=0;i<6;i++){const s=new THREE.Mesh(new THREE.CylinderGeometry(.09,.09,1,12),mat('#b9bdb9',.45,.5));s.userData.z=-4.6+i*1.84;s.castShadow=true;scene.add(s);struts.push(s)}
 shuttle=cut('Catapults',at('launch',6.62,0,0),c=>c.x>227.3&&c.x<229.1&&c.z>-4.72&&c.z<-4.2&&c.y>20.052)
 const L=TRACK.landing,cs=Math.cos(L.a),sn=Math.sin(L.a)
 wires=WIRE.map(w=>{const [x,z]=shipZ(L.p,w,0,L.a);return cut('ArrestingGear',V(x,DECK,z),c=>{const dx=c.x-x,dz=c.z-z;return Math.abs(dx*cs-dz*sn)<.12&&Math.abs(dx*sn+dz*cs)<HALF-.2&&c.y>20.02})})
 for(let i=0;i<2;i++){const c=new THREE.Mesh(new THREE.CylinderGeometry(.045,.045,1,10),mat('#c4c8c6',.5,.3));c.castShadow=true;scene.add(c);cables.push(c)}
}
function span(m,a,b){m.position.copy(a).add(b).multiplyScalar(.5);m.scale.set(1,a.distanceTo(b),1);m.quaternion.setFromUnitVectors(V(0,1,0),b.clone().sub(a).normalize())}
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
const val=(k,s=t)=>{const a=run[k],x=clamp(s*60,0,a.length-1.001),i=Math.floor(x);return mix(a[i],a[i+1],x-i)}
const jetAt=s=>at(mode,val('x',s),0,val('z',s))

const SAY=mode=>({0:'Blast deflector up, shuttle engaged',1:'Full power, control check, afterburner',2:'Catapult stroke: 91 m in '+run.sum.time?.toFixed(1)+' s',3:val('gear')>0&&val('gear')<1?'Airborne, landing gear up':'Airborne, climbing',4:'Approach: 3.5° glideslope, hook down',5:`Wire ${run.sum.wire+1} caught, stopping`,6:'Stopped, wire pulls the aircraft back',7:'Hook up, wings folding',8:'No wire caught: full power, go around',9:'Bolter: airborne again'})[run.ev[Math.min(run.ev.length-1,Math.round(t*60))]]

function shot(){                                           // position, target, vertical field of view
 const j=jetAt(t).add(V(0,2,0)),a=TRACK[mode].a,s=val('x'),R=(f,l,u)=>V(j.x+f*Math.cos(a)-l*Math.sin(a),j.y-2+u,j.z-f*Math.sin(a)-l*Math.cos(a)),S=run.sum
 if(view==='chase'){const b=1-ease((t-(S.rel??99))/3);return mode==='launch'?[R(-25,9-3*(1-b),5.5),R(14,0,2.4),34]:[R(-30,3,5.6),R(16,0,1.6),34]}
 if(view==='pilot'){const e=jetRoot.localToWorld(V(...(self.eye??[6.42,3.05]),0));return[e,jetRoot.localToWorld(V(30,2.2,0)),62]}
 if(view==='tower')return[V(84,41,17),j,clamp(1500/j.distanceTo(V(84,41,17)),9,46)]
 if(view==='deck')return mode==='launch'?[at(mode,62,17,1.75),j,clamp(900/j.distanceTo(at(mode,62,17,1.75)),7,42)]:[at(mode,58,-15,1.75),j,clamp(900/j.distanceTo(at(mode,58,-15,1.75)),7,42)]
 if(mode==='launch'){const T0=S.t0
  if(t<5.3)return[R(15-t*.55,11.5,2.1+t*.12),R(-.7,0,1.8),38]
  if(t<T0-.25)return[R(-9.2,8.6-(t-5.3)*.2,1.35),R(-.6,.2,2.1),40]
  if(t<S.rel-.15){const k=t-T0;return[R(5-k*2.4,20,2.6),R(.5+k*.7,0,2),32]}
  if(t<S.off+3){const c=at(mode,126,21,3.6);return[c,j,clamp(620/c.distanceTo(j),7,44)]}
  const k=t-S.off-3;return[R(25-k*.5,-10,1.2+k*.25),R(-7,0,1.6),36]}
 if(t<5.6)return[R(-27+t*.9,5.5,4.6),R(20,0,-.4),30]
 if(t<11.9){const c=at(mode,42,-12.5,2.2);return[c,j.clone().add(V(0,-.4,0)),clamp(780/c.distanceTo(j),3.2,40)]}
 if(!S.bolter&&t<S.hit+1.15||S.bolter&&t<S.td+.9){const c=at(mode,24,20.5,1.5);return[c,j.clone().add(V(0,-.7,0)),clamp(800/c.distanceTo(j),20,46)]}
 if(S.bolter){if(t<S.off+2){const c=at(mode,196,-13,3.2);return[c,j,clamp(620/c.distanceTo(j),7,46)]}const k=t-S.off-2;return[R(25,10,2.4+k*.2),R(-7,0,1.6),36]}
 if(t<S.stop+.5){const w=S.stop-S.hit,k=(t-S.hit)/w;const c=at(mode,mix(121,127,ease(k)),-20,17);return[c,R(mix(-6,-12,k),0,0),clamp(1350/c.distanceTo(j),16,46)]}
 if(t<S.stop+4.6)return[R(-12.5,8.5,2.4),R(-4.2,0,1.3),40]
 const k=t-S.stop-4.6;return[R(17,13-k*.5,3.4+k*.25),R(-.6,0,2),38]
}
function apply(){
 const x=val('x'),S=run.sum,L=mode==='launch'
 jetRoot.position.copy(jetAt(t));jetRoot.rotation.set(0,TRACK[mode].a,val('th'))
 const roll_m=L?Math.min(x,S.offX??x):Math.max(0,x-val('x',S.td))
 pose({gear:val('gear'),main_compress:val('mc'),nose_compress:val('nc'),launch_bar:val('bar'),hook:val('hook'),flaps:val('flaps'),pitch:val('pitch'),roll:val('roll'),rudder:val('rudder'),wing_fold:val('fold'),roll_m})
 const ab=val('ab');flameM.uniforms.p.value=ab;flameM.uniforms.time.value=t;for(const f of flames)f.children.forEach((c,i)=>{c.visible=i<2?ab>.01:true;if(i<2)c.scale.x=.55+.45*ab+.03*Math.sin(t*61+i)})
 for(const d of glow)d.material.opacity=.05+.25*val('thr')+.7*ab
 const up=val('jbd')*56*D;jbd.rotation.z=-up
 for(const s of struts){s.visible=up>.03;const z=HINGE.z+s.userData.z;span(s,V(202.6,20.03,z),V(HINGE.x-3.2*Math.cos(up),HINGE.y+3.2*Math.sin(up)-.17,z))}
 shuttle.position.copy(at('launch',6.62+(L?val('shut'):0),0,0))
 const hz=L?0:val('hz'),w=S.wire,on=hz>0
 wires.forEach((o,i)=>o.visible=L||i!==w||!on);for(const c of cables)c.visible=on
 if(on){const h=at(mode,val('hx'),0,hz);span(cables[0],at(mode,WIRE[w],HALF,.06),h);span(cables[1],at(mode,WIRE[w],-HALF,.06),h)}
 puffs.forEach((p,i)=>{const k=L||S.td==null?-1:t-S.td-Math.floor(i/2)*.035,sd=i%2?1:-1;p.visible=k>0&&k<1.3;if(p.visible){const q=at(mode,val('x',S.td)+Math.floor(i/2)*1.7-k*9,sd*1.6+Math.sin(i*7)*k*.5,.25+k*1.1);p.position.copy(q);p.scale.setScalar(.7+k*3.4);p.material.opacity=.42*(1-k/1.3)}})
 seaU.time.value=t+(L?0:40)
 $('t-v').textContent=Math.round(val('vair')/KT);$('t-h').textContent=val('z')<-.5?'\u2212'+Math.abs(val('z')).toFixed(1):val('z')<10?Math.max(0,val('z')).toFixed(1):Math.round(val('z'))
 $('t-g').textContent=Math.max(0,val('g')).toFixed(1);$('t-p').textContent=(val('th')/D).toFixed(0).replace('-0','0').replace('-','\u2212');$('say').textContent=SAY();$('seek').value=t/(run.x.length/60)
}
function aim(){
 apply();jetRoot.updateMatrixWorld(true)
 if(view!=='free'){const [p,q,f]=shot();if(glassM){glassM.opacity=view==='pilot'?.08:.32;hudM.opacity=view==='pilot'?.13:.35}cam.up.set(0,1,0);cam.position.copy(p);if(view==='pilot')cam.up.set(0,1,0);cam.lookAt(q)
  // Keep the subject inside narrow screens by widening the vertical angle
  const A=cam.aspect;if(A<1&&(view==='film'||view==='chase'))cam.position.sub(q).multiplyScalar(1.4).add(q);if(cam.position.y<21.2&&cam.position.x<334&&cam.position.x>0)cam.position.y=21.2;
  cam.fov=A<1.5?2*Math.atan(Math.tan(f*D/2)*Math.min(1.5/A,view==='pilot'?1.35:2.3))/D:f}
 else{const c=jetAt(t).add(V(0,2,0));cam.position.add(c.clone().sub(ctl.target));ctl.target.copy(c);ctl.update();cam.fov=cam.aspect<1?50:38}
 cam.near=view==='pilot'?.12:.4;if(self.sim?.stop&&sim.clean)cam.clearViewOffset();else cam.setViewOffset(innerWidth,innerHeight,0,innerHeight*(cam.aspect<1?.05:.07),innerWidth,innerHeight);cam.updateProjectionMatrix();sky.position.copy(cam.position);sea.position.set(cam.position.x,0,cam.position.z)
}
function draw(){aim();renderer.render(scene,cam)}
function solve(keep){
 const o={mass:+$('mass').value*1000,wind:+$('wind').value*KT},L=mode==='launch'
 run=L?launch({...o,deckEnd:TRACK.launch.edge}):landing({...o,aim:+$('aim').value,wires:WIRE,half:HALF,deckEnd:TRACK.landing.edge})
 $('o-mass').textContent=o.mass/1000+' t';$('o-wind').textContent=$('wind').value+' kt';$('o-aim').textContent=(+$('aim').value?(+$('aim').value>0?'+':'\u2212')+Math.abs($('aim').value)+' m':'On target');$('aiml').hidden=L
 const S=run.sum;$('res').textContent=L?`Leaves the catapult at ${Math.round(S.endAir/KT)} kt airspeed, ${Math.round(S.endDeck/KT)} kt over the deck. Peak ${S.peak.toFixed(1)} g. Lowest point after the bow: ${S.minZ<-.3?Math.abs(S.minZ).toFixed(1)+' m below deck level':'above the deck'}.`
  :S.bolter?`Approach at ${Math.round(S.approach/KT)} kt. The hook lands past wire 3, so the aircraft goes around.`:`Approach at ${Math.round(S.approach/KT)} kt, sinking ${S.sink.toFixed(1)} m/s. Catches wire ${S.wire+1}, peak ${S.peak.toFixed(1)} g, stops in ${(S.stop-S.hit).toFixed(1)} s and ${Math.round(S.stopRun)} m.`
 if(!keep)t=0;t=Math.min(t,run.x.length/60)
}
const DEF={launch:26,landing:19.5}
function setMode(m){mode=m;$('mass').min=m==='launch'?20:16;$('mass').max=m==='launch'?30:21;$('mass').value=DEF[m];for(const b of document.querySelectorAll('[data-m]'))b.setAttribute('aria-pressed',b.dataset.m===m);solve();play(true)}
function play(p){playing=p;$('play').textContent=p?'Pause':'Play'}
$('mode').onclick=e=>{const m=e.target.dataset.m;if(m&&ready)setMode(m)}
$('play').onclick=()=>{if(!ready)return;if(t>=run.x.length/60-.02)t=0,play(true);else play(!playing)}
$('rate').onclick=()=>{rate=rate===1?.5:rate===.5?.25:1;$('rate').textContent={1:'1×',.5:'½×',.25:'¼×'}[rate]}
$('seek').oninput=()=>{if(ready){t=+$('seek').value*run.x.length/60;play(false)}}
$('cam').onchange=()=>{view=$('cam').value;if(view==='free'){cam.position.copy(jetAt(t)).add(V(22,9,24));ctl.target.copy(jetAt(t))}ctl.enabled=view==='free'}
$('setb').onclick=()=>{const h=$('set').hidden=!$('set').hidden;$('setb').setAttribute('aria-expanded',!h);$('setb').setAttribute('aria-pressed',!h)}
$('wind').value=25;$('aim').value=0;for(const k of['mass','wind','aim'])$(k).oninput=()=>{if(ready){solve();play(true)}}
ctl.enabled=false
function size(){renderer.setPixelRatio(ratio);renderer.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}
addEventListener('resize',size);size()
// Paths are relative to this page inside the repository. The single-file version carries the same files in self.SIM_FILES as base64.
const FILES=['../../Web/Ford-D18-web.glb','../../Aircraft/F18F/Web/F18F-G05-web.glb','../../Aircraft/F18F/Web/F18F-rig.json','../../Aircraft/F18F/Viewer/sound/idle.mp3','../../Aircraft/F18F/Viewer/sound/turbine.mp3']
let MP3,got=0;async function grab(u){if(self.SIM_FILES)return Uint8Array.from(atob(SIM_FILES[u]),c=>c.charCodeAt(0)).buffer;const r=await fetch(u);if(!r.ok)throw Error(u+' HTTP '+r.status);const q=[],d=r.body.getReader();for(;;){const{done,value}=await d.read();if(done)break;q.push(value);got+=value.length;$('lt').textContent=`Loading ship and aircraft, ${(got/1e6).toFixed(1)} of 11.5 MB`;$('bar').style.width=Math.min(100,got/11.5e4)+'%'}return new Blob(q).arrayBuffer()}
// Decode the packed images straight from the file. The loader's own way goes through blob: links, which some previews block, and the paint is lost.
const inline=parser=>({name:'EXT_texture_webp',async loadTexture(i){
 const j=parser.json,d=j.textures[i],s=j.images[d.extensions?.EXT_texture_webp?.source??d.source],q=j.samplers?.[d.sampler]??{};if(s.bufferView==null)return parser.loadTextureImage(i,d.extensions?.EXT_texture_webp?.source??d.source,parser.textureLoader)
 const blob=new Blob([await parser.getDependency('bufferView',s.bufferView)],{type:s.mimeType}),im=await createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'}).catch(()=>createImageBitmap(blob))
 const t=new THREE.Texture(im);t.flipY=false;t.name=d.name||s.name||'';t.wrapS=t.wrapT=q.wrapS===33071?THREE.ClampToEdgeWrapping:THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.needsUpdate=true;parser.associations.set(t,{textures:i});return t}})
const gl=b=>new GLTFLoader().register(inline).setMeshoptDecoder(MeshoptDecoder).parseAsync(b,'')
try{
 const [a,b,r,...mp3]=await Promise.all(FILES.map(grab));MP3=mp3;$('lt').textContent='Preparing the scene';rig=JSON.parse(new TextDecoder().decode(r))
 ship=(await gl(a)).scene;jet=(await gl(b)).scene
 ship.traverse(o=>{if(o.isMesh){o.castShadow=o.name!=='TieDowns';o.receiveShadow=true;for(const k of['map','normalMap','roughnessMap'])if(o.material[k])o.material[k].anisotropy=8}})
 jet.traverse(o=>{if(rig.nodes[o.name])node[o.name]=o;if(o.isMesh){o.castShadow=o.receiveShadow=true;const m=o.material;if(m.map)m.map.anisotropy=8;if(m.name==='Glass'){glassM=m;m.transparent=true;m.opacity=.32;m.roughness=.04;m.metalness=0;m.color.set('#4a3a26');m.depthWrite=false;o.castShadow=false}if(m.name==='HUD'){hudM=m;m.transparent=true;m.opacity=.35;m.depthWrite=false;o.castShadow=false}}})
 scene.add(ship);jetRoot.add(jet);prepare();flame(NOZ.y,-NOZ.z);flame(NOZ.y,NOZ.z)
 ready=true;$('load').remove();setMode('launch');draw()
}catch(e){$('lt').textContent='The models could not be loaded: '+e.message+'. Reload the page to try again.';throw e}
// ---------------------------------------------------------------- sound: starts after a tap, silent while paused
let ctx,eng,deck,heard=false,prevT=0,prevRun,nextS=0;const camOld=V(),jetOld=V(),nz=V(),off_=V(),rt=V(),fw=V()
const spot=p=>{off_.copy(p).sub(cam.position);const dist=off_.length();return{dist,pan:off_.dot(rt.set(1,0,0).applyQuaternion(cam.quaternion))/Math.max(dist,4)}}
function events(){                                         // [time, sound, place, level, pitch]
 const S=run.sum,g=(a,...b)=>a==null?[]:[[a,...b]];if(mode==='launch')return[[2.78,'clank','jbd',.35,.8],[3.0,'latch','jet',.35,1],[S.t0,'clank','jet',.65,1.1],[S.t0+.01,'thump','cat',.7,1.2],[S.rel,'brake','cat',1.5,1],...g(S.off&&S.off+1.6,'latch','jet',.3,.9),...g(S.off&&S.off+7.1,'thump','jet',.35,1.5),[S.t0+5.7,'clank','jbd',.4,.75]]
 let n=null;for(let i=Math.ceil(S.td*60);i<run.nc.length;i++)if(run.nc[i]>.08){n=i/60;break}
 return[[S.td,'chirp','jet',1.0,1],[S.td+.035,'chirp','jet',.8,1.12],[S.td,'slam','jet',1,1],[S.td+.032,'slam','jet',.55,1.12],...g(n,'slam','jet',.5,1.3),...g(n&&n+.01,'chirp','jet',.4,1.3),...g(S.hit,'wire','wire',1.7,1),...g(S.hit&&S.hit+.02,'clank','jet',.6,.8),...g(S.stop&&S.stop+.25,'clank','wire',.45,.7),...g(S.stop&&S.stop+4.0,'latch','jet',.4,.8),...g(S.stop&&S.stop+11.0,'clank','jet',.3,1.5)]}
function hear(at,playNow=playing){
 const S=run.sum,L=mode==='launch',j=nz.set(-6,2.1,0).applyMatrix4(jetRoot.matrixWorld),e=spot(j);off_.multiplyScalar(-1);const angle=Math.acos(clamp(off_.dot(fw.set(-1,0,0).transformDirection(jetRoot.matrixWorld))/Math.max(e.dist,.01),-1,1))/D
 const gap=t-prevT,jump=prevRun!==run||gap<-.001||gap>.4,cut=jump||cam.position.distanceTo(camOld)-j.distanceTo(jetOld)>5;camOld.copy(cam.position);jetOld.copy(j)
 const inside=view==='pilot',slo=rate<1,dv=(k)=>(val(k,t+.02)-val(k,Math.max(0,t-.02)))/(t<.02?t+.02:.04),x=val('x')
 const E={dry:Math.max(clamp(val('thr'),0,1)**.55,L||t>S.td?0:.64),ab:val('ab')};eng.update({engines:[E,E],dist:e.dist,angle,pan:e.pan,air:false,slow:slo,inside,cut,quiet:jump,front:.42},at)
 const w=S.wire>=0?WIRE[S.wire]:0,on=t>=S.hit&&!(t>=S.stop),deckRoll=L?(S.off&&t>S.off?0:val('vdeck')):t>S.td&&!(S.off&&t>S.off)?val('vdeck'):0
 deck.update({places:{cat:spot(at_('launch',6.62+(L?val('shut'):0))),jbd:spot(V(204,21,-3.3)),jet:spot(jetRoot.position),wire:spot(at_('landing',w))},speeds:{shuttle:L&&t>=S.t0?Math.max(0,dv('shut')):0,jbd:L?dv('jbd'):0,gear:dv('gear'),flaps:dv('flaps'),fold:dv('fold'),hook:L||t<S.stop?0:dv('hook'),pay:!L&&on?val('vdeck'):0},
  roll:deckRoll,scrape:!L&&t>S.td&&val('hook')>.3&&(S.hit==null||t<S.hit+.05)?1:0,wind:+$('wind').value*KT,inside,slow:slo,cut},at)
 if(playNow&&!jump)for(const[a,n,p,g,r]of events())if(a>prevT&&a<=t)n==='slam'?deck.slam(g,at+.004,r,inside):deck.hit(n,p,g*(inside?.6:1),at+.004,r)
 prevT=t;prevRun=run}
const at_=(m,s)=>at(m,s,0,.3)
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
self.sim={get run(){return run},set t(x){t=x},get t(){return t},setMode,draw,set view(v){view=v;$('cam').value=v},scene,cam,renderer,jbd,wires,node,aim,hear,build,events,get MP3(){return MP3},get eng(){return eng},stop:location.hash==='#capture',THREE}
if(!sim.stop)renderer.setAnimationLoop(now=>{const dt=Math.min(.1,(now-(last??now))/1000);last=now;if(document.hidden)return
 if(playing){t+=dt*rate;if(t>=run.x.length/60){t=run.x.length/60;play(false)}}
 draw();if(deck&&heard){eng.setVolume(playing?+$('vol').value:0);hear(ctx.currentTime)}fr++;if(dt>.045)slow++;if(fr===60){if(slow>30&&ratio>.8){ratio=Math.max(.8,ratio*.8);size()}fr=slow=0}})
