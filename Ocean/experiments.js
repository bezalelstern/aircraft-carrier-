// The benchmark takes one part of the picture away, or changes it, and puts it back.
// without(part) returns the function that puts it back.
import * as T from 'three'

export function experiments({renderer,scene,ship,sun,sea,shadows,fleet,squad}){
 const meshes=(root,test=()=>true)=>{const found=[];root.traverse(o=>{if((o.isMesh||o.isPoints||o.isLine)&&test(o))found.push(o)});return found}
 // No camera looks at a layer mask of zero, whatever else shows or hides the object.
 const hide=objects=>{const masks=objects.map(o=>o.layers.mask);for(const o of objects)o.layers.disableAll();return()=>objects.forEach((o,i)=>o.layers.mask=masks[i])}
 const skies=()=>scene.children.filter(o=>o.userData.sky).flatMap(o=>meshes(o))
 const sailing=o=>{for(;o;o=o.parent)if(o===fleet.group||o===squad.group)return true;return false}
 const materials=()=>new Set(meshes(scene).flatMap(o=>o.material))
 const recompile=()=>{for(const m of materials())m.needsUpdate=true}
 // One plain material in place of each of the ship's and aircraft's.
 function plain(Material){
  const made=new Map(),swapped=meshes(ship,o=>o.isMesh).map(o=>[o,o.material])
  const swap=m=>{if(m.transparent||m.isShaderMaterial)return m;if(!made.has(m))made.set(m,new Material({color:m.color??0x777777,side:m.side}));return made.get(m)}
  for(const [o,m] of swapped)o.material=Array.isArray(m)?m.map(swap):swap(m)
  return()=>{for(const [o,m] of swapped)o.material=m;for(const m of made.values())m.dispose()}
 }
 function filtering(level){
  const maps=new Set()
  for(const m of materials())for(const v of Object.values(m))if(v?.isTexture&&v.anisotropy>level)maps.add(v)
  const before=[...maps].map(v=>[v,v.anisotropy])
  for(const v of maps){v.anisotropy=level;v.needsUpdate=true}
  return()=>{for(const [v,a] of before){v.anisotropy=a;v.needsUpdate=true}}
 }
 function mirror(){
  sea.mirrorOff(true)?.(renderer)
  return()=>sea.mirrorOff(false)
 }
 return {
  mirror,
  shadows(){sun.castShadow=false;sea.uniforms.castOn.value=0;return()=>{sun.castShadow=true;shadows.redraw()}},
  hardShadows(){const type=renderer.shadowMap.type;renderer.shadowMap.type=T.BasicShadowMap;recompile();shadows.redraw();return()=>{renderer.shadowMap.type=type;recompile();shadows.redraw()}},
  environment(){const env=scene.environment;scene.environment=null;return()=>{scene.environment=env}},
  filtering:()=>filtering(1),
  sea:()=>hide([sea.water,sea.mark]),
  sky:()=>hide(skies()),
  ship:()=>hide(meshes(ship,o=>!sailing(o)&&o!==sea.water&&o!==sea.mark)),
  aircraft:()=>hide([...meshes(fleet.group),...meshes(squad.group)]),
  lambert:()=>plain(T.MeshLambertMaterial),
  flat:()=>plain(T.MeshBasicMaterial),
 }
}
