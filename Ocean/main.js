import {assets,ready} from './assets.js'
import {panel} from "./panel.js"
import {rain,lightning} from "./weather.js"
import {spray} from "./spray.js"
import {sky} from "./sky.js"
import {ocean} from "./sea.js"
import {carrier,mover,DECK} from './carrier.js'
import {jets,layouts} from './jets.js'
import {daylight} from './daylight.js'
import {wetness} from './wet.js'
import {sharpness} from './sharpness.js'
import {cameras} from "./cameras.js"
import * as T from 'three'
const params=new URLSearchParams(location.search)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.5,22000)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:location.search.includes("qa")})
document.body.append(renderer.domElement)
// Only the ship uses tone mapping. Sky, sea and spray write final colors.
renderer.toneMapping=T.ACESFilmicToneMapping
cam.layers.enable(DECK)
const size=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
size()
scene.background=new T.Color(0x9cc9eb)
const sun=new T.DirectionalLight(0xfff4df,2.1)
sun.position.set(195,228,75)
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 sun.castShadow=true;sun.shadow.mapSize.set(2048,2048)
 Object.assign(sun.shadow.camera,{left:-128,right:128,bottom:-176,top:176,near:10,far:560});sun.shadow.camera.updateProjectionMatrix()
 sun.shadow.normalBias=.095;sun.shadow.bias=-.00012
scene.add(sun)
const relight=daylight(scene,renderer)
// The shadow map is drawn once. Its lookup follows the ship, so the shadows
// stay in place on deck while the ship heaves, pitches and rolls.
const cast=new T.Matrix4(),turn=new T.Matrix4()
let drawn=false,soak=()=>{},fleet,deck=layouts[params.get('deck')]?params.get('deck'):'flight'
scene.fog=new T.FogExp2(0x85959f,0)
const ship=new T.Group()
scene.add(ship)
let storm=params.get("weather")==="calm"?0:1
let t=0,last=0,paused=params.has('qa'),speed=22
const {view,ride,c}=cameras(cam,renderer.domElement,ship)
 onresize=()=>{size();view(document.querySelector("select").value||"Hero")}
const sharp=sharpness(params.has('qa')?1:devicePixelRatio,r=>renderer.setPixelRatio(r))
function frame(ms){
 sharp.frame(ms-last)
 const dt=Math.max(0,Math.min(.24,(ms-last)*.001));last=ms
 if(!paused)t+=dt
 update(t,dt)
 ride();c.update();cam.position.y=Math.max(cam.position.y,1.3,sea.surface(cam.position.x,cam.position.z)+2.1*storm)
 const near=T.MathUtils.clamp((cam.position.length()-179)*.015,.28,9)
 if(Math.abs(cam.near-near)>.01){cam.near=near;cam.updateProjectionMatrix()}
 fleet?.update(cam,innerHeight*sharp.ratio)
 if(drawn){
  sun.shadow.matrix.multiplyMatrices(cast,turn.copy(ship.matrixWorld).invert())
  sea.uniforms.castMatrix.value.copy(sun.shadow.matrix)
 }
 renderer.render(scene,cam)
 if(!drawn&&fleet){
  fleet.shadow.visible=false
  cast.multiplyMatrices(sun.shadow.matrix,ship.matrixWorld);drawn=true
  sea.uniforms.castMap.value=sun.shadow.map.texture;sea.uniforms.castOn.value=1
 }
 if(!params.has('qa'))requestAnimationFrame(frame)
}
const drops=rain(scene,cam),sea=ocean(scene,ship,renderer,params),air=sky(scene),spritz=spray(scene,sea.uniforms)
const weather=panel(storm,!matchMedia("(prefers-reduced-motion: reduce)").matches)
function update(t,dt){
 storm=weather.advance(dt)
 const flash=weather.light?lightning(t,storm):0
 drops(t,storm,speed);spritz(t,speed,sharp.ratio);air(t,storm,flash)
 sea.uniforms.flash.value=flash
 relight(storm);soak(storm,paused?0:dt,params.has('qa'))
 sun.intensity=3.3-2.9*storm+1.5*flash
 scene.environmentIntensity=1.5+.15*storm+.35*flash
 sun.color.setHex(0xfff4df).lerp(new T.Color(0xdfe8ee),storm)
 scene.fog.density=storm*.00090
 sea(t,paused?0:dt,speed,params.has("qa"),storm)}
let arrange
async function start(){
 const model=await carrier(renderer)
 fleet=await jets(Math.min(8,renderer.capabilities.getMaxAnisotropy()))
 model.add(fleet.group)
 const move=mover(model)
 arrange=name=>{
  deck=name;fleet.show(name)
  // The aircraft waiting behind catapult 2 needs the raised deflector.
  move('deflector_2',name==='flight'?50:0)
  fleet.shadow.visible=true;renderer.shadowMap.needsUpdate=true;drawn=false
  for(const b of document.querySelectorAll('[data-deck]'))b.setAttribute('aria-pressed',b.dataset.deck===name)
 }
 model.position.x=-168
 ship.add(model)
 arrange(deck)
 soak=wetness(model,sea.uniforms);soak(storm,0,true)
 renderer.shadowMap.needsUpdate=true
 view(params.get('view')||'Hero')
 document.querySelector('#load').remove()
 if(params.has('qa'))window.place=p=>{cam.position.set(p[0],p[1],p[2]);c.target.set(p[3],p[4],p[5]);c.update()}
 if(params.has("qa"))window.shot=(v,time)=>{if(v)view(v);t=time;frame(0);return {storm,gpu:sea.gpu,jets:fleet.state(),...renderer.info.render,pose:[ship.position.y,ship.rotation.x,ship.rotation.z],heap:performance.memory?.usedJSHeapSize}}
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
for(const b of document.querySelectorAll('[data-deck]'))b.onclick=()=>arrange?.(b.dataset.deck)
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'Play':'Pause'}
$('#toggle').onclick=()=>{$("#weather").hidden=$("nav").hidden=!$('nav').hidden;$('#toggle').textContent=$('nav').hidden?'Show':'Hide'}
onkeydown=e=>{
 if(e.key==='h')$('#toggle').click()
 if(e.key==='f'){$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=!$('#toggle').hidden;$('#toggle').textContent='Hide'}
}
if(params.has('qa'))$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=true
