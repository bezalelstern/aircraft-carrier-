import * as THREE from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {MeshoptDecoder} from 'meshoptimizer/decoder'
import fs from 'node:fs'
const bytes=fs.readFileSync('carrier.glb')
const {scene}=await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength),'')
scene.position.x=-168
scene.updateMatrixWorld(true)
scene.traverse(o=>{if(o.isMesh){const box=new THREE.Box3().setFromObject(o,true);console.log(o.name,o.geometry.index.count/3,[...box.min,...box.max].map(x=>x.toFixed(2)).join(' '),Object.keys(o.geometry.attributes).join(','))}})
const o=scene.getObjectByName('Hull')
const hull=o.geometry.attributes.position,p=new THREE.Vector3(),stations=new Map()
for(let i=0;i<hull.count;i++){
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
for(const name of ['Hull','Underwater']){
 const mesh=scene.getObjectByName(name),g=mesh.geometry
 const points=Array.from({length:g.attributes.position.count},(_,i)=>new THREE.Vector3().fromBufferAttribute(g.attributes.position,i).applyMatrix4(mesh.matrixWorld))
 for(let h=name==='Hull'?1:-20;h<=(name==='Hull'?24:0);h++){
  const level=h===0?-.01:h*.5
  const row=new Uint8Array(677)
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
