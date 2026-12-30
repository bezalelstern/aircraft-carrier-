// Shapes that only cast a shadow. An aircraft that moves has about 120 small meshes, because every
// paint needs its own, and each of them was drawn into the sun's map and both floodlight maps. A
// shadow has no paint: here the meshes that hang on the same part cast together, as one shape.
// The material below is only visible while a shadow map is drawn, so the picture never gets it.
import * as T from 'three'
import {mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
const kinds=new Map()
export function castOnly(side=T.FrontSide){
 if(!kinds.has(side)){const m=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side});m.name='Shadow only';m.visible=false;kinds.set(side,m)}
 return kinds.get(side)
}
export function whileCasting(draw){
 for(const m of kinds.values())m.visible=true
 try{return draw()}finally{for(const m of kinds.values())m.visible=false}
}
export function casting(renderer){
 const map=renderer.shadowMap,render=map.render
 map.render=function(...a){return whileCasting(()=>render.apply(this,a))}
}
// Merges the casting meshes of each part under root. Leaves out what bends or blends.
export function castTogether(root){
 const parts=new Map()
 root.traverse(o=>{
  if(!o.isMesh||!o.castShadow||!o.visible||o.isInstancedMesh||o.isSkinnedMesh||o.children.length||Array.isArray(o.material)||o.morphTargetInfluences||o.customDepthMaterial)return
  const key=o.parent.uuid+o.material.side
  parts.set(key,[...parts.get(key)||[],o])
 })
 const v=new T.Vector3()
 for(const list of parts.values()){
  if(list.length<2)continue
  let n=0,m=0
  for(const o of list){n+=o.geometry.attributes.position.count;m+=o.geometry.index?o.geometry.index.count:o.geometry.attributes.position.count}
  const at=new Float32Array(n*3),index=new Uint32Array(m)
  n=m=0
  for(const o of list){
   const p=o.geometry.attributes.position,i=o.geometry.index
   o.updateMatrix()
   for(let k=0;k<p.count;k++)v.fromBufferAttribute(p,k).applyMatrix4(o.matrix).toArray(at,(n+k)*3)
   for(let k=0,l=i?i.count:p.count;k<l;k++)index[m++]=n+(i?i.getX(k):k)
   n+=p.count;o.castShadow=false;o.userData.proxied=true
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.BufferAttribute(at,3));g.setIndex(new T.BufferAttribute(index,1))
  const one=new T.Mesh(mergeVertices(g,1e-5),castOnly(list[0].material.side))
  one.name='Shadow_'+list[0].parent.name;one.castShadow=one.isShade=true;one.layers.mask=list[0].layers.mask
  list[0].parent.add(one)
 }
 return root
}
