// I35. What the red shirts handle: weapons under the wings of the F/A-18F and on carts, and
// the holdback bars at the catapults. Shapes: Stores/Source/build.py. Which aircraft carries
// what: loads.js. An aircraft keeps its load when it is parked, towed or flown.
// One material draws all of it. Colour, dirt, roughness and metal are in the vertices.
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {parseModel,DECK} from './carrier.js'
import {shades} from './tires.js'
import file from '../Stores/Web/Stores-Q03-web.glb'
import {armed,still,OUT as RUNS} from './loads.js'
import places from '../Stores/Carts.json' with {type:'json'}
const D=Math.PI/180,HINGE=[2.236,4.622],FOLD=100*D // F18F-rig.json, wing_fold
// Where the aircraft model holds a load, measured on its mesh. The pylons and rails lean: they
// drop towards the nose and turn a little outwards, as on the real aircraft, and a load has to
// lean with them. x, y, z: a point on the load's axis, metres ahead of the aircraft's origin, up
// and to starboard. drop, toe: metres down and outwards for each metre ahead. roll: turn about
// its own axis in degrees, so that its lugs meet the rail. Each place counts for both sides.
const at=(x,y0,z0,drop,toe,roll=0)=>({x,y:y0-drop*x,z:z0+toe*x,drop,toe,roll})
const TIP=at(-.35,2.030,6.600,.055,0,-90),
 OUTER=at(.60,1.569-.0690,4.330,.0725,.0517,-4),
 RAIL_OUT=at(1.20,1.368,3.717,.063,.0524,-80),RAIL_IN=at(1.20,1.368,3.109,.063,.0524,80),
 // Lower edge of each pylon midway between its hooks, where the braces of the model are.
 HOOKS=1.47,EDGE=[1.615,2.221,.066,.053],INNER=at(HOOKS,...EDGE),MID=at(1.26,1.561,3.4133,.066,.0525),OUT=at(.16,1.7157,4.3082,.073,.052,-4)
// A store hangs GAP below that edge. r: its radius. ahead: metres from the hooks to its origin.
const GAP=.030,under=(r,ahead)=>at(HOOKS+ahead,EDGE[0]-GAP-r,...EDGE.slice(1))
const TIPS=[['AIM9X',TIP]],AMRAAM=[['AIM120',RAIL_OUT]],FITS=[['FitMid',MID],['FitOuter',OUT]]
// The lugs of a bomb sit a little behind its middle.
const bomb=(name,lug)=>[[name,under(.1365,-lug)],['Sway',INNER]]
// Fuel tanks hang under the wings. Under the belly the doors and wheels of the main gear of this
// model would pass through one.
const TANKS=[['Tank',under(.38,-.22)],['TankSway',INNER]]
const LOADS={
 tips:{tip:TIPS,body:[...FITS,...TANKS]},
 gbu12:{tip:TIPS,body:[...FITS,...AMRAAM,...bomb('GBU12',-.098)]},
 gbu38:{tip:TIPS,body:[...FITS,...AMRAAM,...bomb('GBU38',.082)]},
 air:{tip:TIPS,body:[...FITS,...AMRAAM,['AIM120',RAIL_IN],['AIM9X',OUTER],...TANKS]},
 clean:{tip:TIPS,body:[...FITS,['Sway',INNER]]},
 spent:{tip:TIPS,body:[...FITS,...AMRAAM,['Sway',INNER]]}, // back without its bombs
 bare:{tip:[],body:[...FITS,['Sway',INNER]]}, // nothing hangs, but launchers and racks stay
}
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
  shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 storeSkin;varying vec3 storeAt;varying vec2 storeDirt;attribute vec2 uv1;')
   .replace('#include <begin_vertex>','#include <begin_vertex>\nstoreSkin=vec2(uv.x,1.-uv.y);storeAt=position;storeDirt=vec2(uv1.x,1.-uv1.y);') // glTF turns v over
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 storeSkin;varying vec3 storeAt;varying vec2 storeDirt;uniform sampler2D storeNoise;')
   .replace('#include <color_fragment>',`#include <color_fragment>
    float grime,bare;vec3 bump;{
     vec3 p=storeAt;float d=storeDirt.x;
     vec4 a=texture2D(storeNoise,p.xz*.9+p.y*.7),b=texture2D(storeNoise,p.xy*3.7+p.z*2.9),c=texture2D(storeNoise,p.zx*9.3+p.y*7.7),e=texture2D(storeNoise,p.xy*23.+p.z*19.);
     float broad=a.b-.5,fine=b.b-.5,grain=c.b-.5,dust=e.b-.5,painted=step(.78,d);
     grime=clamp((.24+.12*painted+broad*(1.9-.5*painted)+fine*(1.4-.4*painted)+grain*.35)*d,0.,.9);
     // Oil and deck dirt collect low on a cart, round axles and wheels.
     grime=max(grime,painted*(1.-smoothstep(.12,.34,p.y-20.02+fine*.16))*(.50+broad*.6+fine*.5)*step(19.,p.y));
     // Small chips anywhere on the paint, and bare metal along the edges.
     bare=painted*max(smoothstep(.27,.34,grain*.9+dust*.55+fine*.35),storeDirt.y*smoothstep(-.02,.14,fine*.7+grain*.8));
     float rust=painted*smoothstep(.10,.42,fine*.8+grain*.45+broad*.5);
     vec3 base=diffuseColor.rgb;float dark=1.-smoothstep(.02,.07,max(base.r,max(base.g,base.b)));
     base*=1.+(grain*.40+dust*.30+fine*.25)*d;
     // Dirt darkens paint. On rubber and black parts it is pale dust.
     base=mix(base,mix(base*.26+vec3(.012,.010,.007),vec3(.080,.076,.070),dark),grime*mix(.78,.75,dark));
     base=mix(base,vec3(.21,.125,.070),rust*.55);
     base=mix(base,mix(vec3(.070,.042,.026),vec3(.22,.21,.20),step(.5,storeDirt.y)*.7),bare*.85);
     diffuseColor.rgb=max(base,0.);
     bump=vec3(c.rg-.5,e.r-.5)*(.05+.16*d)+vec3(b.rg-.5,0.)*.06*d;
    }`)
   .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(storeSkin.x+grime*.18,.08,1.);')
   .replace('#include <metalnessmap_fragment>','float metalnessFactor=clamp(storeSkin.y*(1.-grime*.6)+bare*step(.5,storeDirt.y)*.5,0.,1.);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+bump);')
 }
 const M=new T.Matrix4(),place=(x,y,z,turn=0)=>new T.Matrix4().makeRotationX(turn).setPosition(x,y,z)
 const joined=(rows,far)=>rows.length?mergeGeometries(rows.map(([name,m])=>part[name+(far?'_Light':'')].clone().applyMatrix4(m))):null
 const lean=(p,side)=>{
  const X=new T.Vector3(1,-p.drop,p.toe*side).normalize(),Z=new T.Vector3().crossVectors(X,new T.Vector3(0,1,0)).normalize(),Y=new T.Vector3().crossVectors(Z,X)
  return new T.Matrix4().makeBasis(X,Y,Z).multiply(new T.Matrix4().makeRotationX(p.roll*side*D)).setPosition(p.x,p.y,p.z*side)
 }
 const both=rows=>rows.flatMap(([n,p])=>[-1,1].map(side=>[n,lean(p,side)]))
 const folded=s=>new T.Matrix4().makeRotationX(-s*FOLD).setPosition(0,HINGE[0],s*HINGE[1]).multiply(M.makeTranslation(0,-HINGE[0],-s*HINGE[1]))
 const mesh=(g,name)=>{const o=new T.Mesh(g,material);o.name=name;o.castShadow=o.receiveShadow=true;o.layers.set(DECK);return o}
 const many=(g,count)=>{const o=new T.InstancedMesh(g,material,count);o.count=0;o.frustumCulled=false;o.receiveShadow=true;o.layers.set(DECK);group.add(o);return o}
 const kits={}
 for(const [kind,load] of Object.entries(LOADS)){
  const body=both(load.body),tip=both(load.tip),up=tip.map(([n,m],i)=>[n,folded(i?1:-1).clone().multiply(m)])
  kits[kind]={near:many(joined([...body,...up]),34),far:many(joined([...body,...up],true),34),spread:many(joined([...body,...tip]),6),
   // For the rigged aircraft: one part on the airframe and one on each outer wing.
   parts:[['F18F',joined(body)],...[-1,1].map((s,i)=>['F18F_WingOuter_'+(s<0?'L':'R'),tip[i]?joined([[tip[i][0],new T.Matrix4().makeTranslation(0,-HINGE[0],-s*HINGE[1]).multiply(tip[i][1])]]):null])].filter(p=>p[1])}
  for(const o of [kits[kind].near,kits[kind].far,kits[kind].spread])o.name='Parked_'+kind
  kits[kind].near.castShadow=kits[kind].spread.castShadow=true
 }
 let mode='mixed'
 const given=new Map() // modex -> load, from apps/experience/arms.js
 const loadOf=modex=>{
  const k=given.get(modex)||still(modex)
  return mode==='none'?'bare':mode==='all'&&!armed(k)?'gbu12':k
 }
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
 // ---- carts. Those in RUNS go to the aircraft and come back, the others are one mesh.
 const matrix=(x,z,heading)=>new T.Matrix4().makeRotationY(heading).setPosition(x,places.deck,z),
  on=load=>[['Cart',new T.Matrix4()],...ON[load].map(([n,x,y,z])=>[n,place(x,y,z)])]
 const list=Object.entries(places.items).map(([id,c])=>({id,x:c.x,z:-c.y,heading:c.heading*D,home:{x:c.x,z:-c.y,heading:c.heading*D},load:c.load,full:true,to:null,by:null})),out=RUNS.map(([id])=>id)
 const base=list.filter(c=>!out.includes(c.id)).flatMap(c=>on(c.load).map(([n,m])=>[n,matrix(c.x,c.z,c.heading).multiply(m)]))
 for(const c of Object.values(places.tanks)){
  const m=matrix(c.x,-c.y,c.heading*D)
  base.push(['TankStand',m],['Tank',m.clone().multiply(place(0,.545,0))])
 }
 const carts=[mesh(joined(base),'Weapons_Carts'),mesh(joined(base,true),'Weapons_Carts_Light')]
 carts[1].visible=false
 group.add(...carts)
 const shapes={}
 for(const load of new Set(['empty',...list.filter(c=>out.includes(c.id)).map(c=>c.load)]))shapes[load]=[joined(on(load)),joined(on(load),true)]
 for(const c of list)if(out.includes(c.id)){
  c.mesh=mesh(shapes[c.load][0],'Weapons_Cart_'+c.id);c.mesh.position.set(c.x,places.deck,c.z);c.mesh.rotation.y=c.heading;c.near=true
  group.add(c.mesh)
 }
 // The same dark contact below the wheels as under the aircraft.
 const feet=shades(4*list.length),step=()=>feet.userData.show(list.map(c=>({type:'Cart',matrix:matrix(c.x,c.z,c.heading).setPosition(c.x,20,c.z)})))
 step()
 group.add(feet)
 function send(c,at,full){
  Object.assign(c,{x:at.x,z:at.z,heading:at.heading,full})
  c.mesh.position.set(c.x,places.deck,c.z);c.mesh.rotation.y=c.heading
  c.mesh.geometry=shapes[full?c.load:'empty'][c.near?0:1]
  step()
 }
 const middle=new T.Box3().setFromBufferAttribute(carts[0].geometry.attributes.position).getCenter(new T.Vector3())
 // ---- holdback bars: one lies behind the shuttle of every catapult, its deck end in the slot
 const LONG=1.49,BACK=1.40,bars=[]
 function rig(tracks){
  for(const {x,z,a} of tracks){
   // a: heading of the track. x, z: where the fitting on the nose gear stops.
   const o=mesh(part.Holdback,'Holdback_'+(bars.length+1)),foot=new T.Vector3(x-Math.cos(a)*BACK,places.deck+.026,z+Math.sin(a)*BACK)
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
  for(const c of list)if(c.mesh){
   const near=pixels/(2*Math.tan(cam.fov*D/2))/Math.max(1,c.mesh.position.distanceTo(eye))>(c.near?30:38)
   if(near!==c.near){c.near=near;c.mesh.geometry=shapes[c.full?c.load:'empty'][near?0:1]}
  }
 }
 return {group,park,hang,rig,hold,update,crafts,loadOf,carts:list,cart:id=>list.find(c=>c.id===id),send,bars,
  has:id=>given.get(id),give(id,kind){const old=loadOf(id);given.set(id,kind);return loadOf(id)!==old},refresh(){park();crafts.forEach(paint)},
  tanks:Object.entries(places.tanks).map(([id,c])=>({id,...c})),
  get mode(){return mode},set mode(v){mode=v;park();crafts.forEach(paint)},
  }
}
// The shuttles are plain steel in the ship file. Here: grease and soot low down, dull steel with
// scratches along the track, rust in the corners, and bright metal where the launch bar pulls.
export function shuttleWear(root,noise){
 for(let n=1;n<5;n++)root.getObjectByName('Shuttle_'+n)?.traverse(o=>{
  if(!o.isMesh)return
  const m=o.material.clone(),frame={value:new T.Matrix4()}
  o.updateMatrix();frame.value.copy(o.matrix);if(o.parent.name!=='Shuttle_'+n){o.parent.updateMatrix();frame.value.premultiply(o.parent.matrix)}
  m.name='Shuttle_Steel';m.userData.variant='shuttle'
  m.onBeforeCompile=shader=>{
   Object.assign(shader.uniforms,{shuttleFrame:frame,shuttleNoise:noise})
   shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 shuttleAt;uniform mat4 shuttleFrame;').replace('#include <begin_vertex>','#include <begin_vertex>\nshuttleAt=(shuttleFrame*vec4(position,1.)).xyz;')
   shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 shuttleAt;uniform sampler2D shuttleNoise;')
   .replace('#include <map_fragment>',`#include <map_fragment>
    float shuttleRough=0.;vec3 shuttleBump;{
     vec3 p=shuttleAt,n=abs(normalize(cross(dFdx(p),dFdy(p))));
     vec2 q=n.y>.6?p.xz:n.x>.6?p.zy:p.xy;
     vec4 a=texture2D(shuttleNoise,q*1.3+.37),b=texture2D(shuttleNoise,q*4.9+.11),c=texture2D(shuttleNoise,q*17.);
     float lines=texture2D(shuttleNoise,q*vec2(1.7,57.)).b-.5,broad=a.b-.5,fine=b.b-.5,grain=c.b-.5;
     float low=1.-smoothstep(.02,.17,p.y+fine*.12),top=smoothstep(.24,.33,p.y+fine*.06);
     float grease=clamp(low*.70+.05+broad*1.4+fine*1.0,0.,1.),rust=smoothstep(.10,.27,fine*.8+grain*.5+broad*.5)*(1.-top*.5);
     float shine=clamp(top*.55+smoothstep(.16,.40,lines*.7+fine*.5)*.40-grease*.5,0.,1.);
     vec3 steel=vec3(.30,.295,.285)*(1.+grain*.35+lines*.18+fine*.30);
     steel=mix(steel,vec3(.150,.068,.030)*(1.+grain),rust*.62);
     steel=mix(steel,vec3(.020,.018,.016),grease*.70);
     steel=mix(steel,vec3(.50,.49,.47),shine*.65);
     diffuseColor.rgb=steel;shuttleRough=.28*rust-.30*shine-.12*grease+.05;
     shuttleBump=vec3(c.rg-.5,b.r-.5)*.20+vec3(0.,lines*.05,0.);
    }`)
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\nroughnessFactor=clamp(roughnessFactor+shuttleRough,.22,1.);')
   .replace('#include <normal_fragment_maps>','#include <normal_fragment_maps>\nnormal=normalize(normal+shuttleBump);')
  }
  o.material=m
 })
}
