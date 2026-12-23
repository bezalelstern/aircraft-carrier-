import {shipLighting} from './rig.js'
import {daylight} from './daylight.js'
import {assets,ready} from './assets.js'
import {panel,breeze} from "./panel.js"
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
const size=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight,false)}
size()
scene.background=new T.Color(0x9cc9eb)
const sun=new T.DirectionalLight(0xfff4df,2.65)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
sun.castShadow=true
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.095
sun.shadow.bias=-.00012
const fill=new T.HemisphereLight(0xe5f3ff,0x728499,1.21)
scene.add(sun,fill)
scene.fog=new T.FogExp2(0x85959f,0)
const ship=new T.Group()
scene.add(ship)
const params=new URLSearchParams(location.search)
const initialDusk=params.get('time')!=='day'
let storm=params.get("weather")==="storm"?1:params.get("weather")==="calm"?0:breeze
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
 onresize=()=>{size();view(document.querySelector("select").value||"Golden")}
function frame(ms){
 const elapsed=Math.max(0,(ms-last)*.001),dt=Math.min(.24,elapsed);last=ms
 if(!paused)t+=dt
 update(t,dt,elapsed)
 c.update();cam.position.y=Math.max(cam.position.y,1.3,sea.surface(cam.position.x,cam.position.z)+2.1*storm)
 const near=T.MathUtils.clamp((cam.position.length()-179)*.015,.28,9)
 if(Math.abs(cam.near-near)>.01){cam.near=near;cam.updateProjectionMatrix()}
 renderer.render(scene,cam)
 if(!params.has('qa'))requestAnimationFrame(frame)
}
const drops=rain(scene,cam),sea=ocean(scene,ship,renderer,params),air=sky(scene),spritz=spray(scene,sea.uniforms)
const weather=panel(storm,!matchMedia("(prefers-reduced-motion: reduce)").matches)
let illuminate
function update(t,dt,elapsed){
 storm=weather.advance(dt)
 assets.dusk.value=clock.advance(elapsed)
 assets.solar.value.copy(clock.direction)
 const flash=weather.light?lightning(t,storm):0
 drops(t,storm,speed);spritz(t,speed);air(t,storm,flash)
 sea.uniforms.flash.value=flash
 sea(t,paused?0:dt,speed,params.has("qa"),storm)
 illuminate(storm,flash)
}
async function start(){
 const model=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'')).scene
 if(!model.getObjectByName("Hull")||!model.getObjectByName("FlightDeck"))throw Error("Missing D08 hull or deck")
 model.position.x=-168
 const hull=batch(model);hull.castShadow=hull.receiveShadow=true;ship.add(hull)
 illuminate=shipLighting(renderer,scene,ship,sun,fill)
 view(params.get('view')||'Golden')
 document.querySelector('#load').remove()
 if(params.has('qa'))installQA()
 frame(0)
}
function installQA(){
 window.lightQA=(x,dt=0)=>{lighting(x,dt===0);clock.advance(dt);return clock.value}
 window.orbitQA=angle=>{
  c.target.set(0,13,0)
  cam.position.set(415*Math.cos(angle),41,415*Math.sin(angle))
  c.update()
 }
 window.shot=(v,time)=>{
  if(v)view(v)
  t=time
  frame(0)
  const l=sun.shadow.camera
  const box=ship.children[0].geometry.boundingBox.clone().applyMatrix4(new T.Matrix4().multiplyMatrices(l.projectionMatrix,l.matrixWorldInverse).multiply(ship.matrixWorld))
  const screen=clock.direction.clone().multiplyScalar(14500).add(cam.position).project(cam)
  return {sunNDC:screen.toArray(),fit:[...box.min.toArray(),...box.max.toArray()],storm,dusk:clock.value,solar:clock.direction.toArray(),gpu:sea.gpu,...renderer.info.render,pose:[ship.position.y,ship.rotation.x,ship.rotation.z],heap:performance.memory?.usedJSHeapSize}
 }
}
ready.then(start).catch(e=>{document.querySelector('#load').textContent=e.message;console.error(e)})
import {views} from './cameras.js'
const $=s=>document.querySelector(s)
function compare(stage){
 assets.newMaps.value.setScalar(Number(stage!==26))
 sea.uniforms.contactMode.value=Number(stage>31)
 for(const key of ['old','maps','new'])$('#'+key).setAttribute('aria-pressed',key===(stage===26?'old':stage===31?'maps':'new'))
}
$('#home').onclick=()=>{
 lighting(1)
 $('#swell').click()
 $('select').value='Golden'
 view('Golden')
}
$('#more').onclick=()=>{
 const expanded=$('#extras').hidden
 $('#extras').hidden=!expanded
 $('#more').setAttribute('aria-expanded',expanded)
 $('#more').textContent=expanded?'Less −':'More +'
}
$('#old').onclick=()=>compare(26)
$('#maps').onclick=()=>compare(31)
$('#new').onclick=()=>compare(35)
compare(params.get('assets')==='off'?26:params.get('contact')==='off'?31:35)
for(const v of Object.keys(views))$('select').add(new Option(v,v))
$('select').value=params.get('view')||'Golden'
$('select').onchange=e=>view(e.target.value)
$('input').oninput=e=>{speed=+e.target.value;$('output').value=speed+' kn'}
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'Play':'Pause'}
$('#toggle').onclick=()=>{$("#weather").hidden=$("nav").hidden=!$('nav').hidden;$('#toggle').textContent=$('nav').hidden?'Show':'Hide'}
onkeydown=e=>{
 if(e.key==='h')$('#toggle').click()
 if(e.key==='f'){$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=!$('#toggle').hidden;$('#toggle').textContent='Hide'}
}
if(params.has('qa'))$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=true
