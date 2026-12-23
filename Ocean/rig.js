import * as T from 'three'
import {assets} from './assets.js'

// Fit in light space. At six degrees above the horizon the deck can
// span almost the entire depth range of the shadow camera.
export function shipLighting(renderer,scene,ship,sun,fill){
 // Broad bounce from sunlit water reaches the lower faces of overhangs.
 // Its horizontal heading stays tied to the sun during a camera orbit.
 const bounce=new T.DirectionalLight(0xffbd85,0)
 scene.add(bounce)
 const local=ship.children[0].geometry
 local.computeBoundingBox()
 const bounds=new T.Box3(),transform=new T.Matrix4(),previous=new T.Matrix4()
 const light=sun.shadow.camera
 const cool=new T.Color(0xccdcff),amber=new T.Color(0xff9e54)
 const high=new T.Color(0xc4dcff),low=new T.Color(0x748399)
 const mist=new T.Color(0xb37d73),rain=new T.Color(0x806d80)
 return (storm,flash)=>{
  const d=assets.dusk.value,k=T.MathUtils.smoothstep(storm,.08,.96)
  sun.position.copy(assets.solar.value).multiplyScalar(345)
  bounce.position.set(assets.solar.value.x,-.34,assets.solar.value.z)
  bounce.intensity=.59*d*(1-k)
  sun.color.setHex(0xfff4df).lerp(amber,d).lerp(cool,k)
  sun.intensity=(2.65-1.97*storm)*(1-d)+d*(4.25-4.03*k)+1.15*flash
  fill.color.setHex(0xe5f3ff).lerp(high,d)
  fill.groundColor.setHex(0x728499).lerp(low,d)
  fill.intensity=1.21+.24*storm+.51*flash-.065*d
  scene.fog.color.setHex(0x85959f).lerp(mist,d).lerp(rain,d*k)
  scene.fog.density=storm*.00090+d*(1-storm)*.00037
  ship.updateMatrixWorld(true)
  sun.updateMatrixWorld(true)
  sun.target.updateMatrixWorld(true)
  sun.shadow.updateMatrices(sun)
  transform.multiplyMatrices(light.matrixWorldInverse,ship.matrixWorld)
  if(previous.equals(transform))return
  previous.copy(transform)
  bounds.copy(local.boundingBox).applyMatrix4(transform)
  const {min,max}=bounds
  Object.assign(light,{left:min.x-6,right:max.x+6,bottom:min.y-6,top:max.y+6,
   near:Math.max(1,-max.z-10),far:-min.z+10})
  light.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate=true
 }
}
