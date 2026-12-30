import {Matrix4} from 'three'
// The parts of the ship that stand still. Their share of a shadow map or a depth map is drawn
// once and kept, and only what moves is drawn on top of it. Everything starts as still. A part
// that turns or slides counts as moving from then on, with all that hangs on it.
// loose: groups with what is parked on the ship: aircraft, tractors, weapons, carts. Such a mesh joins
// the kept share once it has not changed for some pictures, and leaves it when something in it moves.
const CALM=6
export function still(root,loose=[]){
 const nodes=[],seen=[],moving=new Set()
 root.traverse(o=>nodes.push(o))
 const pose=o=>[...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()]
 let version=0,meshes=[],settled=[]
 const parked=new Map(),home=root.parent,local=new Matrix4()
 function sort(){
  meshes=[]
  const walk=o=>{if(moving.has(o))return;if(o.isMesh)meshes.push(o);for(const c of o.children)walk(c)}
  walk(root);meshes.push(...settled);version++
 }
 // Place in the frame of the ship. The same numbers in give the same numbers out, so they can be compared.
 function frame(o){
  local.copy(o.matrix)
  for(let p=o.parent;p&&p!==home;p=p.parent)local.premultiply(p.matrix)
  return local.elements
 }
 const shown=o=>{for(;o&&o!==home;o=o.parent)if(!o.visible)return false;return true}
 const equal=(a,b,n)=>{for(let i=0;i<n;i++)if(a[i]!==b[i])return false;return true}
 // Returns true if the kept share has to be drawn again.
 function park(){
  const now=[]
  for(const group of loose)group.traverse(o=>{
   if(!o.isMesh||!o.castShadow||o.isSkinnedMesh||o.userData.moves)return
   const many=o.isInstancedMesh,count=many?o.count:1
   let k=parked.get(o)
   if(!k)parked.set(o,k={calm:0,count:-1,read:-1,frame:new Float64Array(16),all:null})
   const at=frame(o),on=shown(o)&&count>0
   let same=k.count===count&&k.on===on&&k.geometry===o.geometry&&equal(k.frame,at,16)
   if(many&&k.read!==o.instanceMatrix.version){
    const a=o.instanceMatrix.array,n=count*16
    if(same&&!equal(k.all,a,n))same=false
    if(!same){if(!k.all||k.all.length<a.length)k.all=new Float32Array(a.length);k.all.set(a)}
    k.read=o.instanceMatrix.version
   }
   if(same)k.calm++
   else{k.calm=0;k.count=count;k.on=on;k.geometry=o.geometry;k.frame.set(at)}
   if(on&&k.calm>=CALM)now.push(o)
  })
  if(now.length===settled.length&&now.every((o,i)=>o===settled[i]))return false
  settled=now
  return true
 }
 nodes.forEach((o,i)=>seen[i]={at:pose(o),visible:o.visible});sort()
 const same=(o,a)=>{const p=o.position,q=o.quaternion,s=o.scale
  return a[0]===p.x&&a[1]===p.y&&a[2]===p.z&&a[3]===q.x&&a[4]===q.y&&a[5]===q.z&&a[6]===q.w&&a[7]===s.x&&a[8]===s.y&&a[9]===s.z}
 return {
  root,
  get meshes(){return meshes},
  get moving(){return moving.size},
  get parked(){return settled},
  // Call it while everything that casts a shadow is visible.
  // A new number says that the kept picture is out of date.
  check(){
   let changed=false
   nodes.forEach((o,i)=>{
    const was=seen[i]
    if(!moving.has(o)&&!same(o,was.at)){moving.add(o);changed=true}
    if(o.visible!==was.visible){was.visible=o.visible;changed=true}
   })
   if(park()||changed)sort()
   return version
  }
 }
}
// Copies the colors and the depth of one render target to another of the same size.
export function copyTarget(renderer,from,to){
 const gl=renderer.getContext(),buffer=t=>{renderer.initRenderTarget(t);return renderer.properties.get(t).__webglFramebuffer}
 const source=buffer(from),goal=buffer(to),before=renderer.getRenderTarget()
 renderer.setRenderTarget(to)
 // Past the cache of three.js, which does not follow the reading side. It ends as it began.
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,source)
 gl.blitFramebuffer(0,0,from.width,from.height,0,0,to.width,to.height,gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT,gl.NEAREST)
 gl.bindFramebuffer(gl.READ_FRAMEBUFFER,goal)
 renderer.setRenderTarget(before)
}
