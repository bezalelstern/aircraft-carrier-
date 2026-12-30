import {glazing,hardware} from './aircraft-finish.js'
import * as T from 'three'
import {parseModel,DECK} from './carrier.js'
import file from './airwing.glb'
import {lamps} from './lamps.js'
import {tire,turning,shades as footShades,follow,SINK} from './tires.js'
import patches from '../Aircraft/AirWing/Web/AirWing-Lamps.json' with {type:'json'}
import placement from './placement.json' with {type:'json'}
// Parked E-2D, MH-60R and MH-60S. Every type has a detailed and a light mesh
// with one origin. The choice follows pixels per metre, like the F/A-18F.
const GAP=27/32,D=Math.PI/180,sets={none:{},parked:placement.air_wing.A,flight:placement.air_wing.B}
export async function wing(anisotropy){
 const scene=await parseModel(file);scene.updateMatrixWorld(true)
 const group=new T.Group(),kinds={},numbers={};group.name='AirWing'
 // One set of lamps for each type, so that each can be switched by itself.
 const lights=Object.fromEntries(['E2D','MH60R','MH60S'].map(k=>[k,lamps()]))
 for(const l of Object.values(lights)){l.group.traverse(o=>o.layers.set(DECK));group.add(l.group)}
 const shade=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),done=new Set()
 scene.traverse(o=>{
  if(!o.isMesh)return
  // Multi-material parts load as Group > Mesh, so test the parent too.
  const name=[o.name,o.parent.name].find(n=>/_(near|light)$|_number_/.test(n)),m=o.material.name==='Tire'?tire(anisotropy):o.material
  if(!done.has(m)){
   done.add(m)
   if(m.transparent){m.depthWrite=false;m.userData.dry=true;glazing(m)}
   else if(/^(E2D_Airframe|E2D_Dome_Tail_Gear|MH60[RS])$/.test(m.name))hardware(m,false)
   for(const k of ['map','normalMap','roughnessMap'])if(m[k])m[k].anisotropy=anisotropy
  }
  if(name.includes('_number_')){
   const mesh=new T.Mesh(o.geometry,m);mesh.visible=false;mesh.matrixAutoUpdate=false;mesh.receiveShadow=true;mesh.layers.set(DECK);mesh.userData.base=o.matrixWorld.clone()
   numbers[name.replace('_number','')]=mesh;group.add(mesh);return
  }
  const [,kind,version]=/(.*)_(near|light)$/.exec(name),k=kinds[kind]??={near:[],light:[],shadow:[]}
  const make=(material,list)=>{const mesh=new T.InstancedMesh(o.geometry,material,8);mesh.count=0;mesh.frustumCulled=false;mesh.layers.set(DECK);mesh.userData.base=o.matrixWorld.clone();list.push(mesh);group.add(mesh);if(material.transparent)mesh.renderOrder=2;return mesh}
  make(m,k[version]).receiveShadow=true
  // Light meshes cast for every aircraft, whichever version is on screen.
  if(version==='light'){const s=make(shade,k.shadow);s.castShadow=s.isShade=true;s.visible=false}
 })
 const feet=footShades(32);group.add(feet)
 // Not drawn: the material that rigged aircraft copy for their turning wheels.
 const seat=new T.Mesh(new T.BufferGeometry(),turning(anisotropy));seat.visible=false;group.add(seat)
 const shadow={get visible(){return shades()[0].visible},set visible(on){for(const s of shades())s.visible=on}},shades=()=>Object.values(kinds).flatMap(k=>k.shadow)
 let sharpest=32 // pixels per metre
 let list=[],all=[],over=new Map(),stale=false
 const eye=new T.Vector3(),M=new T.Matrix4()
 function fill(meshes,rows){for(const mesh of meshes){rows.forEach((r,i)=>mesh.setMatrixAt(i,M.multiplyMatrices(r.matrix,mesh.userData.base)));mesh.count=rows.length;mesh.instanceMatrix.needsUpdate=true}}
 function show(name){
  all=Object.entries(sets[name]).map(([spot,p])=>{
   const kind=p.type+'_'+p.pose,at=new T.Vector3(p.x,20,-p.y),matrix=new T.Matrix4().makeRotationY(p.heading*D).setPosition(at),n=numbers[p.type+'_'+p.number]
   if(!kinds[kind]||!n)throw Error('No model for '+spot)
   return {spot,kind,at,matrix,plate:n,type:p.type,number:p.number,heading:p.heading,near:false}
  })
  build()
 }
 // Same contract as jets.override: spot -> {hidden,dy}.
 function build(){
  for(const n of Object.values(numbers))n.visible=false
  list=all.filter(r=>!over.get(r.spot)?.hidden)
  for(const r of list){
   r.at.y=20+(over.get(r.spot)?.dy||0);r.matrix.elements[13]=r.at.y-SINK[r.type]
   r.plate.matrix.multiplyMatrices(r.matrix,r.plate.userData.base);r.plate.visible=true
  }
  for(const kind in kinds)fill(kinds[kind].shadow,list.filter(r=>r.kind===kind))
  // Position and formation lights. The beacons only flash on running aircraft.
  for(const type in lights)lights[type].show(list.filter(r=>r.type===type).map(r=>({matrix:r.matrix,patches:patches[r.kind],active:false})))
  feet.userData.show(list.map(r=>({matrix:M.clone().copy(r.matrix).setPosition(r.at),type:r.type})))
  stale=true
 }
 // Called once per frame, before rendering. pixels is the drawn height.
 function update(cam,pixels,coverage){
  follow(group)
  if(!list.length&&!stale)return
  group.worldToLocal(eye.setFromMatrixPosition(cam.matrixWorld))
  const k=pixels/(2*Math.tan(cam.fov*D/2))
  for(const r of list){
   // A temporary promotion must not feed back into normal LOD hysteresis.
   const s=k/Math.max(1,r.at.distanceTo(eye)-8)
   r.autoNear=s>(r.autoNear?sharpest*GAP:sharpest)
   const near=r.autoNear||!!coverage?.aircraft(group,r.matrix,kinds[r.kind].near,kinds[r.kind].light)
   if(near!==r.near){r.near=near;stale=true}
  }
  if(!stale)return
  stale=false
  for(const kind in kinds){const all=list.filter(r=>r.kind===kind);fill(kinds[kind].near,all.filter(r=>r.near));fill(kinds[kind].light,all.filter(r=>!r.near))}
 }
 return {group,show,update,detail(n){sharpest=n},shadow,lights,rows:()=>all,override(map){over=map;build()},state:()=>({aircraft:list.length,near:list.filter(r=>r.near).length})}
}
