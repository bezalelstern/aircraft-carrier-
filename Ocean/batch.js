import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
export function batch(root){
 root.updateMatrixWorld(true)
 const parts=[]
 root.traverse(m=>{
  if(!m.isMesh)return
  const g=m.geometry.clone()
  for(const key of ['position','normal','color']){
   const a=g.attributes[key],v=new Float32Array(a.count*3)
   for(let i=0;i<a.count;i++){
    v[3*i]=a.getX(i);v[3*i+1]=a.getY(i);v[3*i+2]=a.getZ(i)
   }
   g.setAttribute(key,new T.BufferAttribute(v,3))
  }
  parts.push(g.applyMatrix4(m.matrixWorld))
 })
 return new T.Mesh(mergeGeometries(parts),new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide}))
}
