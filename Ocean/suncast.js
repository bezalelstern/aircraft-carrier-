import * as T from 'three'
import {DECK} from './layers.js'
import {copyTarget} from './still.js'
// One shadow map for the ship, its aircraft and the sea. It is drawn in the
// resting ship's frame and drawn again only when the sun or the deck changes.
// Between draws the lookup follows the ship, so shadows stay in place while
// she heaves, pitches and rolls. The frame fits the ship tightly for any sun.
// parts: the still parts of the ship, see still.js. Their shadow is drawn once
// for each sun and kept in base. A redraw starts from it and adds what moves.
export function suncast(renderer,sun,ship,sea,parts,beforeDraw,afterDraw){
 const box=new T.Box3(new T.Vector3(-170,-3,-43),new T.Vector3(170,76,43)),fit=new T.Box3()
 const cast=new T.Matrix4(),turn=new T.Matrix4(),drawnFor=new T.Vector3(),cam=sun.shadow.camera
 let wanted=true,pending=false,base=null,version=-1,resting=[]
 // A stage with the sun and the ship alone, and a camera that sees none of it: only the shadow map is drawn.
 const stage=new T.Scene(),away=new T.PerspectiveCamera(1,1,.1,1),dot=new T.WebGLRenderTarget(1,1)
 stage.matrixWorldAutoUpdate=false
 // Parked aircraft are drawn whatever the camera sees. Plain paint spares the card their real materials.
 stage.overrideMaterial=new T.MeshBasicMaterial()
 away.position.y=1e5;away.lookAt(0,2e5,1);away.layers.enable(DECK)
 function keep(){
  const off=[],own=new Set(parts.meshes),target=renderer.getRenderTarget()
  parts.root.traverse(o=>{if(o.castShadow&&!own.has(o)){o.castShadow=false;off.push(o)}})
  stage.children=[sun,parts.root,...parts.parked]
  try{
   renderer.setRenderTarget(dot);renderer.shadowMap.needsUpdate=true;renderer.render(stage,away)
   const map=sun.shadow.map
   if(base?.width!==map.width){base?.dispose();base=new T.WebGLRenderTarget(map.width,map.height,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})}
   copyTarget(renderer,map,base)
  }finally{stage.children=[];for(const o of off)o.castShadow=true;renderer.setRenderTarget(target)}
 }
 const clear=renderer.clear
 function start(...what){
  if(renderer.getRenderTarget()!==sun.shadow.map)return clear.apply(renderer,what)
  copyTarget(renderer,base,sun.shadow.map)
 }
 return {
  redraw(){wanted=true},
  resize(size){
   sun.shadow.mapSize.setScalar(Math.min(size,renderer.capabilities.maxTextureSize))
   // The sea reads the old map until the next one is drawn.
   sea.castOn.value=0;sea.castMap.value=null
   sun.shadow.map?.dispose();sun.shadow.map=null;base?.dispose();base=null;wanted=true
  },
  // Direction in world space. Call after the ship has its pose for the frame.
  before(direction){
   // No sun shadows: draw nothing, and keep the redraw for when they are back.
   if(!sun.castShadow){sea.castOn.value=0;return}
   const turned=direction.angleTo(drawnFor)>.004
   if(wanted||turned){
    wanted=false;pending=true
    if(turned)drawnFor.copy(direction)
    // From here on everything that casts is visible.
    ship.updateMatrixWorld(true);beforeDraw()
    const now=parts.check(),fresh=turned||!base||now!==version
    version=now
    sun.position.copy(drawnFor).multiplyScalar(345).applyMatrix4(ship.matrixWorld)
    sun.target.position.setFromMatrixPosition(ship.matrixWorld)
    // Upright as the ship is, so that the kept shadow fits in any pose of hers.
    cam.up.set(0,1,0).transformDirection(ship.matrixWorld)
    sun.updateMatrixWorld();sun.target.updateMatrixWorld()
    if(fresh){
     sun.shadow.updateMatrices(sun)
     fit.copy(box).applyMatrix4(turn.multiplyMatrices(cam.matrixWorldInverse,ship.matrixWorld))
     Object.assign(cam,{left:fit.min.x-2,right:fit.max.x+2,bottom:fit.min.y-2,top:fit.max.y+2,near:Math.max(1,-fit.max.z-8),far:-fit.min.z+8});cam.updateProjectionMatrix()
     keep()
    }
    const depth=cam.far-cam.near
    sun.shadow.bias=-.066/depth*(1+2.2*(1-direction.y))
    sea.castSpread.value.set(1.35/(cam.right-cam.left),1.35/(cam.top-cam.bottom));sea.castBias.value=.45/depth
    renderer.shadowMap.needsUpdate=true
    resting=parts.meshes.filter(o=>o.castShadow);for(const o of resting)o.castShadow=false
    renderer.clear=start
   }else{
    sun.position.copy(direction).multiplyScalar(345);sun.target.position.set(0,0,0)
    sun.shadow.matrix.multiplyMatrices(cast,turn.copy(ship.matrixWorld).invert())
    sea.castMatrix.value.copy(sun.shadow.matrix)
   }
  },
  // Call it even if the drawing failed.
  after(){
   if(!pending)return
   pending=false;renderer.clear=clear;for(const o of resting)o.castShadow=true
   resting=[];cast.multiplyMatrices(sun.shadow.matrix,ship.matrixWorld);afterDraw()
   if(!sun.shadow.map)return
   sea.castMap.value=sun.shadow.map.texture;sea.castMatrix.value.copy(sun.shadow.matrix);sea.castOn.value=1
  }
 }
}
