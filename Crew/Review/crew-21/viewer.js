import {planWalk} from '../../Web/gait.js'
import {exchange,wheelContact} from '../../Web/team.js'
import {react} from '../../Web/reaction.js'
import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js'
import {createCrew} from '../../Web/crew.js'
import body from '../../Web/Crew-C01-web.glb'
import motion from '../../Web/Crew-Motion.bin'
import info from '../../Web/Crew-Motion.json'
import col from '../../Web/Crew-C01-Color.webp'
import norm from '../../Web/Crew-C01-Normal.webp'
import surf from '../../Web/Crew-C01-Surface.webp'
import tint from '../../Web/Crew-C01-Tint.webp'
async function main(){
const model=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(body.buffer,'')).scene
const [color,normal,surface,t]=await Promise.all([col,norm,surf,tint].map(async url=>{let x=new Image;x.src=url;await x.decode();return x}))
const c=createCrew({model,motion:motion.buffer,info,color,normal,surface,tint:t},2)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),scene=new T.Scene(),camera=new T.PerspectiveCamera(31,1,.025,120)
document.body.append(renderer.domElement)
renderer.toneMapping=T.ACESFilmicToneMapping
renderer.toneMappingExposure=1.1
const controls=new OrbitControls(camera,renderer.domElement);controls.maxPolarAngle=Math.PI*.538;controls.minDistance=.25;controls.maxDistance=9;controls.enableDamping=false
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
let sun=new T.DirectionalLight(0xffebce,3.2),sky=new T.HemisphereLight(0xb9dfff,0xd2b2a5,1.6),rim=new T.DirectionalLight(0xffda9f,3.2)
sun.position.set(-3,4,4);rim.position.set(2,1,-3)
scene.add(c.group,sun,sky,rim)
scene.background=new T.Color(0x91acbc);scene.fog=new T.FogExp2(0x91acbc,.073)
function box(x,y,z,w,h,d,col){let o=new T.Mesh(new T.BoxGeometry(w,h,d),new T.MeshStandardMaterial({color:col}));o.position.set(x,y,z);scene.add(o)}
box(0,-.04,0,70,.08,35,0x303944)
for(let i of [-1,1])box(0,.001,i*2,70,.001,.14,0xb7af92)
for(let i=-12;i<=12;i++)box(i*2,.001,-4,1.3,.001,.12,0xefad28)
// A dimensioned wheel stand for checking the same contact solver offline.
const stand=new T.Group()
scene.add(stand)
function part(g,c,y,z){
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial({color:c,roughness:.64}))
  mesh.position.set(0,y,z); stand.add(mesh)
}
const ax={x:.283,y:.262,z:.91}
stand.position.set(ax.x,0,ax.z)
for(const sign of [-1,1]){
  const d=sign*.21
  part(new T.TorusGeometry(.18,.082,24,56),0x15161a,.262,d)
  part(new T.CylinderGeometry(.146,.146,.132,48).rotateX(Math.PI/2),0xa2acb1,.262,d)
  part(new T.CylinderGeometry(.055,.055,.214,32).rotateX(Math.PI/2),0x434c56,.262,d)
  for(let i=0;i<10;i++){
    const a=i*Math.PI/5
    part(new T.CylinderGeometry(.011,.011,.018,6).rotateX(Math.PI/2),0x303641,.262+.106*Math.sin(a),d+.072*sign)
    stand.children.at(-1).position.x=.106*Math.cos(a)
  }
}
part(new T.CylinderGeometry(.041,.041,.55,24).rotateX(Math.PI/2),0x8d929a,.262,0)
part(new T.CylinderGeometry(.074,.051,1.55,24),0xb8c3ca,1.037,0)
// Fixed markings show progress at deck level.
for(let j=-2;j<=10;j++)for (const k of [-1,1]) box(k*.61,.0005,j,.23,.001,.041,0xd6b274)
let partner,mode,route
let b,clip,time=0,play=!location.search
function pick(v){
 mode=v;partner=null;route=null;
 const gait=v==='walk'||v==='jog'
 if(gait)v='wait'
 stand.visible=v==='kneel'
 if(v==='pair'||v==='portrait')v='wait'
 clip=v;c.clear()
 const jersey=v==='kneel'||v==='brace'?'green':v==='thumb'?'white':'yellow'
 b=c.add({seed:seed(v),jersey,label:v.startsWith('launch')?'CATAPULT':jersey==='green'?'GEAR':'1'})
 b.clip=v;window.b=b;seek.max=(info.clips[v].frames-1)/info.fps;time=0
 b.wands=v==='comeW';c.glow.value=b.wands?1:0
 if(gait){
   route=planWalk(c.rig,{from:{x:0,z:0,heading:0},to:{x:0,z:8,heading:0},gait:mode,size:b,before:{clip:'wait',time:0},after:{clip:'wait',time:0}})
   seek.max=route.T
 }
 if(mode==='portrait'){b.clip='idle';b.gear=6;b.kind[3]=12.1;b.tall=1;seek.max=7}
 if(mode==='pair'){
   b.at.x=-.67;b.heading=.58;b.clip='talk';b.kind[3]=12.12
   partner=c.add({x:.67,heading:-.59,jersey:'white',label:'SAFETY',seed:102})
   partner.clip='idle';partner.kind[3]=9.17;seek.max=5.5
 }
 if(mode==='kneel')seek.max=4.7
}
function seed(v){let h=2166136261;for(let ch of 'launch '+({kneel:'holdback',brace:'catapult 1',thumb:'checker port',come:'director'}[v]||'officer'))h=Math.imul(h^ch.charCodeAt(0),16777619);return Math.floor((h>>>0)/4294967296*997)}
function view(x,y,z,a,h,f){camera.position.set(x,y,z);controls.target.set(a,h,f);controls.update()}
function draw(s){b.time=s;b.yaw=b.pitch=0;react(b,s,clip==='brace'?s-1.3:null,clip==='wait'?1:0,clip==='brace'?1:0,0);if(partner){
    partner.yaw=partner.pitch=partner.lean=0
    partner.time=s+.35
    b.yaw=b.pitch=b.lean=0
    exchange(b,partner,s)
  }
  if(mode==='kneel') b.touch=wheelContact(b,ax,0,1)
  if(mode==='portrait'){b.yaw=.13*Math.sin(.85*s);b.pitch=.04*Math.sin(s*1.3)}
  if(route)route.pose(b,s,0,0)
  const travel=route?b.at.z:0
  camera.position.z+=travel
  camera.updateMatrixWorld();c.update(s,camera,innerHeight,0);c.cast(renderer,camera,sun.position.clone().normalize(),.42);renderer.render(scene,camera);camera.position.z-=travel;return c.rig.joint(c.rig.id.head)}
function reset(){
  const a=camera.aspect
  if(route)return view(Math.max(4.13,3.4/a),.78,.62,0,.92,0)
  if(mode==='wait')return view(Math.max(3.95,2.3/a),.63,1.5,0,.93,0)
  if(mode==='portrait')return view(.07,1.60,Math.max(.86,.53/a),0,1.57,.02)
  if(mode==='pair')return view(.03,1.41,Math.max(2.87,4.13/a),0,1.30,0)
  if(mode==='kneel')return view(2.44,.59,-Math.max(.36,1.48/a-.83),.1,.78,.42)
  if(mode==='comeW')return view(.04,1.48,Math.max(3.45,2.15/a),0,1.43,0)
  view(.84,1.08,Math.max(4.65,2.62/camera.aspect),.11,.98,0)}
pick('walk');reset()
boots.onclick=()=>{if(boots.textContent==='Full'){reset();boots.textContent='Boots';return}
  const a=camera.aspect
  view(Math.max(1.77,2.76/a),.155,.33,0,.34,mode==='kneel'?.27:0)
  boots.textContent='Full'
}
focusShot.onclick=()=>{boots.textContent='Boots';
  if(focusShot.textContent==='Reset'){reset();focusShot.textContent='Kneel';return}
  action.value='launch';pick('launch');seek.value=4.23;seek.oninput()
  view(.67,.64,Math.max(2.74,2.17/camera.aspect),.25,.59,.04)
  focusShot.textContent='Reset'
}
action.onchange=()=>{boots.textContent='Boots';pick(action.value);seek.value=0;reset();focusShot.textContent='Kneel'}
pause.onclick=()=>{play=!play;pause.textContent=play?'Pause':'Play'}
seek.oninput=()=>{time=+seek.value;play=false;pause.textContent='Play';draw(time)}
light.onclick=()=>{let d=light.textContent==='Sunset';light.textContent=d?'Daylight':'Sunset';scene.background.set(d?0xf2ac69:0x91acbc);scene.fog.color.copy(scene.background);sun.position.set(-3,d?.7:4,d?-2:4);sun.color.set(d?0xffad4f:0xffebce);sky.intensity=d?.99:1.6}
Object.assign(window,{c,draw,view,pick,renderer,camera})
let prev=performance.now();function go(now){if(play){time=(time+(now-prev)*.001)%Number(seek.max);seek.value=time}prev=now;draw(time);requestAnimationFrame(go)}
if(play)go(prev);else draw(0)
}
main().catch(e=>console.error(e.stack))
