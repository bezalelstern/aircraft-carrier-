import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import ship from './carrier.glb'
import gear from './equipment.glb'
// Layer 2 is drawn by the main camera only. The mirrored camera is below the
// waterline and cannot see the deck, so its fittings stay out of that pass.
export const DECK=2
const deckOnly=/^(FlightDeck|Catapults|ArrestingGear|BlastDeflectors|TieDowns)/
const parse=async data=>(await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(data.buffer,'')).scene
function finish(o,anisotropy){
 o.receiveShadow=true
 for(const key of ['map','normalMap','roughnessMap'])if(o.material[key])o.material[key].anisotropy=anisotropy
}
export async function carrier(renderer){
 const anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy())
 const root=await parse(ship)
 for(const name of ['Hull','Underwater','FlightDeck'])if(!root.getObjectByName(name))throw Error('The ship file has no '+name)
 root.traverse(o=>{
  if(!o.isMesh)return
  finish(o,anisotropy)
  // Multi-material parts load as Group > Mesh, so test the parent too.
  const name=[o.name,o.parent.name].find(n=>deckOnly.test(n))
  o.castShadow=!/^TieDowns/.test(name||'')
  if(name)o.layers.set(DECK)
 })
 root.add(equipment(await parse(gear),anisotropy))
 return root
}
// Parked tractors never move here. Draw repeated shapes as instances and
// merge the rest per material.
function equipment(scene,anisotropy){
 scene.updateMatrixWorld(true)
 const group=new T.Group(),shapes=new Map(),single=new Map()
 group.name='Equipment'
 scene.traverse(o=>{if(o.isMesh)shapes.set(o.geometry,[...shapes.get(o.geometry)||[],o])})
 for(const [geometry,list] of shapes){
  if(list.length<2){const m=list[0].material;single.set(m,[...single.get(m)||[],list[0]]);continue}
  const mesh=new T.InstancedMesh(geometry,list[0].material,list.length)
  list.forEach((o,i)=>mesh.setMatrixAt(i,o.matrixWorld))
  mesh.computeBoundingSphere();group.add(mesh)
 }
 for(const [material,list] of single)group.add(new T.Mesh(mergeGeometries(list.map(plain)),material))
 for(const o of group.children){finish(o,anisotropy);o.castShadow=true;o.layers.set(DECK)}
 return group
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
