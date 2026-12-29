// The parts of the ship that stand still. Their share of a shadow map or a depth map is drawn
// once and kept, and only what moves is drawn on top of it. Everything starts as still. A part
// that turns or slides counts as moving from then on, with all that hangs on it.
export function still(root){
 const nodes=[],seen=[],moving=new Set()
 root.traverse(o=>nodes.push(o))
 const pose=o=>[...o.position.toArray(),...o.quaternion.toArray(),...o.scale.toArray()]
 let version=0,meshes=[]
 function sort(){
  meshes=[]
  const walk=o=>{if(moving.has(o))return;if(o.isMesh)meshes.push(o);for(const c of o.children)walk(c)}
  walk(root);version++
 }
 nodes.forEach((o,i)=>seen[i]={at:pose(o),visible:o.visible});sort()
 const same=(o,a)=>{const p=o.position,q=o.quaternion,s=o.scale
  return a[0]===p.x&&a[1]===p.y&&a[2]===p.z&&a[3]===q.x&&a[4]===q.y&&a[5]===q.z&&a[6]===q.w&&a[7]===s.x&&a[8]===s.y&&a[9]===s.z}
 return {
  root,
  get meshes(){return meshes},
  get moving(){return moving.size},
  // A new number says that the kept picture is out of date.
  check(){
   let changed=false
   nodes.forEach((o,i)=>{
    const was=seen[i]
    if(!moving.has(o)&&!same(o,was.at)){moving.add(o);changed=true}
    if(o.visible!==was.visible){was.visible=o.visible;changed=true}
   })
   if(changed)sort()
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
