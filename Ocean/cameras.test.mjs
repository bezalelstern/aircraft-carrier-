import assert from 'node:assert/strict'
import {Group,PerspectiveCamera,Vector3} from 'three'
import {moon} from './sunclock.js'
import {cameras} from './cameras.js'

// OrbitControls only needs an event target here. No renderer is involved.
for(const aspect of [16/9,390/844]){
 const canvas=Object.assign(new EventTarget(),{style:{},getRootNode(){return this}})
 const cam=new PerspectiveCamera(36,aspect,.1,22000),ship=new Group()
 const {view,c,ride,stand}=cameras(cam,canvas,ship)
 view('Moon')
 cam.updateMatrixWorld()
 const disc=moon.clone().multiplyScalar(10000).add(cam.position).project(cam)
 assert.ok(Math.abs(disc.x)<.2 && disc.y>.1 && disc.y<.75,'Keep the moon above the carrier')
 const eye=cam.position.clone()
 ship.position.y=2
 ship.updateMatrixWorld()
 ride()
 assert.ok(cam.position.distanceTo(eye.add(ship.position))<1e-6)
 view('Deck')
 assert.equal(c.maxPolarAngle,Math.PI/2)
 assert.equal(cam.fov,aspect>1?36:63)
 view('Moon')
 stand(new Vector3(12,25,0),new Vector3(10,21,0))
 assert.equal(c.maxPolarAngle,Math.PI/2)
 c.dispose()
}
