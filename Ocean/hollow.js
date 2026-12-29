import {BufferAttribute,Matrix3,Vector3} from 'three'
// Darkness inside the engine inlets and exhausts of the F/A-18F. The sky lights every surface as if
// nothing stood in front of it, so deep holes came out almost white. Here each corner in them gets a
// share of darkness that grows with the depth. Metres in the aircraft's axes: x ahead, y up, z to
// starboard. Chosen by eye against photos. What glows by itself, such as an afterburner, keeps its light.
const smooth=(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},mix=(a,b,t)=>a+(b-a)*t
// The middle of both holes at x, on the starboard side
const inlet=x=>[mix(1.90,1.67,smooth(.4,1.7,x)),mix(.705,.79,smooth(.4,1.7,x))],exhaust=()=>[2.11,.51]
// deep: more than 1 for models that do not shade their own holes, such as the parked aircraft, where the sun shines in too.
export function hollow(geometry,base,deep=1){
 const at=geometry.attributes.position,normals=geometry.attributes.normal,p=new Vector3(),n=new Vector3(),turn=new Matrix3().getNormalMatrix(base),dark=new Float32Array(at.count)
 let any=false
 for(let i=0;i<at.count;i++){
  p.fromBufferAttribute(at,i).applyMatrix4(base)
  const front=p.x>.2&&p.x<3.3,back=p.x<-3.8&&p.x>-6.4
  if(!front&&!back)continue
  n.fromBufferAttribute(normals,i).applyMatrix3(turn).normalize()
  const side=p.z<0?-1:1,[y,z]=front?inlet(p.x):exhaust(),dy=p.y-y,dz=p.z*side-z,r=Math.hypot(dy,dz),inward=-(n.y*dy+n.z*side*dz)/Math.max(r,1e-3)
  let d=0
  // Inlet: the walls look inwards, the fan looks ahead
  if(front&&(p.x<1.2&&r<.34?true:p.x<1.75?r<.54&&(inward>-.1||n.x>.6):Math.abs(dy)<.62&&dz>-.36&&dz<.46&&inward>.35))d=mix(.89,.28,smooth(.8,3.0,p.x))
  // Exhaust: everything ahead of the flaps is inside, also the pipe, whose faces look outwards in the model. Of the flaps, what looks inwards
  if(back&&r<.40&&(p.x>-5.35?r<.385:inward>.1))d=mix(.55,.86,smooth(-6.1,-4.6,p.x))
  if(d>0){dark[i]=1-(1-d)**deep;any=true}
 }
 if(any)geometry.setAttribute('hollow',new BufferAttribute(dark,1))
 return any
}
// Lets a material use it. Call after other edits of the material.
export function dim(m){
 if(m.userData.dims)return
 m.userData.dims=true
 const own=Object.hasOwn(m,'onBeforeCompile')?m.onBeforeCompile:null
 m.onBeforeCompile=shader=>{
  own?.(shader)
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nattribute float hollow;varying float vHollow;').replace('#include <begin_vertex>','#include <begin_vertex>\nvHollow=hollow;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying float vHollow;')
   .replace('#include <aomap_fragment>',`#include <aomap_fragment>
   float open=1.-vHollow;reflectedLight.directDiffuse*=open;reflectedLight.indirectDiffuse*=open;reflectedLight.directSpecular*=open;reflectedLight.indirectSpecular*=open;`)
 }
 m.userData.variant=(m.userData.variant||m.name)+' hollow'
 m.customProgramCacheKey=()=>m.userData.variant
}
