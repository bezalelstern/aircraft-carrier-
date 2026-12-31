// Based on feature/preload (26f373b).
// Everything the graphics card needs, made ready behind the pictures of the loading screen: shaders,
// textures, then the shapes of what is still hidden (flames, steam, the aircraft that fly). It goes in
// small steps and waits for the card after each, so that the pictures keep moving. Leave the rest to normal rendering on a slow device.
const rest=ms=>new Promise(r=>setTimeout(r,ms))
const drawn=o=>o.isMesh||o.isPoints||o.isLine||o.isSprite
const list=m=>Array.isArray(m)?m:m?[m]:[]

export async function prepare({renderer,scene,cam,begin,draw,more=[],report=()=>{}}){
 const gl=renderer.getContext(),times={shaders:0,textures:0,shapes:0,total:0},from=performance.now()
 const expired=()=>performance.now()-from>8000 || gl.isContextLost()
 const settled=async()=>{
  const sync=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0);gl.flush()
  if(!sync)return rest(4)
  while(!expired()){await rest(4);const s=gl.clientWaitSync(sync,0,0);if(s!==gl.TIMEOUT_EXPIRED)break}
  gl.deleteSync(sync)
 }
 // One object for every material and kind of geometry. Hidden objects count, too.
 const jobs=new Map(),pictures=new Set()
 const picture=t=>{if(t?.isTexture&&!t.isRenderTargetTexture&&t.version>0&&!t.isCubeTexture)pictures.add(t)}
 scene.traverse(o=>{
  if(!drawn(o))return
  const g=o.geometry,kind=[o.isInstancedMesh,!!o.instanceColor,o.isSkinnedMesh,o.receiveShadow,...Object.keys(g?.attributes||{}).sort(),...Object.keys(g?.morphAttributes||{})].join()
  for(const m of list(o.material)){
   const key=m.uuid+kind
   if(!jobs.has(key))jobs.set(key,o)
   for(const v of Object.values(m))picture(v)
   for(const u of Object.values(m.uniforms||{}))for(const v of Array.isArray(u?.value)?u.value:[u?.value])picture(v)
  }
 })
 const objects=[...new Set(jobs.values())],steps=objects.length+pictures.size*2
 let done=0
 const tell=n=>report((done+=n)/steps*.9)

 let at=performance.now()
 for(let i=0;i<objects.length&&!expired();i+=4){
  const some=objects.slice(i,i+4)
  // begin() sets the picture that the scene is drawn into: the shaders depend on it
  begin()
  const made=renderer.compile({traverse:f=>some.forEach(f),traverseVisible(){}},cam,scene)
  renderer.setRenderTarget(null)
  // With KHR_parallel_shader_compile the driver works beside the page
  while(!expired()&&[...made].some(m=>renderer.properties.get(m).currentProgram?.isReady?.()===false))await rest(6)
  // Do not queue all the compile work ahead of the next video frame.
  await settled()
  tell(some.length)
 }
 times.shaders=performance.now()-at;at=performance.now()

 for(const t of pictures){
  if(expired())break
  try{renderer.initTexture(t)}catch(e){console.warn('texture',e)}
  await settled();tell(2)
 }
 times.textures=performance.now()-at;at=performance.now()

 // Show what is hidden, a few parts at a time, for one drawing that nobody sees
 const hidden=[]
 scene.traverse(o=>{if(!o.visible)hidden.push(o)})
 const size=Math.max(1,Math.ceil(hidden.length/8))
 for(let i=0;i<Math.max(1,hidden.length)&&!expired();i+=size){
  const back=[]
  const set=(o,k,v)=>{if(o[k]!==v){back.push([o,k,o[k]]);o[k]=v}}
  for(const o of hidden.slice(i,i+size)){
   for(let p=o;p&&p!==scene;p=p.parent)set(p,'visible',true)
   o.traverse(q=>{if(drawn(q))set(q,'frustumCulled',false)})
  }
  try{draw()}finally{for(const [o,k,v] of back.reverse())o[k]=v}
  await settled();report(.9+.1*Math.min(1,(i+size)/Math.max(1,hidden.length)))
 }
 for(const f of more){if(expired())break;f();renderer.setRenderTarget(null);await settled()}
 times.shapes=performance.now()-at;times.total=performance.now()-from
 return {...times,limited:expired(),objects:objects.length,pictures:pictures.size,hidden:hidden.length}
}
