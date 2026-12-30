import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import ship from './carrier.glb'
import {contactMaterial,tractorShade} from './deck-shadow.js'
import gear from './equipment.glb'
import {driver,prepareSeats} from './seated.js'
import {DECK} from './layers.js'
import {SEA,cover} from './front.js'
export {DECK}
const deckOnly=/^(FlightDeck|Catapults|ArrestingGear|BlastDeflectors|TieDowns|JBD_|Shuttle_)/
// Decode textures through <img>. The default loader fetches blob addresses,
// which strict page policies block.
const viaImage=parser=>{parser.textureLoader=new T.TextureLoader(parser.options.manager);return {name:'VIA_IMAGE'}}
export const parseModel=async data=>slim((await new GLTFLoader().register(viaImage).setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'')).scene)
// These pictures are almost one color. A picture takes width x height x 5.3 bytes on the graphics
// card however small its file is, so they are used at this part of their size. The error, measured
// on the pictures made large again, is at most 1.1 of 255 (root mean square). See OPTIMIZATION.md.
export const SLIM={Paint_Normal:4,Paint_ORM:4,HullPlate_Normal:2,E2D_Airframe_Normal:2,MH60R_Normal:8,MH60S_Normal:8,MH60R_ORM:2,MH60S_ORM:2,Wear_Island:2,Paint_BaseColor:2,HullPlate_ORM:2,E2D_Dome_Tail_Gear_Normal:2}
function slim(scene){
 const done=new Set()
 scene.traverse(o=>{for(const m of o.isMesh?[o.material].flat():[])for(const t of Object.values(m)){
  const part=t?.isTexture&&SLIM[t.name],image=part&&t.image
  if(!part||done.has(t.source)||!image?.width)continue
  done.add(t.source)
  const c=document.createElement('canvas'),x=c.getContext('2d')
  c.width=image.width/part;c.height=image.height/part
  x.imageSmoothingQuality='high';x.drawImage(image,0,0,c.width,c.height);t.source.data=c;t.needsUpdate=true
 }})
 return scene
}
function finish(o,anisotropy){
 o.receiveShadow=true
 for(const key of ['map','normalMap','roughnessMap'])if(o.material[key])o.material[key].anisotropy=anisotropy
}
export async function carrier(renderer){
 const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 const [root]=await Promise.all([parseModel(ship),prepareSeats(parseModel)])
 for(const name of ['Hull','Underwater','FlightDeck'])if(!root.getObjectByName(name))throw Error('The ship file has no '+name)
 root.traverse(o=>{
  if(!o.isMesh)return
  finish(o,anisotropy)
  // Multi-material parts load as Group > Mesh, so test the parent too.
  const name=[o.name,o.parent.name].find(n=>deckOnly.test(n))
  o.castShadow=!/^TieDowns/.test(name||'')
  if(name)o.layers.set(DECK)
  cover(o,/^(FlightDeck|Hull|Sponsons|DeckEdge)/.test(o.name)?o.name:o.parent.name)
  // The sea hides nearly all of the bottom. Drawn after it, only what a wave trough bares costs anything.
  if(/^Underwater/.test(o.parent.name))o.renderOrder=SEA+1
 })
 root.add(equipment(await parseModel(gear),anisotropy))
 return root
}
// Parked tractors are drawn as instances and merged meshes. One that has to move
// (driven by the user, or standing on a lift) is taken out and drawn on its own.
function equipment(scene,anisotropy){
 const group=new T.Group(),parked=new T.Group(),loose=new Map()
 group.name='Equipment';group.add(parked)
 const all=scene.getObjectByName('CVN78_Equipment').children
 // Board before batching. Released vehicles and hangar copies inherit the same seat.
 for(const t of all)t.add(driver())
 scene.updateMatrixWorld(true)
 const dress=o=>{finish(o,anisotropy);o.castShadow=true;o.layers.set(DECK)}
 // Shared instance geometry stays; merged meshes and shade patches are freed.
 function drop(o){
  if(o.isInstancedMesh)o.dispose()
  if(!o.userData.shared)o.geometry.dispose()
  if(o.isShade){o.material.map.dispose();o.material.dispose()}
 }
 function rebuild(){
  for(const o of parked.children)drop(o)
  parked.clear()
  const list=all.filter(t=>!loose.has(t.name)),shapes=new Map(),single=new Map()
  for(const t of list)t.traverse(o=>{if(o.isMesh)shapes.set(o.geometry,[...shapes.get(o.geometry)||[],o])})
  for(const [geometry,meshes] of shapes){
   // plain() drops the C01 bind coordinates. Keep the last seated driver instanced too.
   if(meshes.length<2&&!geometry.attributes.seatedRest){const m=meshes[0].material;single.set(m,[...single.get(m)||[],meshes[0]]);continue}
   const mesh=new T.InstancedMesh(geometry,meshes[0].material,meshes.length)
   if(meshes[0].name==='TractorDriver')mesh.name='ParkedDrivers'
   meshes.forEach((o,i)=>mesh.setMatrixAt(i,o.matrixWorld))
   mesh.computeBoundingSphere();mesh.userData.shared=true;parked.add(mesh)
  }
  for(const [material,meshes] of single)parked.add(new T.Mesh(mergeGeometries(meshes.map(plain)),material))
  for(const o of parked.children)dress(o)
  if(list.length)parked.add(contact(list))
 }
 rebuild()
 group.tractors={
  // One more set of the same tractor, for places away from the flight deck.
  copies:count=>copies(all[0],count),
  list:all.map(t=>({id:t.name,position:t.position.clone(),quaternion:t.quaternion.clone()})),
  loose,
  release(id){
   if(loose.has(id))return loose.get(id)
   const source=all.find(t=>t.name===id),free=source.clone(),shade=contact([source])
   free.traverse(o=>{if(o.isMesh)dress(o)})
   const local=new T.Matrix4();shade.getMatrixAt(0,local)
   local.premultiply(source.matrixWorld.clone().invert());shade.setMatrixAt(0,local);shade.computeBoundingSphere()
   free.add(shade);loose.set(id,free);group.add(free);rebuild()
   return free
  },
  restore(id){
   const free=loose.get(id)
   if(!free)return
   for(const o of free.children)if(o.isShade)drop(o)
   group.remove(free);loose.delete(id);rebuild()
  }
 }
 return group
}
// Many of one object, in one draw call for each of its meshes. place(i,matrix), then show(n).
export function copies(source,count){
 source.updateMatrixWorld(true)
 const group=new T.Group(),back=source.matrixWorld.clone().invert(),list=[],M=new T.Matrix4()
 source.traverse(o=>{
  if(!o.isMesh||o.isShade||/Chains/.test(o.name))return
  const m=new T.InstancedMesh(o.geometry,o.material,count);m.frustumCulled=false;m.count=0;m.receiveShadow=true;m.layers.set(DECK)
  list.push([m,new T.Matrix4().multiplyMatrices(back,o.matrixWorld)]);group.add(m)
 })
 return {group,
  place(i,matrix){for(const [m,own] of list)m.setMatrixAt(i,M.multiplyMatrices(matrix,own))},
  show(n){for(const [m] of list){m.count=n;m.visible=n>0;m.instanceMatrix.needsUpdate=true}}}
}
// Undo integer quantization before baking a world transform into positions.
function plain(o){
 const g=new T.BufferGeometry(),n=o.geometry.attributes.position.count
 for(const [key,size] of [['position',3],['normal',3],['uv',2]]){
  const a=o.geometry.attributes[key],v=new Float32Array(n*size)
  if(a)for(let i=0;i<n;i++)for(let k=0;k<size;k++)v[i*size+k]=a.getComponent(i,k)
  g.setAttribute(key,new T.BufferAttribute(v,size))
 }
 g.setIndex(new T.BufferAttribute(Uint32Array.from(o.geometry.index.array),1))
 return g.applyMatrix4(o.matrixWorld)
}
// A soft dark patch under each tractor. The ship-wide shadow map is too coarse
// to close the gap between tires and deck.
function contact(list){
 const n=64,data=new Uint8Array(n*n*4),edge=v=>T.MathUtils.smoothstep(1-Math.abs(v*2-1),0,.36)
 // Pack both shadow profiles in one sample. The red channel is unused
 // by a black contact patch. Q01 is 3.53 by 1.86 m before the soft margin.
 for(let i=0;i<n*n;i++){
  const u=(i%n+.5)/n,v=((i/n|0)+.5)/n
  data[i*4+3]=200*edge(u)*edge(v)
  data[i*4]=255*tractorShade((u-.5)*3.53*1.12,(v-.5)*1.86*1.3)
 }
 const map=new T.DataTexture(data,n,n);map.magFilter=T.LinearFilter;map.needsUpdate=true
 const patch=new T.InstancedMesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2}),list.length)
 contactMaterial(patch.material,true)
 const box=new T.Box3(),back=new T.Matrix4(),size=new T.Vector3(),mid=new T.Vector3()
 list.forEach((t,i)=>{
  box.makeEmpty();back.copy(t.matrixWorld).invert()
  t.traverse(o=>{if(o.isMesh&&!/Chains/.test(o.name)){o.geometry.computeBoundingBox();box.union(o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).applyMatrix4(back))}})
  box.getSize(size);box.getCenter(mid).setY(.03).applyMatrix4(t.matrixWorld)
  patch.setMatrixAt(i,new T.Matrix4().compose(mid,t.getWorldQuaternion(new T.Quaternion()),new T.Vector3(size.x*1.12,1,size.z*1.3)))
 })
 patch.computeBoundingSphere();patch.isShade=true;patch.userData.shared=false;patch.layers.set(DECK);patch.renderOrder=1
 return patch
}
// Moving parts. The ship file lists every degree of freedom with its node,
// axis and linked arms. Value 0 is the parked position in the file.
export function mover(root){
 const rest=new Map(),q=new T.Quaternion(),axis=new T.Vector3()
 const rows=root.getObjectByName('CVN78_Ford').userData.motions
 function turn(name,a,degrees){
  const o=root.getObjectByName(name)
  if(!rest.has(o))rest.set(o,o.quaternion.clone())
  o.quaternion.copy(rest.get(o)).multiply(q.setFromAxisAngle(axis.fromArray(a),degrees*Math.PI/180))
 }
 return (id,value)=>{
  const r=rows.find(x=>x.id===id)
  if(!r||r.type!=='turn')throw Error('No hinged part '+id)
  const v=T.MathUtils.clamp(value,r.min,r.max);turn(r.node,r.axis,v)
  for(const l of r.links||[]){
   const u=(v-r.min)/(r.max-r.min)*(l.angles.length-1),i=Math.min(Math.floor(u),l.angles.length-2)
   turn(l.node,l.axis,T.MathUtils.lerp(l.angles[i],l.angles[i+1],u-i))
  }
 }
}
