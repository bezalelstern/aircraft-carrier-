import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import fs from 'node:fs'
const bytes=fs.readFileSync('carrier.glb')
// Node has no image decoder. Drop materials and keep geometry only.
function shapes(raw){
 const n=raw.readUInt32LE(12),j=JSON.parse(raw.subarray(20,20+n))
 for(const k of ['materials','textures','images','samplers'])delete j[k]
 for(const k of ['extensionsUsed','extensionsRequired'])j[k]=j[k]?.filter(x=>x!=='EXT_texture_webp')
 for(const m of j.meshes)for(const p of m.primitives)delete p.material
 let head=Buffer.from(JSON.stringify(j));head=Buffer.concat([head,Buffer.alloc(-head.length&3,32)])
 const out=Buffer.concat([raw.subarray(0,20),head,raw.subarray(20+n)])
 out.writeUInt32LE(out.length,8);out.writeUInt32LE(head.length,12)
 return out.buffer.slice(out.byteOffset,out.byteOffset+out.length)
}
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(shapes(bytes),'')
// A node with several materials loads as a group of meshes.
const pieces=name=>{const all=[];scene.getObjectByName(name).traverse(o=>{if(o.isMesh)all.push(o)});return all}
scene.position.x=-168
scene.updateMatrixWorld(true)
const p=new THREE.Vector3(),stations=new Map()
for(const o of pieces('Hull'))for(let i=0,hull=o.geometry.attributes.position;i<hull.count;i++){
 p.fromBufferAttribute(hull,i).applyMatrix4(o.matrixWorld)
 if(Math.abs(p.y)>.015)continue
 const x=+p.x.toFixed(3)
 stations.set(x,Math.max(stations.get(x)||0,+Math.abs(p.z).toFixed(3)))
}
const profile=Array.from(stations).sort(([x],[y])=>x-y)
console.log(profile.length,profile.slice(0,3),profile.slice(-5))
fs.writeFileSync('profile.json',JSON.stringify(profile)+'\n')

// S32. Slice actual wetted meshes every half metre. Sample both sides of
// each horizontal contour, retaining the widest absolute transverse extent.
const sections=[]
for(const name of ['Hull','Underwater'])for(const mesh of pieces(name)){
 const g=mesh.geometry
 const points=Array.from({length:g.attributes.position.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(mesh.matrixWorld))
 for(let h=name==='Hull'?1:-20;h<=(name==='Hull'?24:0);h++){
  const level=h===0?-.01:h*.5
  const row=sections[h+20]||new Uint8Array(677)
  for(let i=0;i<g.index.count;i+=3){
   let ends=[]
   for(let k=0;k<3;k++){
    const a=points[g.index.getX(i+k)],b=points[g.index.getX(i+(k+1)%3)]
    if((a.y<level)===(b.y<level))continue
    ends.push(a.clone().lerp(b,(level-a.y)/(b.y-a.y)))
   }
   if(ends.length!==2)continue
   let [a,b]=ends
   if(a.x>b.x)[a,b]=[b,a]
   for(let j=Math.ceil(a.x*2+336);j<=Math.floor(b.x*2+336);j++){
    const u=(j*.5-168-a.x)/(b.x-a.x||1)
    row[j]=Math.max(row[j],Math.round(10*Math.abs(a.z+u*(b.z-a.z))))
   }
  }
  sections[h+20]=row
 }
}
fs.writeFileSync('sections.bin',Buffer.concat(sections))
