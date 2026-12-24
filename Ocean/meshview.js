import * as T from 'three'
// Draws only the triangle edges of the models, as they are stored in the web
// files. Sea, sky, spray and lights are left out. By default a first pass hides
// the edges behind a surface; "see-through" shows all of them.
export function meshView(renderer,scene){
 const paper=new T.Color(0x06121c)
 const fill=new T.MeshBasicMaterial({color:paper,side:T.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,toneMapped:false,fog:false})
 const wire=new T.MeshBasicMaterial({color:0x8fe6ff,wireframe:true,transparent:true,opacity:.3,depthWrite:false,side:T.DoubleSide,toneMapped:false,fog:false})
 const effect=o=>o.isPoints||o.isLine||o.isSprite||o.isMesh&&(o.isShade||[o.material].flat().some(m=>m.isShaderMaterial||m.blending===T.AdditiveBlending))
 const view={on:false,through:false}
 view.render=cam=>{
  const hidden=[],{background,fog}=scene,clear=renderer.autoClear
  // Fainter from far off and through surfaces, where many lines share a pixel.
  wire.opacity=T.MathUtils.clamp(22/cam.position.length(),.07,.45)*(view.through?.4:1)
  scene.traverseVisible(o=>{if(effect(o)){o.visible=false;hidden.push(o)}})
  scene.background=paper;scene.fog=null
  if(!view.through){scene.overrideMaterial=fill;renderer.render(scene,cam);renderer.autoClear=false;scene.background=null}
  scene.overrideMaterial=wire;renderer.render(scene,cam)
  scene.overrideMaterial=null;scene.background=background;scene.fog=fog;renderer.autoClear=clear
  for(const o of hidden)o.visible=true
 }
 return view
}
