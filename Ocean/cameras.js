import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
export const views={
 Golden:[218,27,338,0,12,0],
 Hero:[251,72,229,31,9,0],Stern:[-308,78,151,-58,9,0],Broadside:[0,31,335,0,13,0],
 Aerial:[-172,409,185,-21,0,0],Waterline:[243,3,92,104,10,0],
 Trail:[-116,65,13,-281,0,0],Wake:[-378,124,70,-167,0,0],Impact:[173,6,31,136,2,0],Bow:[201,9,48,142,5,0],Deck:[97,23,-5,-67,29,23],Bridge:[-78,42,35,51,15,1]}
export function cameras(cam,canvas){
 const c=new OrbitControls(cam,canvas)
 c.enableDamping=true;c.maxDistance=1900;c.minDistance=3;c.maxPolarAngle=Math.PI/2
 function view(key){
  const [x,y,z,a,b,d]=views[key]||views.Hero
  c.target.set(a,b,d);cam.position.set(x,y,z)
  if(cam.aspect<1.45)cam.position.sub(c.target).multiplyScalar(1.61/cam.aspect).add(c.target)
  c.update()
 }
 return {view,c}
}
