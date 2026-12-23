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
