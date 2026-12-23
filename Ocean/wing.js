import * as T from 'three'
import {parseModel,DECK} from './carrier.js'
import file from './airwing.glb'
import placement from './placement.json' with {type:'json'}
// Parked E-2D, MH-60R and MH-60S. Every type has a detailed and a light mesh
// with one origin. The choice follows pixels per metre, like the F/A-18F.
const NEAR=32,FAR=27,D=Math.PI/180,sets={none:{},parked:placement.air_wing.A,flight:placement.air_wing.B}
export async function wing(anisotropy){
 const scene=await parseModel(file);scene.updateMatrixWorld(true)
 const group=new T.Group(),kinds={},numbers={};group.name='AirWing'
 const shade=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),done=new Set()
 scene.traverse(o=>{
  if(!o.isMesh)return
  // Multi-material parts load as Group > Mesh, so test the parent too.
  const name=[o.name,o.parent.name].find(n=>/_(near|light)$|_number_/.test(n)),m=o.material
  if(!done.has(m)){done.add(m);if(m.transparent){m.depthWrite=false;m.userData.dry=true};for(const k of ['map','normalMap','roughnessMap'])if(m[k])m[k].anisotropy=anisotropy}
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
 const shadow={get visible(){return shades()[0].visible},set visible(on){for(const s of shades())s.visible=on}},shades=()=>Object.values(kinds).flatMap(k=>k.shadow)
 let list=[],stale=false
 const eye=new T.Vector3(),M=new T.Matrix4()
 function fill(meshes,rows){for(const mesh of meshes){rows.forEach((r,i)=>mesh.setMatrixAt(i,M.multiplyMatrices(r.matrix,mesh.userData.base)));mesh.count=rows.length;mesh.instanceMatrix.needsUpdate=true}}
 function show(name){
  for(const n of Object.values(numbers))n.visible=false
  list=Object.entries(sets[name]).map(([spot,p])=>{
   const kind=p.type+'_'+p.pose,at=new T.Vector3(p.x,20,-p.y),matrix=new T.Matrix4().makeRotationY(p.heading*D).setPosition(at),n=numbers[p.type+'_'+p.number]
   if(!kinds[kind]||!n)throw Error('No model for '+spot)
   n.matrix.multiplyMatrices(matrix,n.userData.base);n.visible=true
   return {spot,kind,at,matrix,near:false}
  })
  for(const kind in kinds)fill(kinds[kind].shadow,list.filter(r=>r.kind===kind))
  stale=true
 }
 // Called once per frame, before rendering. pixels is the drawn height.
 function update(cam,pixels){
  if(!list.length&&!stale)return
  group.worldToLocal(eye.setFromMatrixPosition(cam.matrixWorld))
  const k=pixels/(2*Math.tan(cam.fov*D/2))
  for(const r of list){const s=k/Math.max(1,r.at.distanceTo(eye)-8),near=s>(r.near?FAR:NEAR);if(near!==r.near){r.near=near;stale=true}}
  if(!stale)return
  stale=false
  for(const kind in kinds){const all=list.filter(r=>r.kind===kind);fill(kinds[kind].near,all.filter(r=>r.near));fill(kinds[kind].light,all.filter(r=>!r.near))}
 }
 return {group,show,update,shadow,state:()=>({aircraft:list.length,near:list.filter(r=>r.near).length})}
}
