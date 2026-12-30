import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {DECK} from './layers.js'
// The bodies of the ship's lamps: steel, glass, and the light they throw on the deck.
// Until round I65 a lamp was only a glow in the air. Places, brackets and the lifts that
// carry a lamp come from Ford/Data/Lights.json, see Source/D/light_places.mjs.
// Sizes and shapes are estimates after common deck lights. Metres.
const UP=new T.Vector3(0,1,0),AHEAD=new T.Vector3(1,0,0)
const STEEL=[.30,.32,.33],DARK=[.055,.06,.065],WORN=[.17,.175,.18]
// Every vertex knows its paint and whether it is glass. ball: 1 in the middle of a lens, 0 at its rim.
export function part(g,paint,glass=0,ball=null){
 g=g.index?g.toNonIndexed():g;g.deleteAttribute('uv')
 const n=g.attributes.position.count,c=new Float32Array(n*3),k=new Float32Array(n*2)
 for(let i=0;i<n;i++){c.set(paint,i*3);k[i*2]=glass;k[i*2+1]=ball?ball(g.attributes.position,i):1}
 g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('glass',new T.BufferAttribute(k,2))
 return g
}
export const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z)
const turned=(rows,n=20)=>new T.LatheGeometry(rows.map(p=>new T.Vector2(...p)),n)
const rod=(r,h,n=8)=>new T.CylinderGeometry(r,r,h,n)
const rim=(across)=>(p,i)=>1-Math.min(1,across(p,i))
// A lamp let into the deck: a low steel dish with six bolts. One kind looks aft through a
// slot, the other shines to all sides.
function flush(aft){
 const list=[
  part(turned([[.175,-.03],[.175,.006],[.160,.013],[.126,.015]]),WORN),
  part(turned([[.126,.015],[.108,.036],[.070,.045],[0,.046]]),STEEL),
 ]
 for(let i=0;i<6;i++){const a=(i+.5)*Math.PI/3;list.push(part(rod(.011,.012,6).translate(Math.cos(a)*.145,.018,Math.sin(a)*.145),DARK))}
 if(aft)list.push(
  part(box(.075,.040,.150,.098,.026,0),STEEL),part(box(.030,.006,.150,.148,.043,0),STEEL),
  part(new T.PlaneGeometry(.122,.026).rotateY(Math.PI/2).translate(.1365,.026,0),[.5,.5,.5],1,rim((p,i)=>Math.abs(p.getZ(i))/.10)))
 else list.push(part(turned([[.062,.040],[.056,.062],[.034,.078],[0,.083]],16),[.4,.4,.4],1),part(turned([[.074,.040],[.074,.052],[.062,.054]],16),DARK))
 return mergeGeometries(list)
}
// The low lamp of the deck edge: glass under a cap, with two bars to guard it.
function low(){
 const list=[part(turned([[.095,-.03],[.095,.012],[.050,.020],[.044,.062]],16),WORN),
  part(turned([[.046,.062],[.052,.085],[.052,.125],[.044,.140]],16),[.4,.4,.45],1),
  part(turned([[.060,.140],[.060,.152],[.030,.164],[0,.166]],16),STEEL)]
 for(const a of [0,Math.PI/2])list.push(part(new T.TorusGeometry(.078,.007,5,14,Math.PI).scale(1,1.02,1).translate(0,.094,0).rotateY(a+.6),STEEL))
 for(let i=0;i<4;i++){const a=i*Math.PI/2+.6;list.push(part(rod(.007,.085,5).translate(Math.cos(a)*.078,.052,-Math.sin(a)*.078),STEEL))}
 return mergeGeometries(list)
}
// A round lamp in a housing, looking along +X. visor: a half tube against stray light.
export function can(r=.085,long=.17,visor=.09,n=18){
 const along=g=>g.rotateZ(-Math.PI/2)
 const list=[
  part(along(turned([[0,-long],[r*.55,-long],[r*.92,-long*.72],[r,-long*.6],[r,-.012],[r*1.12,-.010],[r*1.12,.012],[r*.86,.012]],n)),STEEL),
  part(along(turned([[r*.86,.004],[r*.7,.016],[r*.4,.026],[0,.030]],n)),[.4,.4,.4],1,rim((p,i)=>Math.hypot(p.getY(i),p.getZ(i))/(r*.86)))]
 if(visor)for(const [q,paint] of [[1.10,STEEL],[1.04,DARK]]){
  const g=new T.CylinderGeometry(r*q,r*q,visor,n,1,true,0,Math.PI).rotateZ(-Math.PI/2).rotateX(-Math.PI/2)
  g.computeBoundingBox();if(g.boundingBox.min.y<-.01)g.rotateX(Math.PI)
  list.push(part(g.translate(visor/2+.01,0,0),paint))
 }
 return mergeGeometries(list)
}
// Lamps burn by the switches of shiplights.js: level holds one value for each group.
export function fittings({model,table,tints,uniforms}){
 const group=new T.Group(),M=new T.Matrix4(),q=new T.Quaternion(),side=new T.Quaternion(),one=new T.Vector3(1,1,1),aft=new T.Vector3(-1,0,0)
 group.name='LampFittings'
 const metal=new T.MeshStandardMaterial({name:'Lamp_Steel',vertexColors:true,roughness:.62,metalness:.25,side:T.DoubleSide})
 // The glass is dark until it burns. It shines most to where the lamp looks.
 metal.onBeforeCompile=s=>{
  s.uniforms.lampLevel=uniforms.level;s.uniforms.lampTime=uniforms.time
  s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
   attribute vec2 glass;attribute vec3 tint;attribute vec4 lamp;attribute vec4 aim;varying vec2 vGlass;varying vec3 vBurn;
   uniform float lampLevel[${table.groups.length}],lampTime;${FLASH}`)
  .replace('#include <project_vertex>',`#include <project_vertex>
   vGlass=glass;
   {vec4 mid=modelMatrix*instanceMatrix*vec4(0.,.03,0.,1.);
    float seen=smoothstep(lamp.y-lamp.z*.25,lamp.y+lamp.z*.75,dot(normalize(cameraPosition-mid.xyz),normalize(mat3(modelMatrix)*aim.xyz)));
    vBurn=tint*lampLevel[int(lamp.x+.5)]*lampFlash(aim.w,lampTime)*(.14+.86*seen);}`)
  s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
   varying vec2 vGlass;varying vec3 vBurn;`)
  .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
   if(vGlass.x>.5){roughnessFactor=.12;metalnessFactor=0.;
    float core=smoothstep(0.,1.,vGlass.y);totalEmissiveRadiance+=vBurn*(.35+1.25*core*core)*(1.-.62*step(vBurn.r*4.,vBurn.b))+dot(vBurn,vec3(.34,.30,.04))*core*core*.45;}`)
 }
 metal.customProgramCacheKey=()=>'lamp steel'
 const lifts={},rows={flush:[],aft:[],edge:[],can:[],bar:[]}
 table.groups.forEach((g,k)=>g.lights.forEach((p,i)=>{
  if(!['flush','edge','bracket','ladder'].includes(g.fit))return
  const {dir,arc,soft,turn}=tints.at(k,i),row={g,k,i,p,dir,trait:[k,arc,soft,0],aim:[...dir.toArray(),turn],tint:tints.at(k,i).tint,up:new T.Vector3(...g.up?.[i]||[0,1,0]),ride:g.rides?.[i]}
  if(row.ride){const node=model.getObjectByName(row.ride);if(node)lifts[row.ride]={node,rest:node.position.y,dy:0}}
  const kind=g.fit==='flush'?(g.facing?'aft':'flush'):g.fit==='edge'?'edge':'can'
  rows[kind].push(row)
  if(g.fit==='bracket')rows.bar.push(row)
 }))
 function mesh(geometry,list,place){
  const m=new T.InstancedMesh(geometry,metal,list.length),flat=(f,n)=>new T.InstancedBufferAttribute(new Float32Array(list.flatMap(f)),n)
  geometry.setAttribute('tint',flat(r=>r.tint,3));geometry.setAttribute('lamp',flat(r=>r.trait,4));geometry.setAttribute('aim',flat(r=>r.aim,4))
  list.forEach((r,i)=>m.setMatrixAt(i,place(r)))
  m.computeBoundingSphere();m.receiveShadow=true;m.layers.set(DECK);group.add(m)
  return m
 }
 const lie=(r,drop)=>{
  // Turned about the normal of the deck, so that a slot looks aft along the landing line.
  const f=r.g.facing?r.dir.clone():aft.clone(),n=r.up,x=f.addScaledVector(n,-f.dot(n)).normalize(),z=new T.Vector3().crossVectors(x,n)
  return M.makeBasis(x,n,z).setPosition(r.p[0]-n.x*drop,r.p[1]-n.y*drop,r.p[2]-n.z*drop).clone()
 }
 const built={aft:mesh(flush(true),rows.aft,r=>lie(r,.03)),flush:mesh(flush(false),rows.flush,r=>lie(r,.03)),edge:mesh(low(),rows.edge,r=>lie(r,.12))}
 // Lamps in housings look where the table says, those without a direction down or outwards.
 const looks=r=>r.g.facing&&r.g.facing!=='own'||r.g.between?r.dir.clone():r.g.id==='mast_red'?new T.Vector3(1,-.4,0).normalize():new T.Vector3(.35,-1,0).normalize()
 mesh(can(),rows.can,r=>new T.Matrix4().compose(new T.Vector3(...r.p),q.setFromUnitVectors(AHEAD,looks(r)).clone(),one))
 // The bracket: a pipe and a round plate where it meets the ship.
 const pipe=mergeGeometries([part(rod(.022,1,8).translate(0,.5,0),STEEL)]),plate=mergeGeometries([part(rod(.085,.02,14),STEEL)])
 const reach=r=>new T.Vector3(...r.p).sub(new T.Vector3(...r.g.feet[r.i]))
 mesh(pipe,rows.bar,r=>{const d=reach(r),l=Math.max(d.length(),.01);return new T.Matrix4().compose(new T.Vector3(...r.g.feet[r.i]),side.setFromUnitVectors(UP,d.divideScalar(l)).clone(),new T.Vector3(1,l,1))})
 mesh(plate,rows.bar,r=>{const d=reach(r);return new T.Matrix4().compose(new T.Vector3(...r.g.feet[r.i]),side.setFromUnitVectors(UP,d.length()>.005?d.normalize():UP).clone(),one)})
 // The drop line hangs on a steel ladder in front of the stern opening, tied to the ship above and below.
 {
  const drop=table.groups.find(g=>g.id==='drop_line').lights,[x,,z]=drop[0],top=17.92,foot=7.2,h=top-foot,list=[]
  for(const s of [-1,1])list.push(part(box(.07,h,.05,x+.16,foot+h/2,z+s*.17),STEEL))
  for(let y=foot+.35;y<top;y+=.5)list.push(part(new T.CylinderGeometry(.014,.014,.34,6).rotateX(Math.PI/2).translate(x+.16,y,z),STEEL))
  for(const [y,to] of [[17.2,3.86],[16.3,3.86],[7.42,3.86]])for(const s of [-1,1])list.push(part(box(to-x-.16,.05,.05,(to+x+.16)/2,y,z+s*.17),STEEL))
  // The dark board behind each lamp keeps its light off the hangar bay.
  for(const [,y] of drop)list.push(part(box(.012,.34,.40,x+.115,y,z),DARK))
  const g=mergeGeometries(list)
  for(const [name,size] of [['tint',3],['lamp',4],['aim',4]])g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(size),size))
  const m=new T.InstancedMesh(g,metal,1);m.setMatrixAt(0,new T.Matrix4());m.computeBoundingSphere();m.receiveShadow=true;m.layers.set(DECK);m.name='DropLadder';group.add(m)
 }
 model.add(group)
 // A lamp on a lift goes down with it.
 const riders=rows.edge.map((r,i)=>[r,i]).filter(([r])=>lifts[r.ride])
 function ride(move){
  let moved=false
  for(const l of Object.values(lifts)){const dy=l.node.position.y-l.rest;if(Math.abs(dy-l.dy)>1e-4){l.dy=dy;moved=true}}
  if(!moved)return
  for(const [r,i] of riders){built.edge.getMatrixAt(i,M);M.elements[13]=r.p[1]-r.up.y*.12+lifts[r.ride].dy;built.edge.setMatrixAt(i,M);move(r.k,r.i,lifts[r.ride].dy)}
  built.edge.instanceMatrix.needsUpdate=true;built.edge.computeBoundingSphere()
 }
 return {group,ride,count:Object.fromEntries(Object.entries(rows).map(([k,v])=>[k,v.length]))}
}
// The center line shows a steady glow and one bright spot that runs forward.
export const FLASH=`float lampFlash(float turn,float time){if(turn<-.5)return 1.;float a=mod(time*1.1,1.6)*17.-turn;return .42+1.5*exp(-a*a*1.4);}`
