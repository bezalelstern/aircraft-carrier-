import {daylight} from './daylight.js'
import {assets,ready} from './assets.js'
import {panel} from "./panel.js"
import {rain,lightning} from "./weather.js"
import {spray} from "./spray.js"
import {sky} from "./sky.js"
import {ocean} from "./sea.js"
import {batch} from "./batch.js"
import {cameras} from "./cameras.js"
import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import data from './carrier.glb'
const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.5,22000)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:location.search.includes("qa")})
document.body.append(renderer.domElement)
const size=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
size()
scene.background=new T.Color(0x9cc9eb)
const sun=new T.DirectionalLight(0xfff4df,2.1)
sun.position.set(195,228,75)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;renderer.shadowMap.needsUpdate=true
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-128,right:128,bottom:-176,top:176,near:10,far:560});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.095;sun.shadow.bias=-.00012
 sun.intensity=2.65
const fill=new T.HemisphereLight(0xe5f3ff,0x728499,1.21)
scene.add(sun,fill)
scene.fog=new T.FogExp2(0x85959f,0)
const ship=new T.Group()
scene.add(ship)
const params=new URLSearchParams(location.search)
const initialDusk=params.get('time')==='sunset'
let storm=params.get("weather")==="calm"?0:1
const clock=daylight(+initialDusk,matchMedia("(prefers-reduced-motion: reduce)").matches)
function lighting(value,snap=false){
 clock.set(value,snap)
 for(const id of ['day','sunset'])document.getElementById(id).setAttribute('aria-pressed',value===Number(id==='sunset'))
}
lighting(+initialDusk,true)
document.getElementById('day').onclick=()=>lighting(0)
document.getElementById('sunset').onclick=()=>lighting(1)

let t=0,last=0,paused=params.has('qa'),speed=22
const {view,c}=cameras(cam,renderer.domElement)
 onresize=()=>{size();view(document.querySelector("select").value||"Hero")}
function frame(ms){
 const dt=Math.max(0,Math.min(.24,(ms-last)*.001));last=ms
 if(!paused)t+=dt
 update(t,dt)
 c.update();cam.position.y=Math.max(cam.position.y,1.3,sea.surface(cam.position.x,cam.position.z)+2.1*storm)
 const near=T.MathUtils.clamp((cam.position.length()-179)*.015,.28,9)
 if(Math.abs(cam.near-near)>.01){cam.near=near;cam.updateProjectionMatrix()}
 renderer.render(scene,cam)
 if(!params.has('qa'))requestAnimationFrame(frame)
}
const drops=rain(scene,cam),sea=ocean(scene,ship,renderer,params),air=sky(scene),spritz=spray(scene,sea.uniforms)
const weather=panel(storm,!matchMedia("(prefers-reduced-motion: reduce)").matches)
function update(t,dt){
 storm=weather.advance(dt)
 assets.dusk.value=clock.advance(dt)
 assets.solar.value.copy(clock.direction)
 const flash=weather.light?lightning(t,storm):0
 drops(t,storm,speed);spritz(t,speed);air(t,storm,flash)
 sea.uniforms.flash.value=flash
 sun.intensity=2.65-1.97*storm+1.15*flash
 sun.color.setHex(0xfff4df).lerp(new T.Color(0xccdcff),storm)
 fill.intensity=1.21+.24*storm+.51*flash
 scene.fog.density=storm*.00090
 sea(t,paused?0:dt,speed,params.has("qa"),storm)}
async function start(){
 const model=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'')).scene
 if(!model.getObjectByName("Hull")||!model.getObjectByName("FlightDeck"))throw Error("Missing D08 hull or deck")
 model.position.x=-168
 const hull=batch(model);hull.castShadow=hull.receiveShadow=true;ship.add(hull)
 view(params.get('view')||'Hero')
 document.querySelector('#load').remove()
 if(params.has('qa'))window.lightQA=(x,dt=0)=>{lighting(x,dt===0);clock.advance(dt);return clock.value}
 if(params.has("qa"))window.shot=(v,time)=>{if(v)view(v);t=time;frame(0);return {storm,dusk:clock.value,solar:clock.direction.toArray(),gpu:sea.gpu,...renderer.info.render,pose:[ship.position.y,ship.rotation.x,ship.rotation.z],heap:performance.memory?.usedJSHeapSize}}
 frame(0)
}
ready.then(start).catch(e=>{document.querySelector('#load').textContent=e.message;console.error(e)})
import {views} from './cameras.js'
const $=s=>document.querySelector(s)
function compare(stage){
 assets.newMaps.value.setScalar(Number(stage!==26))
 sea.uniforms.contactMode.value=Number(stage>31)
 for(const key of ['old','maps','new'])$('#'+key).setAttribute('aria-pressed',key===(stage===26?'old':stage===31?'maps':'new'))
}
$('#old').onclick=()=>compare(26)
$('#maps').onclick=()=>compare(31)
$('#new').onclick=()=>compare(35)
compare(params.get('assets')==='off'?26:params.get('contact')==='off'?31:35)
for(const v of Object.keys(views))$('select').add(new Option(v,v))
$('select').value=params.get('view')||'Hero'
$('select').onchange=e=>view(e.target.value)
$('input').oninput=e=>{speed=+e.target.value;$('output').value=speed+' kn'}
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'Play':'Pause'}
$('#toggle').onclick=()=>{$("#weather").hidden=$("nav").hidden=!$('nav').hidden;$('#toggle').textContent=$('nav').hidden?'Show':'Hide'}
onkeydown=e=>{
 if(e.key==='h')$('#toggle').click()
 if(e.key==='f'){$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=!$('#toggle').hidden;$('#toggle').textContent='Hide'}
}
if(params.has('qa'))$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=true
