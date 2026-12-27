import * as T from 'three'
// One shadow map for the ship, its aircraft and the sea. It is drawn in the
// resting ship's frame and drawn again only when the sun or the deck changes.
// Between draws the lookup follows the ship, so shadows stay in place while
// she heaves, pitches and rolls. The frame fits the ship tightly for any sun.
export function suncast(renderer,sun,ship,sea,beforeDraw,afterDraw){
 const box=new T.Box3(new T.Vector3(-170,-3,-43),new T.Vector3(170,76,43)),fit=new T.Box3()
 const cast=new T.Matrix4(),turn=new T.Matrix4(),drawnFor=new T.Vector3(),cam=sun.shadow.camera
 let wanted=true,pending=false
 return {
  redraw(){wanted=true},
  resize(size){
   sun.shadow.mapSize.setScalar(Math.min(size,renderer.capabilities.maxTextureSize))
   // The sea reads the old map until the next one is drawn.
   sea.castOn.value=0;sea.castMap.value=null
   sun.shadow.map?.dispose();sun.shadow.map=null;wanted=true
  },
  // Direction in world space. Call after the ship has its pose for the frame.
  before(direction){
   // No sun shadows: draw nothing, and keep the redraw for when they are back.
   if(!sun.castShadow){sea.castOn.value=0;return}
   if(wanted||direction.angleTo(drawnFor)>.004){
    wanted=false;pending=true;drawnFor.copy(direction)
    sun.position.copy(direction).multiplyScalar(345).applyMatrix4(ship.matrixWorld)
    sun.target.position.setFromMatrixPosition(ship.matrixWorld)
    sun.updateMatrixWorld();sun.target.updateMatrixWorld();sun.shadow.updateMatrices(sun)
    fit.copy(box).applyMatrix4(turn.multiplyMatrices(cam.matrixWorldInverse,ship.matrixWorld))
    Object.assign(cam,{left:fit.min.x-2,right:fit.max.x+2,bottom:fit.min.y-2,top:fit.max.y+2,near:Math.max(1,-fit.max.z-8),far:-fit.min.z+8});cam.updateProjectionMatrix()
    const depth=cam.far-cam.near
    sun.shadow.bias=-.066/depth*(1+2.2*(1-direction.y))
    sea.castSpread.value.set(1.35/(cam.right-cam.left),1.35/(cam.top-cam.bottom));sea.castBias.value=.45/depth
    beforeDraw();renderer.shadowMap.needsUpdate=true
   }else{
    sun.position.copy(direction).multiplyScalar(345);sun.target.position.set(0,0,0)
    sun.shadow.matrix.multiplyMatrices(cast,turn.copy(ship.matrixWorld).invert())
    sea.castMatrix.value.copy(sun.shadow.matrix)
   }
  },
  after(){
   if(!pending)return
   pending=false;cast.multiplyMatrices(sun.shadow.matrix,ship.matrixWorld);afterDraw()
   sea.castMap.value=sun.shadow.map.texture;sea.castMatrix.value.copy(sun.shadow.matrix);sea.castOn.value=1
  }
 }
}
