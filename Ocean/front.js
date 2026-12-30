// The order of the solid parts of a picture. The graphics card skips a pixel that something
// nearer already covers, but only if the nearer thing was drawn first. three.js sorts by
// material, which put the sea first and the hangar before the flight deck: a view across the
// deck then worked on the hidden sea and on two or three hidden layers of the ship.
// So: aircraft, people and vehicles, then the part of the ship that hides the rest of her, then
// the rest, then the sea, then the sky. Inside each group the order by material stays, because
// every change of material costs the processor time. A full order by distance hides hardly more
// and changes the material three times as often.
// The picture is the same. Only pixels that nobody sees are left out.
import * as T from 'three'
export const SEA=50 // renderOrder of the sea. The sky has 100.
const TOP=1,SIDE=2,REST=3,DECK_HEIGHT=20.2 // metres, in the frame of the ship, which sinks, heaves and rolls
// Called once for each part of the ship, with the name of the part it belongs to.
export function cover(o,part){o.userData.cover=/^FlightDeck/.test(part)?TOP:/^(Hull|Sponsons|DeckEdge)/.test(part)?SIDE:REST}
export function frontFirst(renderer,scene){
 const eye=new T.Vector3()
 let lead=TOP,ship=null
 // What is not marked stands on the deck.
 const group=o=>{const c=o.userData.cover;return c===undefined?0:c===lead?1:2}
 const before=scene.onBeforeRender
 scene.onBeforeRender=function(gl,world,camera,...rest){
  before.call(this,gl,world,camera,...rest)
  eye.setFromMatrixPosition(camera.matrixWorld)
  if(ship)ship.worldToLocal(eye)
  lead=eye.y>DECK_HEIGHT?TOP:SIDE
 }
 renderer.setOpaqueSort((a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||group(a.object)-group(b.object)||a.material.id-b.material.id||a.z-b.z||a.id-b.id)
 return root=>{ship=root}
}
