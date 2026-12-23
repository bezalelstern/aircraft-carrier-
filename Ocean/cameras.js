import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
export const views={
 Golden:[208,47,296,13,14,0],
 Low:[226,29,337,0,13,0],
 Hero:[251,72,229,31,9,0],Stern:[-308,78,151,-58,9,0],Broadside:[0,31,335,0,13,0],
 Aerial:[-172,409,185,-21,0,0],Waterline:[243,3,92,104,10,0],
 Trail:[-116,65,13,-281,0,0],Wake:[-378,124,70,-167,0,0],Impact:[173,6,31,136,2,0],Bow:[201,9,48,142,5,0],Deck:[97,23,-5,-67,29,23],Bridge:[-78,42,35,51,15,1]}
export function cameras(cam,canvas){
 const c=new OrbitControls(cam,canvas)
 c.enableDamping=true;c.maxDistance=1900;c.minDistance=3;c.maxPolarAngle=Math.PI/2
 function view(key){
  // Drain any pending drag before moving to an exact preset.
  c.enableDamping=false
  c.update()
  c.enableDamping=true
  const [x,y,z,a,b,d]=views[key]||views.Hero
  c.target.set(a,b,d);cam.position.set(x,y,z)
  if(key!=='Golden' && cam.aspect<1.45)cam.position.sub(c.target).multiplyScalar(1.61/cam.aspect).add(c.target)
  if(key==='Golden' && cam.aspect<1.72){
   const narrow=Math.min(1,(1.72-cam.aspect)/1.17)
   cam.position.sub(c.target).multiplyScalar((1.72-.36*narrow)/cam.aspect).add(c.target)
   // Hold the disc in the left third even with a narrow portrait frustum.
   const az=33*Math.PI/180+Math.atan((.76-.084*narrow)*cam.aspect*Math.tan(cam.fov*Math.PI/360))
   const r=Math.hypot(cam.position.x-a,cam.position.z-d)
   cam.position.y-=r*.042*narrow
   cam.position.x=a+r*Math.cos(az)
   cam.position.z=d+r*Math.sin(az)
  }
  c.update()
 }
 return {view,c}
}
