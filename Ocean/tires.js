import * as T from 'three'
import {contactMaterial} from './deck-shadow.js'
import {DECK} from './carrier.js'
import color from '../Aircraft/Tires/Web/Tire-Color.webp'
import normal from '../Aircraft/Tires/Web/Tire-Normal.webp'
import orm from '../Aircraft/Tires/Web/Tire-ORM.webp'
// One tire for all aircraft. The models only carry its shape, under the material name
// "Tire". Parked models have the pressed shape in the mesh. A wheel that turns is pressed
// here, in the vertex shader, because its lowest point changes all the time.
export const DECK_Y=20.002 // top of the non-skid
// An E-2D or MH-60 stands this much below its origin, so that its weight shows on the
// tires. Same numbers as SINK in Aircraft/Tires/Source. The
// F/A-18F stands higher, its wheels were modeled for a smaller tire.
export const SINK={E2D:.016,MH60R:.02,MH60S:.02,F18F:-.015}
// Every wheel: metres ahead, up and to starboard, overall radius, width.
const pair=(x,h,side,...size)=>[[x,h,-side,...size],[x,h,side,...size]]
export const WHEELS={
 F18F:[...pair(0,.3455,1.605,.4064,.292),...pair(5.815,.252,.21,.2794,.168)],
 E2D:[...pair(-.012,.43,2.938,.457,.256),...pair(7.134,.299,.246,.306,.172)],
 // A weapons cart, see Stores/Source/build.py
 Cart:[...pair(-.78,.202,.4,.21,.112),...pair(.78,.202,.4,.21,.112)],
 MH60R:[...pair(0,.336,1.33,.336,.254),...pair(-4.829,.2,.165,.202,.132)],
 MH60S:[...pair(0,.335,1.335,.336,.254),[-8.82,.225,0,.227,.152]]
}
// Height of an axle over the deck while the aircraft stands.
export const stands=(type,i)=>WHEELS[type][i][1]-SINK[type]-.002
const load=(url,srgb)=>{const t=new T.TextureLoader().load(url);t.flipY=false;t.wrapS=T.RepeatWrapping;if(srgb)t.colorSpace=T.SRGBColorSpace;return t}
const frame={value:new T.Matrix4()} // world to ship
let maps
function material(variant){
 maps??={map:load(color,true),normalMap:load(normal),roughnessMap:load(orm)}
 const m=new T.MeshStandardMaterial({...maps,name:'Tire',roughness:1,metalness:0});m.userData.variant='tire'+variant;return m
}
let still
export const tire=anisotropy=>{
 still??=material('')
 if(anisotropy)for(const t of Object.values(maps))t.anisotropy=anisotropy
 return still
}
// Tires with turning wheels. The scene holds this one before the rain and the floodlights
// edit the materials, so that every copy below gets the same.
let base_
export function turning(anisotropy){
 if(base_)return base_
 tire(anisotropy)
 const m=base_=material('pressed')
 m.onBeforeCompile=s=>{
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nattribute vec2 uv1;uniform mat4 deckFrame;uniform float tireDeck,tireOn;')
  // uv1.x is the radius of the tire. The rubber stops at the deck, and the walls next to it bulge.
  .replace('#include <begin_vertex>',`#include <begin_vertex>
   mat4 toDeck=deckFrame*modelMatrix;
   vec3 here=(toDeck*vec4(position,1.)).xyz,axle=normalize(toDeck[2].xyz),was=here;
   float squeeze=uv1.x-(toDeck[3].y-tireDeck),high=here.y-tireDeck,wall=1.-2.*uv.y;
   if(tireOn>.5&&squeeze>0.){
    here+=axle*(-sign(wall)*clamp((abs(wall)-.14)/.23,0.,1.)*.42*min(squeeze,.09)*sin(PI*clamp(high/(.5*uv1.x),0.,1.)));
    high=here.y-tireDeck;here.y=tireDeck+max(high,0.)+pow(max(.02-abs(high),0.),2.)/.08; // round edge
    transformed+=transpose(mat3(toDeck))*(here-was);
   }`)
 }
 return m
}
// The tires of one aircraft. press.level: height of the deck under it, in ship axes.
// press.aboard: 0 in the air, away from the ship.
export function pressed(){
 const base=turning(),m=base.clone(),press={level:{value:DECK_Y},aboard:{value:1}}
 for(const k of ['onBeforeCompile','customProgramCacheKey'])if(Object.hasOwn(base,k))m[k]=base[k]
 const edit=base.onBeforeCompile
 m.userData.adopted=Object.hasOwn(base,'customProgramCacheKey') // the floodlights are in it already
 m.onBeforeCompile=(s,gl)=>{edit(s,gl);Object.assign(s.uniforms,{tireDeck:press.level,tireOn:press.aboard,deckFrame:frame})}
 return {material:m,press}
}
// Follow the ship. Call once per frame, before rendering.
export const follow=model=>{model.updateWorldMatrix(true,false);frame.value.copy(model.matrixWorld).invert()}

// Soft dark contact below a wheel: dense under the rubber, thin around it.
let blot
export function shade(){
 if(!blot){
  const c=document.createElement('canvas');c.width=c.height=128
  const x=c.getContext('2d'),p=x.createImageData(128,128)
  for(let j=0;j<128;j++)for(let i=0;i<128;i++){
   // The rubber covers the middle: 0.36 of the length and 0.5 of the width.
   const u=Math.abs(i-63.5)/64,v=Math.abs(j-63.5)/64,d=Math.hypot(Math.max(0,u-.26),Math.max(0,v-.40))/.6
   p.data[4*(128*j+i)+3]=255*Math.max(0,1-d)**2.6*T.MathUtils.smoothstep(1-Math.max(u,v),0,.12)
  }
  x.putImageData(p,0,0)
  const plane=new T.PlaneGeometry(1,1).rotateX(-Math.PI/2)
  blot={plane,map:new T.CanvasTexture(c)}
 }
 return blot
}
export const shadeMaterial=()=>contactMaterial(new T.MeshBasicMaterial({map:shade().map,color:0x04050a,transparent:true,opacity:.82,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1}))
export const footprint=([,,,r,w])=>[r*2.5,w*2.1]
// The same for parked aircraft, all in one draw.
export function shades(count){
 const mesh=new T.InstancedMesh(shade().plane,shadeMaterial(),count),m=new T.Matrix4(),o=new T.Matrix4()
 mesh.count=0;mesh.frustumCulled=false;mesh.isShade=true;mesh.layers.set(DECK);mesh.name='Wheel shades'
 // rows: {matrix, type}. matrix: the aircraft, with the deck at its height 0.
 mesh.userData.show=rows=>{
  let n=0
  for(const r of rows)for(const w of WHEELS[r.type]){
   const [l,b]=footprint(w)
   mesh.setMatrixAt(n++,o.multiplyMatrices(r.matrix,m.makeScale(l,1,b).setPosition(w[0],.007,w[2])))
  }
  mesh.count=n;mesh.instanceMatrix.needsUpdate=true
 }
 return mesh
}
