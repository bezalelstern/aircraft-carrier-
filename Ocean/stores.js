// I35. What the red shirts handle: weapons under the wings of the F/A-18F and on carts, and
// the holdback bars at the catapults. Shapes: Stores/Source/build.py. Which aircraft carries
// what is made up, by its number, so an aircraft keeps its load when it is parked, towed or flown.
// One material draws all of it. Colour, dirt, roughness and metal are in the vertices.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {parseModel,DECK} from './carrier.js'
import file from '../Stores/Web/Stores-Q03-web.glb'
import places from '../Stores/Carts.json' with {type:'json'}
const D=Math.PI/180,HINGE=[2.236,4.622],FOLD=100*D // F18F-rig.json, wing_fold
// Metres ahead of the aircraft's origin, up and to starboard. Each row counts for both sides.
// Hung on the pylons and rails that the aircraft model has.
const TIPS=[['AIM9X',-.35,2.075,6.62]],AMRAAM=[['AIM120',.95,1.325,3.905]]
const LOADS={
 tips:{tip:TIPS,body:[]},
 gbu12:{tip:TIPS,body:[...AMRAAM,['GBU12',.55,1.312,2.255]]},
 gbu38:{tip:TIPS,body:[...AMRAAM,['GBU38',.55,1.312,2.255]]},
 air:{tip:TIPS,body:[...AMRAAM,['AIM120',.95,1.325,2.955],['AIM9X',.35,1.362,4.345]]},
}
const MIX=['tips','gbu38','gbu12','air',null]
// On a cart: metres ahead, up, to starboard and the turn about its own axis.
const ON={
 gbu12:[['CradlePair',0,0,0],['GBU12',.10,.572,-.215],['GBU12',.10,.572,.215]],
 gbu38:[['CradlePair',0,0,0],['GBU38',.02,.572,-.215],['GBU38',.02,.572,.215]],
 aim120:[['CradlePair',0,0,0],['AIM120',.10,.535,-.215],['AIM120',.10,.535,.215]],
 single:[['Cradle',0,0,0],['GBU38',.02,.572,0]],
 empty:[['Cradle',0,0,0]],
 bare:[],
}
const KEYS=[['position',3],['normal',3],['color',3],['uv',2],['uv1',2]]
export async function stores(noise){
 const scene=await parseModel(file),part={},group=new T.Group()
 group.name='Stores'
 scene.updateMatrixWorld(true)
 scene.traverse(o=>{
  if(!o.isMesh)return
  const g=new T.BufferGeometry(),n=o.geometry.attributes.position.count
  for(const [key,size] of KEYS){
   const a=o.geometry.attributes[key],v=new Float32Array(n*size)
   for(let i=0;i<n;i++)for(let k=0;k<size;k++)v[i*size+k]=a.getComponent(i,k)
   g.setAttribute(key,new T.BufferAttribute(v,size))
  }
  g.setIndex(Array.from(o.geometry.index.array));g.applyMatrix4(o.matrixWorld);part[o.name]=g
 })
 const material=new T.MeshStandardMaterial({name:'Stores',vertexColors:true,roughness:1,metalness:1,envMapIntensity:1})
 material.userData.variant='stores'
 material.onBeforeCompile=shader=>{
  shader.uniforms.storeNoise=noise
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 storeSkin;varying vec3 storeAt;varying float storeDirt;attribute vec2 uv1;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nstoreSkin=uv;storeAt=position;storeDirt=uv1.x;')
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 storeSkin;varying vec3 storeAt;varying float storeDirt;uniform sampler2D storeNoise;')
   .replace('#include <color_fragment>',`#include <color_fragment>
    float grime;{
     vec3 p=storeAt;
     float broad=texture2D(storeNoise,p.xz*.9+p.y*.7).b-.5,fine=texture2D(storeNoise,p.xy*3.7+p.z*2.9).b-.5,grain=texture2D(storeNoise,p.zx*11.+p.y*9.).b-.5;
     grime=clamp((.18+broad*2.2+fine*1.5)*storeDirt,0.,.85);
     float chip=smoothstep(.13,.20,fine*.8+grain*.75)*step(.78,storeDirt);
     diffuseColor.rgb*=1.+(grain*.45+fine*.25)*storeDirt;
     diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.30+vec3(.012,.009,.006),grime*.75);
     diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.055,.038),chip*.75);
    }`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(storeSkin.x+grime*.18,.08,1.);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=storeSkin.y*(1.-grime*.6);')
 }
 const M=new T.Matrix4(),place=(x,y,z,turn=0)=>new T.Matrix4().makeRotationX(turn).setPosition(x,y,z)
 const joined=(rows,far)=>rows.length?mergeGeometries(rows.map(([name,m])=>part[name+(far?'_Light':'')].clone().applyMatrix4(m))):null
 const both=rows=>rows.flatMap(([n,x,y,z])=>[-1,1].map(s=>[n,place(x,y,z*s,-s*(n==='AIM9X'&&z>5?Math.PI/2:n==='AIM120'?(z>3.4?1:-1)*Math.PI/2:0))]))
 const folded=s=>new T.Matrix4().makeRotationX(-s*FOLD).setPosition(0,HINGE[0],s*HINGE[1]).multiply(M.makeTranslation(0,-HINGE[0],-s*HINGE[1]))
 const mesh=(g,name)=>{const o=new T.Mesh(g,material);o.name=name;o.castShadow=o.receiveShadow=true;o.layers.set(DECK);return o}
 const many=(g,count)=>{const o=new T.InstancedMesh(g,material,count);o.count=0;o.frustumCulled=false;o.receiveShadow=true;o.layers.set(DECK);group.add(o);return o}
 const kits={}
 for(const [kind,load] of Object.entries(LOADS)){
  const body=both(load.body),tip=both(load.tip),up=tip.map(([n,m],i)=>[n,folded(i?1:-1).clone().multiply(m)])
  kits[kind]={near:many(joined([...body,...up]),34),far:many(joined([...body,...up],true),34),spread:many(joined([...body,...tip]),6),
   // For the rigged aircraft: one part on the airframe and one on each outer wing.
   parts:[['F18F',joined(body)],...[-1,1].map((s,i)=>['F18F_WingOuter_'+(s<0?'L':'R'),joined([[tip[i][0],new T.Matrix4().makeTranslation(0,-HINGE[0],-s*HINGE[1]).multiply(tip[i][1])]])])].filter(p=>p[1])}
  kits[kind].near.castShadow=kits[kind].spread.castShadow=true
 }
 let mode='mixed'
 const loadOf=modex=>{const k=mode==='none'?null:MIX[+modex%5];return mode==='all'&&(!k||k==='tips')?'gbu12':k}
 let shown=[]
 function park(list=shown){
  shown=list
  for(const k in kits)kits[k].near.count=kits[k].far.count=kits[k].spread.count=0
  for(const r of list){
   const kit=kits[loadOf(r.modex)]
   if(!kit)continue
   const o=r.spread?kit.spread:r.near?kit.near:kit.far
   if(o.count<o.instanceMatrix.count)o.setMatrixAt(o.count++,r.matrix)
  }
  for(const k in kits)for(const o of [kits[k].near,kits[k].far,kits[k].spread])o.instanceMatrix.needsUpdate=true
 }
 // ---- the rigged F/A-18F and its doubles
 const crafts=[]
 function hang(root,modex){
  const rows=[],found={}
  root.traverse(o=>{found[o.name]??=o})
  // A double is a copy, which already has these parts.
  for(const kind in kits)for(const [node,g] of kits[kind].parts){
   const name=`Load_${kind}_${node}`,o=found[name]||mesh(g,name)
   if(!found[name])(found[node]||root).add(o)
   rows.push([kind,o])
  }
  const craft={root,rows,modex,piston:found.F18_NLG_Piston,still:0,last:new T.Vector3(1e9,0,0),set(n){craft.modex=n;paint(craft)}}
  crafts.push(craft);paint(craft)
  return craft
 }
 const paint=c=>{const want=loadOf(c.modex);for(const [kind,o] of c.rows)o.visible=kind===want}
 // ---- carts
 const base=Object.values(places.items).flatMap(c=>{
  const m=new T.Matrix4().makeRotationY(c.heading*D).setPosition(c.x,places.deck,-c.y)
  return [['Cart',m],...ON[c.load].map(([n,x,y,z])=>[n,m.clone().multiply(place(x,y,z))])]
 })
 const carts=[mesh(joined(base),'Weapons_Carts'),mesh(joined(base,true),'Weapons_Carts_Light')]
 carts[1].visible=false
 group.add(...carts)
 const middle=new T.Box3().setFromBufferAttribute(carts[0].geometry.attributes.position).getCenter(new T.Vector3())
 // ---- holdback bars: one lies behind the shuttle of every catapult, its deck end in the slot
 const LONG=1.49,BACK=1.40,bars=[]
 function rig(tracks){
  for(const {x,z,a} of tracks){
   // a: heading of the track. x, z: where the fitting on the nose gear stops.
   const o=mesh(part.Holdback,'Holdback_'+(bars.length+1)),foot=new T.Vector3(x-Math.cos(a)*BACK,places.deck+.024,z+Math.sin(a)*BACK)
   o.position.copy(foot);o.rotation.order='YZX';o.rotation.y=a
   group.add(o);bars.push({o,foot,a,lift:0,held:null})
  }
 }
 const at=new T.Vector3(),FIT=new T.Vector3(-.175,.055,0),inverse=new T.Matrix4()
 // The holdback man lifts the bar WAIT seconds after the aircraft stopped. It lets go when the
 // aircraft is pulled away from it, and falls back on the deck.
 const WAIT=2.7
 function hold(dt){
  if(!bars.length)return
  inverse.copy(group.matrixWorld).invert()
  const near=[]
  for(const c of crafts){
   if(!c.piston)continue
   let up=true;for(let o=c.root;o;o=o.parent)up&&=o.visible
   if(!up){c.still=0;c.last.x=1e9;continue}
   c.root.updateWorldMatrix(true,true)
   at.copy(FIT).applyMatrix4(c.piston.matrixWorld).applyMatrix4(inverse)
   const step=at.distanceTo(c.last)
   c.still=step<.004+.03*dt?c.still+dt:0
   c.last.copy(at);near.push({c,at:at.clone()})
  }
  for(const b of bars){
   const hit=near.find(n=>Math.hypot(n.at.x-b.foot.x,n.at.z-b.foot.z)<LONG+.05&&n.at.y>b.foot.y&&(n.at.x-b.foot.x)*Math.cos(b.a)>.9),want=hit&&(hit.c.still>WAIT||b.held===hit.c)
   b.held=want?hit.c:null
   b.lift=T.MathUtils.clamp(b.lift+(want?dt/.6:-dt/.22),0,1)
   const e=b.lift*b.lift*(3-2*b.lift)
   if(want){
    const dx=hit.at.x-b.foot.x,dz=hit.at.z-b.foot.z,run=Math.hypot(dx,dz)
    b.goal={turn:Math.atan2(-dz,dx),rise:Math.atan2(hit.at.y-b.foot.y,run),slide:Math.hypot(run,hit.at.y-b.foot.y)-LONG}
   }
   const g=b.goal||{turn:b.a,rise:0,slide:0}
   b.o.rotation.set(0,b.a+(g.turn-b.a)*e,g.rise*e)
   // The slot lets the foot slide a little, so that both ends fit.
   b.o.position.set(b.foot.x+Math.cos(b.a)*g.slide*e,b.foot.y,b.foot.z-Math.sin(b.a)*g.slide*e)
  }
 }
 const eye=new T.Vector3()
 function update(cam,pixels){
  group.worldToLocal(eye.setFromMatrixPosition(cam.matrixWorld))
  const s=pixels/(2*Math.tan(cam.fov*D/2))/Math.max(1,middle.distanceTo(eye)-12),near=s>(carts[0].visible?30:38)
  if(near!==carts[0].visible){carts[0].visible=near;carts[1].visible=!near}
 }
 return {group,park,hang,rig,hold,update,crafts,loadOf,carts:Object.entries(places.items).map(([id,c])=>({id,...c})),bars,
  get mode(){return mode},set mode(v){mode=v;park();crafts.forEach(paint)},
  }
}
