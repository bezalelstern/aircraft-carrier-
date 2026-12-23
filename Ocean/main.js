import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import data from './carrier.glb'
const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.5,22000)
const renderer=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
document.body.append(renderer.domElement)
const size=()=>{cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)}
onresize=size;size()
scene.background=new T.Color(0x9cc9eb)
const sun=new T.DirectionalLight(0xfff4df,2.1)
sun.position.set(140,165,200)
scene.add(sun,new T.HemisphereLight(0xe5f3ff,0x667994,1.6))
const ship=new T.Group()
scene.add(ship)
const params=new URLSearchParams(location.search)
let t=0,last=0,paused=params.has('qa'),speed=22
function view(){cam.position.set(298,100,281);cam.lookAt(14,10,0)}
function frame(ms){
 const dt=Math.min(.1,(ms-last)*.001);last=ms
 if(!paused)t+=dt
 update(t,dt)
 renderer.render(scene,cam)
 if(!params.has('qa'))requestAnimationFrame(frame)
}
function update(t,dt){}
async function start(){
 const model=(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'')).scene
 model.position.x=-168
 ship.add(model)
 view(params.get('view')||'Hero')
 document.querySelector('#load').remove()
 window.shot=(v,time)=>{if(v)view(v);t=time;frame(0);return {...renderer.info.render,heap:performance.memory?.usedJSHeapSize}}
 frame(0)
}
start().catch(e=>{document.querySelector('#load').textContent=e.message;console.error(e)})
