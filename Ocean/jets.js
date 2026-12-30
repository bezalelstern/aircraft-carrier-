import {fighterPaint,glazing,hardware} from './aircraft-finish.js'
import * as T from 'three'
import {parseModel,DECK} from './carrier.js'
import {parkedCrew} from './seated.js'
import file from './aircraft.glb'
import digits from './assets/numbers.webp'
import placement from './placement.json' with {type:'json'}
import numbers from './numbers.json' with {type:'json'}
import {lamps} from './lamps.js'
import {tire,shades,SINK} from './tires.js'
import {twin} from './twin.js'
import {hollow,dim} from './hollow.js'
// Parked aircraft. Far ones share one light mesh, near ones a detailed one.
// The choice follows pixels per metre on screen, with a gap against flicker.
const GAP=27/32,STRIP=32/1024,D=Math.PI/180,SKINS=['map','normalMap','roughnessMap','metalnessMap','aoMap']
export const layouts={
 none:{},
 parked:placement.layouts.A,
 flight:{...placement.layouts.B,...placement.active_in_B}
}
// Replace the painted 202 with each aircraft's own number. Only a few small
// rectangles of the paint change, so all aircraft keep one texture.
// one: a uniform with the cell of a single aircraft, for the rigged model.
export function numbered(material,atlas,strip,one){
 const list=a=>a.map(r=>`vec4(${r.map(x=>x.toFixed(6)).join(',')})`).join(','),n=numbers.rects.length
 material.onBeforeCompile=shader=>{
  shader.uniforms.numberMap={value:atlas}
  if(one)shader.uniforms.modex=one
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>\n${one?'uniform':'attribute'} vec2 modex;varying vec2 vModex;`).replace('#include <uv_vertex>','#include <uv_vertex>\nvModex=modex;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec2 vModex;uniform sampler2D numberMap;
   const vec4 places[${n}]=vec4[${n}](${list(numbers.rects)});
   const vec4 cells[${n}]=vec4[${n}](${list(numbers.cells)});`)
  .replace('#include <map_fragment>',`#include <map_fragment>
   vec2 skin=vec2(vMapUv.x,vMapUv.y/${(1-strip).toFixed(6)}),skinX=dFdx(skin),skinY=dFdy(skin);
   if(skin.y<1.)for(int i=0;i<${n};i++){
    vec2 at=(skin-places[i].xy)/places[i].zw;
    if(at.x>0.&&at.x<1.&&at.y>0.&&at.y<1.){
     vec2 scale=cells[i].zw/places[i].zw;
     diffuseColor.rgb=diffuse*textureGrad(numberMap,vModex+cells[i].xy+at*cells[i].zw,skinX*scale,skinY*scale).rgb;
    }
   }`)
  fighterPaint(shader)
 }
 material.userData.variant='numbered'+strip+(one?'one':'')
}
const cell=i=>[i%numbers.columns*numbers.step[0],Math.floor(i/numbers.columns)*numbers.step[1]]
// The most F/A-18F at one time. Layout A has 34, the living deck adds those in the hangar.
export const MOST=40
let told=false
const room=rows=>{
 if(rows.length<=MOST)return rows
 if(!told){told=true;console.warn(`${rows.length} F/A-18F, room for ${MOST}: raise MOST in Ocean/jets.js`)}
 return rows.slice(0,MOST)
}
// A geometry with the same buffers, to which the numbers can be added.
function sharing(source){
 const g=new T.BufferGeometry()
 for(const k in source.attributes)g.setAttribute(k,source.attributes[k])
 g.setIndex(source.index);for(const p of source.groups)g.addGroup(p.start,p.count,p.materialIndex)
 return g
}
export async function jets(anisotropy){
 const [scene,atlas]=await Promise.all([parseModel(file),new T.TextureLoader().loadAsync(digits)])
 atlas.flipY=false;atlas.colorSpace=T.SRGBColorSpace;atlas.anisotropy=anisotropy
 scene.updateMatrixWorld(true)
 const group=new T.Group();group.name='Aircraft'
 const sets={light:[],medium:[],catapult:[]},done=new Set(),skins={}
 let shadow
 const lights=lamps();lights.group.traverse(o=>o.layers.set(DECK));group.add(lights.group)
 scene.traverse(o=>{
  if(!o.isMesh)return
  const name=[o.name,o.parent.name].find(n=>/^(Light|Medium|Catapult)/.test(n)).replace(/_\d+$/,''),key=/^Light/.test(name)?'light':/^Medium/.test(name)?'medium':'catapult'
  const m=/_Tire/.test(name)?tire(anisotropy):o.material
  if(m!==o.material);else if(!done.has(m)){
   done.add(m)
   // Clear canopy with a light smoke tint. The cockpit behind it is modeled in every version.
   if(m.transparent){m.color.setRGB(.30,.29,.25);m.opacity=.13;m.roughness=.06;m.depthWrite=false;m.userData.dry=true
    // Reflections on glass stay visible even where the glass itself is clear.
    m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
     vec3 shine=reflectedLight.directSpecular+reflectedLight.indirectSpecular;
     float rim=pow(1.-abs(dot(normalize(vViewPosition),normal)),3.);
     diffuseColor.a=clamp(diffuseColor.a+.55*max(shine.r,max(shine.g,shine.b))+.42*rim,0.,.86);
     outgoingLight+=shine*(1.2+rim*2.5);
     #include <opaque_fragment>`)}
    glazing(m)
   }
   else if(key==='light')numbered(m,atlas,STRIP);else if(/Paint/.test(m.name))numbered(m,atlas,0)
   else if(/Plain/.test(m.name))hardware(m,true)
   for(const k of SKINS)if(m[k]){m[k].anisotropy=anisotropy;if(/Paint/.test(m.name))skins[m[k].name]=m[k]}
  }
  twin(o.geometry,o.matrixWorld)
  if(!m.transparent&&hollow(o.geometry,o.matrixWorld,1.3))dim(m)
  const mesh=new T.InstancedMesh(sharing(o.geometry),m,MOST)
  mesh.geometry.setAttribute('modex',new T.InstancedBufferAttribute(new Float32Array(mesh.instanceMatrix.count*2),2))
  mesh.count=0;mesh.frustumCulled=false;mesh.receiveShadow=true;mesh.layers.set(DECK);mesh.userData.base=o.matrixWorld.clone()
  // The light shape casts for the light and the medium version, for the sun and for the floodlights.
  mesh.userData.proxied=key!=='catapult'
  sets[key].push(mesh);group.add(mesh)
  if(m.transparent)mesh.renderOrder=2
  if(name==='Light'){
   // Casts for every aircraft, whichever version is on screen.
   shadow=new T.InstancedMesh(o.geometry,new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}),MOST)
   shadow.userData.base=mesh.userData.base;shadow.castShadow=true;shadow.frustumCulled=false;shadow.visible=false;shadow.layers.set(DECK);shadow.isShade=true;group.add(shadow)
  }
 })
 for(const m of sets.catapult)m.castShadow=true
 const nearCrew=parkedCrew(shadow.instanceMatrix.count,false),farCrew=parkedCrew(shadow.instanceMatrix.count,true)
 for(const mesh of [nearCrew,farCrew]){mesh.layers.set(DECK);group.add(mesh)}
 const feet=shades((MOST+3)*4);group.add(feet)
 let sharpest=32 // pixels per metre
 let loaded=null // draws the weapons of the parked aircraft, see stores.js
 let list=[],all=[],over=new Map(),stale=true
 const eye=new T.Vector3(),M=new T.Matrix4()
 function fill(meshes,rows){
  for(const mesh of meshes){
   const a=mesh.geometry.attributes.modex
   rows.forEach((r,i)=>{mesh.setMatrixAt(i,M.multiplyMatrices(r.matrix,mesh.userData.base));a.setXY(i,r.offset[0],r.offset[1])})
   mesh.count=rows.length;mesh.instanceMatrix.needsUpdate=a.needsUpdate=true
  }
 }
 function show(name,flying=false){
  all=Object.entries(layouts[name]).filter(([,p])=>!flying||p.wings!=='spread').map(([spot,p])=>{
   const i=numbers.numbers.indexOf(p.modex)
   if(i<0)throw Error('No painted number '+p.modex)
   const at=new T.Vector3(p.x,20,-p.y)
   return {spot,at,near:false,heading:p.heading,modex:p.modex,spread:p.wings==='spread',active:spot in placement.active_in_B,offset:cell(i),home:{x:p.x,z:-p.y,heading:p.heading},matrix:new T.Matrix4()}
  })
  build()
 }
 // The integrated viewer hides an aircraft (it is replaced by the rigged model,
 // or it blocks a catapult), lowers it with a lift or parks it elsewhere.
 // spot -> {hidden,dy,pose:{x,z,heading in degrees}}.
 function build(){
  list=all.filter(r=>!over.get(r.spot)?.hidden)
  for(const r of all){
   const o=over.get(r.spot),p=o?.pose||r.home
   r.at.set(p.x,20+(o?.dy||0),p.z);r.heading=p.heading;r.matrix.makeRotationY(p.heading*D).setPosition(r.at.x,r.at.y-SINK.F18F,r.at.z)
  }
  settle(list)
 }
 function settle(there,lit=there){
  shadow.count=0;list.filter(r=>!r.spread).forEach((r,i)=>{shadow.setMatrixAt(i,M.multiplyMatrices(r.matrix,shadow.userData.base));shadow.count=i+1})
  shadow.instanceMatrix.needsUpdate=true
  fill(sets.catapult,list.filter(r=>r.spread));lights.show(lit);feet.userData.show(there.filter(r=>r.feet!==false).map(r=>({matrix:M.clone().copy(r.matrix).setPosition(r.at),type:'F18F'})));stale=true
 }
 // The living deck of the integrated viewer says where every aircraft is:
 // [{id,modex,matrix,at,heading in degrees,spread,active,drawn,lit}]. drawn: false leaves only
 // its lamps, because a rigged model stands there. lit: false leaves those out too. feet: draws the shade under its wheels.
 const known=new Map()
 function live(rows){
  all=room(rows).map(r=>{
   let q=known.get(r.id)
   if(!q)known.set(r.id,q={spot:r.id,modex:r.modex,near:false,offset:cell(numbers.numbers.indexOf(r.modex)),home:{x:r.at.x,z:r.at.z,heading:r.heading}})
   return Object.assign(q,{at:r.at,heading:r.heading,matrix:r.matrix,spread:r.spread,active:r.active,drawn:r.drawn,feet:r.feet,lit:r.lit!==false})
  })
  list=all.filter(r=>r.drawn);over=new Map()
  settle(all,all.filter(r=>r.lit))
 }
 // Called once per frame, before rendering. pixels is the drawn height.
 function update(cam,pixels){
  if(!list.length&&!stale)return
  group.worldToLocal(eye.setFromMatrixPosition(cam.matrixWorld))
  const k=pixels/(2*Math.tan(cam.fov*D/2))
  for(const r of list){
   const s=k/Math.max(1,r.at.distanceTo(eye)-8),near=s>(r.near?sharpest*GAP:sharpest)
   // Keep the full C01 kit for close views, including the light airframe setting.
   const detail=s>(r.detail?100:125)
   if(detail!==r.detail){r.detail=detail;stale=true}
   if(near!==r.near){r.near=near;stale=true}
  }
  if(!stale)return
  stale=false
  // Use the final list so the rigged jet never gets a second set of occupants.
  nearCrew.count=farCrew.count=0
  for(const r of list){
   const crew=r.detail?nearCrew:farCrew
   crew.setMatrixAt(crew.count++,r.matrix)
  }
  nearCrew.instanceMatrix.needsUpdate=farCrew.instanceMatrix.needsUpdate=true
  const parked=list.filter(r=>!r.spread)
  fill(sets.medium,parked.filter(r=>r.near));fill(sets.light,parked.filter(r=>!r.near))
  loaded?.(list)
 }
 // Paint numbers on the rigged model. Returns a function that sets the number.
 function badge(material){
  const one={value:new T.Vector2()};numbered(material,atlas,0,one);material.needsUpdate=true
  return modex=>one.value.set(...cell(Math.max(0,numbers.numbers.indexOf(modex))))
 }
 // The rigged jet wears the same paint. Give it these pictures in place of its own copies.
 function dress(root){
  root.traverse(o=>{for(const m of o.isMesh?[o.material].flat():[])for(const k of SKINS)if(m[k]&&skins[m[k].name])m[k]=skins[m[k].name]})
 }
 return {group,show,live,update,dress,onload(f){loaded=f;stale=true},detail(n){sharpest=n},shadow,lights,badge,rows:()=>all,override(map){over=map;build()},state:()=>({aircraft:list.length,near:list.filter(r=>r.near).length})}
}
