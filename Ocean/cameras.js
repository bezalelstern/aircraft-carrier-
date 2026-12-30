import * as T from 'three'
import {OrbitControls} from 'three/addons/controls/OrbitControls.js'
export const views={
 Golden:[208,47,296,13,14,0],Low:[226,29,337,0,13,0],
 Hero:[251,72,229,31,9,0],Stern:[-308,78,151,-58,9,0],Broadside:[0,31,335,0,13,0],
 Port:[-45,58,-318,-14,6,0],Aerial:[-172,409,185,-21,0,0],Waterline:[243,3,92,104,10,0],
 Trail:[-116,65,13,-281,0,0],Wake:[-378,124,70,-167,0,0],Impact:[173,6,31,136,2,0],Bow:[201,9,48,142,5,0],Deck:[97,23,-5,-67,29,23],Bridge:[-78,42,35,51,15,1],Aircraft:[8,27.5,-17,-25,20.5,16],Catapult:[67.5,25.6,16.5,55,21.3,-4],Tractors:[16.2,25.4,19,29.5,20.4,31],
 Moon:[110,24,-39,-23,75,37]}
// These views stand on the ship and move with her. The horizon stays level.
const LANDSCAPE=Math.tan(Math.PI/10)*1.5
const aboard=new Set(['Deck','Bridge','Tractors','Aircraft','Catapult','Moon'])
export function cameras(cam,canvas,ship){
 let riding=false
 const before=new T.Matrix4(),change=new T.Matrix4()
 const c=new OrbitControls(cam,canvas)
 c.enableDamping=true;c.maxDistance=1900;c.minDistance=3;c.maxPolarAngle=Math.PI/2
 function view(key){
  // Drain any pending drag before moving to an exact preset.
  c.enableDamping=false;c.update();c.enableDamping=true
  const [x,y,z,a,b,d]=views[key]||views.Hero
  c.target.set(a,b,d);cam.position.set(x,y,z)
  riding=aboard.has(key)
  // Upright screens get a wider lens first, then step back only as far as the
  // ship still needs. Deck views never step back, or they would leave the ship.
  const narrow=T.MathUtils.clamp((1.45-cam.aspect)/.9,0,1)
  // Allow an upward tilt only for the moon view. Ordinary orbits
  // still stop at the horizon so they cannot dive under the water.
  c.maxPolarAngle=key==='Moon'?Math.PI*.64:Math.PI/2
  cam.fov=key==='Moon'?56+12*narrow:36+27*narrow;cam.updateProjectionMatrix()
  const back=LANDSCAPE/(Math.tan(T.MathUtils.degToRad(cam.fov/2))*cam.aspect)
  if(!riding&&cam.aspect<1.45&&back>1)cam.position.sub(c.target).multiplyScalar(back).add(c.target)
  if(key==='Golden'&&cam.aspect<1.45){
   // Keep the setting sun in the left third of an upright screen.
   const az=33*Math.PI/180+Math.atan(.62*cam.aspect*Math.tan(cam.fov*Math.PI/360)),r=Math.hypot(cam.position.x-a,cam.position.z-d)
   cam.position.x=a+r*Math.cos(az);cam.position.z=d+r*Math.sin(az)
  }
  before.copy(ship.matrixWorld)
  if(riding)for(const p of [cam.position,c.target])p.applyMatrix4(ship.matrixWorld)
  c.update()
 }
 function ride(){
  if(riding){
   change.copy(before).invert().premultiply(ship.matrixWorld)
   cam.position.applyMatrix4(change);c.target.applyMatrix4(change)
  }
  before.copy(ship.matrixWorld)
 }
 // A camera position in ship coordinates that stays aboard while she moves.
 function stand(position,target,fov=36,stabilize=0){
  c.enableDamping=false;c.update();c.enableDamping=true
  c.maxPolarAngle=Math.PI/2
  riding=true;cam.fov=fov;cam.updateProjectionMatrix()
  cam.position.copy(position);c.target.copy(target)
  before.copy(ship.matrixWorld)
  for(const p of [cam.position,c.target])p.applyMatrix4(ship.matrixWorld)
  // From high above, keep the view level while the target stays on the hull.
  if(stabilize>0)cam.position.lerp(position.clone().sub(target).add(c.target),stabilize)
  c.update()
 }
 return {view,ride,c,stand}
}
