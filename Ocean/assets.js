import sunset from './assets/sunset.jpg'
import sprayEdge from './assets/spindrift.png'
import jets from './assets/spray.png'
import day from './assets/cumulus.jpg'
import front from './assets/front.jpg'
import lace from './assets/lace.jpg'
import * as T from 'three'
import normals from './assets/waternormals.jpg'
// Embedded textures, no CDN. The same uniforms drive the sky, water and particles.
const loading=[]
const loader=new T.TextureLoader()
function map(url,wrapY=true){
 let texture
 loading.push(new Promise((resolve,reject)=>{
  texture=loader.load(url,resolve,undefined,reject)
 }))
 texture.flipY=false
 texture.wrapS=T.RepeatWrapping
 texture.wrapT=wrapY?T.RepeatWrapping:T.ClampToEdgeWrapping
 texture.colorSpace=T.NoColorSpace
 texture.minFilter=T.LinearMipmapLinearFilter
 return {value:texture}
}
export const assets={
 eveningStrength:{value:0},solarThrough:{value:1},sunsetStyle:{value:0},sunsetMap:map(sunset,false),dusk:{value:0},night:{value:0},solar:{value:new T.Vector3()},
 newMaps:{value:new T.Vector4(1,1,1,1)},
 airWeight:{value:0},hazeTurn:{value:0},skyCover:{value:0},daySky:map(day,false),rainSky:map(front,false),
 sprayMap:map(jets,false),sheetMap:map(sprayEdge,false),rippleMap:map(normals),laceMap:map(lace)
}
export const ready=Promise.all(loading)
