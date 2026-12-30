// The order of the solid parts of a picture. The graphics card skips a pixel that something
// nearer already covers, but only if the nearer thing was drawn first. three.js sorts by
// material, which put the sea first and the hangar before the flight deck: a view across the
// deck then worked on the hidden sea and on two or three hidden layers of the ship.
// So: small things on the deck, then the ship from near to far, then the sea, then the sky.
// The picture is the same. Only pixels that nobody sees are left out.
import * as T from 'three'
export const SEA=50 // renderOrder of the sea. The sky has 100.
const STEP=.25 // metres. Parts at the same distance stay sorted by material.
export function frontFirst(renderer,scene){
 const eye=new T.Vector3(),at=new T.Vector3(),inside=new T.Matrix4(),scale=new T.Vector3(),known=new WeakMap()
 let stamp=0
 // Metres from the eye to the box around a part. Aircraft, people and tractors are drawn as
 // instances all over the deck. They are small, stand on top of it and come first.
 function measure(o){
  const g=o.geometry
  if(!o.isMesh||o.isInstancedMesh||o.isSkinnedMesh||!g?.attributes.position)return -1
  if(!g.boundingBox)g.computeBoundingBox()
  at.copy(eye).applyMatrix4(inside.copy(o.matrixWorld).invert())
  g.boundingBox.clampPoint(at,scale)
  return Math.round(at.copy(scale).applyMatrix4(o.matrixWorld).distanceTo(eye)/STEP)
 }
 const near=o=>{
  let k=known.get(o)
  if(!k)known.set(o,k={stamp:-1,far:0})
  if(k.stamp!==stamp){k.stamp=stamp;k.far=measure(o)}
  return k.far
 }
 const before=scene.onBeforeRender
 scene.onBeforeRender=function(gl,world,camera,...rest){
  before.call(this,gl,world,camera,...rest)
  eye.setFromMatrixPosition(camera.matrixWorld);stamp++
 }
 renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||near(a.object)-near(b.object)||a.material.id-b.material.id||a.z-b.z||a.id-b.id)
}
