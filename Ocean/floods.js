import * as T from 'three'
import {copyTarget} from './still.js'
import {whileCasting} from './caster.js'
// Light that the ship's lamps throw on the ship, her aircraft and tractors.
// It is worked out in ship coordinates, so it stays put while she moves. Every
// lit material gets the same few beams through its own shading model. Two depth
// maps, forward and to port, give the long shadows of parked aircraft. They are
// drawn again only when the deck changes. The still parts of the ship are drawn once and kept.
const SIZE=2048,FAR=400
export function floods({renderer,scene,ship,model,table,COLOR,parts,before,after}){
 const rows=table.floods,N=rows.length,v=a=>new T.Vector3(...a)
 const eyes=[{at:[89.2,41.6,29],to:[150,2,24]},{at:[82.4,38.4,18.6],to:[84,6,-26]}].map(e=>{
  const cam=new T.PerspectiveCamera(122,1,1.6,FAR);cam.matrixAutoUpdate=false
  const local=new T.Matrix4().lookAt(v(e.at),v(e.to),new T.Vector3(0,1,0)).setPosition(...e.at)
  cam.layers.enableAll()
  const map=new T.WebGLRenderTarget(SIZE,SIZE,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false})
  return {at:v(e.at),cam,local,map,view:new T.Matrix4().multiplyMatrices(cam.projectionMatrix,local.clone().invert())}
 })
 const strength=rows.map(()=>0)
 const uniforms={
  beamOn:{value:0},beamAt:{value:rows.map(r=>new T.Vector4(...r.at,r.reach))},
  beamAim:{value:rows.map(r=>{const d=v(r.aim).sub(v(r.at)).normalize();return new T.Vector4(d.x,d.y,d.z,r.shadow??-1)})},
  beamCone:{value:rows.map(r=>new T.Vector2(...r.cone))},beamColor:{value:rows.map(()=>new T.Vector3())},
  beamMap0:{value:eyes[0].map.texture},beamMap1:{value:eyes[1].map.texture},
  beamView:{value:eyes.map(e=>e.view)},beamEye:{value:eyes.map(e=>e.at)},
  intoModel:{value:new T.Matrix4()},outOfModel:{value:new T.Matrix4()},
  hangarGlow:{value:new T.Vector3()},roomGlow:{value:0},lampGlow:{value:new T.Vector4()},ballGlow:{value:new T.Vector3()},datumGlow:{value:0}
 }
 const head=`varying vec3 beamSpot;uniform float beamOn;uniform vec4 beamAt[${N}],beamAim[${N}];uniform vec2 beamCone[${N}];uniform vec3 beamColor[${N}],beamEye[2],hangarGlow;uniform float roomGlow;
  uniform mat4 beamView[2],outOfModel;uniform sampler2D beamMap0,beamMap1;uniform vec4 lampGlow;uniform vec3 ballGlow;uniform float datumGlow;
  float beamHit(sampler2D map,mat4 look,vec3 eye,vec3 p,float slope){
   vec4 q=look*vec4(p,1.);
   if(q.w<1.6)return 1.;
   vec2 uv=q.xy/q.w*.5+.5;
   if(min(uv.x,uv.y)<.002||max(uv.x,uv.y)>.998)return 1.;
   float far=length(p-eye),bias=.22+far*.0026/max(slope,.13),lit=0.;
   for(int i=0;i<4;i++){
    vec2 o=vec2(float(i%2)-.5,float(i/2)-.5)*1.5/${SIZE}.;
    lit+=step(far-bias,unpackRGBAToDepth(textureLod(map,uv+o,0.))*${FAR}.);
   }
   return lit*.25;
  }`
 const body=`
  if(beamOn>0.){
   mat3 beamTurn=mat3(viewMatrix)*mat3(outOfModel);
   IncidentLight beam;beam.visible=true;
   vec3 upright=normalize(geometryNormal*beamTurn);
   // The two depth maps are read for the first beam that needs them, and only if it arrives.
   vec2 open=vec2(-1.);
   for(int i=0;i<${N};i++){
    vec3 d=beamAt[i].xyz-beamSpot;float far=length(d),reach=beamAt[i].w;
    if(far>=reach)continue;
    d/=far;
    float k=smoothstep(beamCone[i].x,beamCone[i].y,-dot(d,beamAim[i].xyz)),e=far/reach;
    k*=(1.-e*e*e*e)/(1.+13.*e*e);
    if(k<.0005)continue;
    beam.direction=normalize(beamTurn*d);
    // A side that faces away gets nothing from it.
    if(dot(geometryNormal,beam.direction)<=0.)continue;
    if(beamAim[i].w>-.5){
     if(beamAim[i].w<.5){
      if(open.x<0.)open.x=beamHit(beamMap0,beamView[0],beamEye[0],beamSpot,dot(upright,normalize(beamEye[0]-beamSpot)));
      k*=open.x;
     }else{
      if(open.y<0.)open.y=beamHit(beamMap1,beamView[1],beamEye[1],beamSpot,dot(upright,normalize(beamEye[1]-beamSpot)));
      k*=open.y;
     }
     if(k<.0005)continue;
    }
    beam.color=beamColor[i]*k;
    #ifdef FORD_AIRCRAFT
     // Finite floodlights make wider highlights than a mathematical point.
     // Reuse the cone, circuit level and shadow visibility already in beam.color.
     if(flightNight>0.){
      vec3 reflected=reflect(-geometryViewDir,geometryNormal);
      float axis=clamp(dot(reflected,beam.direction),0.,1.);
      float face=max(0.,dot(geometryNormal,beam.direction));
      #ifdef FORD_CANOPY
       float lobe=exterior*(.085*pow(axis,90.)+.78*pow(axis,680.));
      #else
       float gloss=1.-clamp(material.roughness,0.,1.);
       float lobe=(.025+.10*gloss)*pow(axis,12.+72.*gloss);
      #endif
      reflectedLight.directSpecular+=beam.color*(lobe*face*flightNight);
     }
    #endif
    RE_Direct(beam,geometryPosition,geometryNormal,geometryViewDir,geometryClearcoatNormal,material,reflectedLight);
   }
  }`
 // The hangar, ship rounds F04 and F05. Its own lamps light it, and the sky only near the three openings.
 // The numbers are those of Source/D/f05.py: 40 to 222 m along, 13.75 m to each side.
 const hangar=`
  if(beamSpot.y<17.45&&beamSpot.y>9.2&&abs(beamSpot.z)<23.&&beamSpot.x>39.&&beamSpot.x<223.){
   float side=beamSpot.z>0.?min(abs(beamSpot.x-104.),abs(beamSpot.x-179.7)):abs(beamSpot.x-61.);
   // 1 inside, 0 outside the openings. The light of the sky fades over some metres.
   float deep=13.-abs(beamSpot.z),room=smoothstep(-7.5,-1.,deep)*(1.-(1.-smoothstep(9.,11.5,side))*(1.-smoothstep(-6.,-.5,deep)));
   float sky=(1.-smoothstep(4.,15.,side))*(1.-smoothstep(-3.,17.,deep));
   if(abs(beamSpot.z)>14.05)room*=1.-smoothstep(9.4,9.6,side);
   vec3 up=normalize(geometryNormal*(mat3(viewMatrix)*mat3(outOfModel)));
   float keep=mix(1.,.05+.5*sky,room);
   reflectedLight.indirectDiffuse*=keep;reflectedLight.indirectSpecular*=keep;reflectedLight.directDiffuse*=mix(1.,sky,room);reflectedLight.directSpecular*=mix(1.,sky,room);
   // Four rows of lamps under the overhead, one lamp in 4.8 m.
   float lamp=0.;
   for(int i=0;i<4;i++){
    vec3 d=vec3((fract((beamSpot.x-42.4)/4.8+.5)-.5)*4.8,16.8-beamSpot.y,(float(i)*7.33-11.)-beamSpot.z);
    float far=dot(d,d)+1.4;lamp+=max(0.,dot(up,vec3(-d.x,d.y,d.z))*step(0.,d.y))/sqrt(far)*d.y/far;
   }
   float edge=.62+.38*smoothstep(0.,1.6,13.75-abs(beamSpot.z)),high=smoothstep(17.4,15.6,beamSpot.y);
   float e=(.38+.18*up.y*high+min(lamp,1.6)*1.45)*edge;
   reflectedLight.indirectDiffuse+=hangarGlow*e*room*BRDF_Lambert(material.diffuseColor);
  }`
 // Lit glass, found by its place on the ship. x: 1 inside the box, else 0.
 const inside='float within(vec3 a,vec3 b){vec3 s=step(a,beamSpot)*step(beamSpot,b);return s.x*s.y*s.z;}'+
  'float dirt(vec2 p){vec2 i=floor(p),f=fract(p);f*=f*(3.-2.*f);vec4 h=fract(sin(vec4(dot(i,vec2(12.7,31.1)),dot(i+vec2(1,0),vec2(12.7,31.1)),dot(i+vec2(0,1),vec2(12.7,31.1)),dot(i+vec2(1,1),vec2(12.7,31.1))))*4375.5);return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}'
 const glow={
  // Windows of the island. Flight control glows a faint violet, as in photos of the ship, but
  // much weaker. The other rooms are a dim yellow, each a little different. Set by eye.
  Glass:`float tower=within(vec3(77.,36.2,19.2),vec3(87.7,38.2,28.2)),room=within(vec3(60.,20.8,17.),vec3(93.,42.,42.))*(1.-tower);
   vec3 which=floor(beamSpot/vec3(3.1,2.6,3.1));float lived=.45+.55*fract(sin(dot(which,vec3(12.9,78.2,37.7)))*4375.);
   totalEmissiveRadiance+=roomGlow*(tower*vec3(.024,.019,.062)+room*lived*(.8+.2*sin(beamSpot.y*2.7+beamSpot.x*.9+beamSpot.z*1.1))*vec3(.125,.062,.014));`,
  // Wear of the hangar, round I33. Set by eye, no photo was traced.
  // Walls: grime near the deck, rust that runs down, chipped paint where goods hit them.
  Hangar_Cream:`{float u=beamSpot.x+beamSpot.z,y=beamSpot.y;
   float run=smoothstep(.6,.88,dirt(vec2(u*3.1,y*.16)))*(.35+.65*dirt(vec2(u*11.,y*.7))),low=smoothstep(11.9,9.4,y);
   float chip=smoothstep(.74,.80,dirt(vec2(u,y)*13.)*.6+dirt(vec2(u,y)*31.)*.4+.11*low*dirt(vec2(u*.8,y))-.06);
   diffuseColor.rgb*=.80+.34*dirt(vec2(u*.45,y*.6))-.10*dirt(vec2(u*2.3,y*1.9));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.17,.075,.028),.42*run);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.36,.31,.26),low*(.30+.60*dirt(vec2(u*1.6,y*1.4))));
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.15,.055,.026),vec3(.13,.135,.13),step(.5,dirt(vec2(u*.7,y*.7)))),chip*.7);}`,
  // Overhead: soot in broad patches, rust along the beams.
  Hangar_White:`{vec2 q=beamSpot.xz;float soot=dirt(q*.22)*.6+dirt(q*.8)*.4,rust=smoothstep(.70,.9,dirt(vec2(q.x*2.7,q.y*.55)))*dirt(q*5.);
   diffuseColor.rgb*=mix(vec3(1.),vec3(.46,.42,.36),smoothstep(.35,.85,soot));
   diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.09,.035),.38*rust);}`,
  // Deck: tracks of tires along the ship, oil, scrapes down to the metal.
  Hangar_Deck:`{vec2 q=beamSpot.xz;q.y+=.7*sin(q.x*.11)+.25*sin(q.x*.37);
   float track=smoothstep(.56,.80,dirt(vec2(q.x*.05,q.y*2.6)))*(.5+.5*dirt(q*vec2(.5,3.))),oil=smoothstep(.70,.86,dirt(q*.62)*.75+dirt(q*2.4)*.25);
   float scrape=smoothstep(.84,.93,dirt(vec2(q.x*.55+q.y*.2,q.y*17.)))*smoothstep(.45,.7,dirt(q*.35));
   diffuseColor.rgb*=.78+.62*dirt(q*.3)*dirt(q*1.3+7.);
   diffuseColor.rgb*=1.-.55*track;diffuseColor.rgb*=1.-.7*oil;roughnessFactor=mix(roughnessFactor,.30,oil*.8);
   diffuseColor.rgb+=.05*scrape*(1.-oil);}`,
  Hangar_Light:`totalEmissiveRadiance+=hangarGlow*1.7;`,
  Lamp_Glass:`totalEmissiveRadiance+=lampGlow.x*vec3(${COLOR.sodium})*6.*within(vec3(82.,40.6,24.),vec3(85.2,41.7,36.))+lampGlow.y*vec3(${COLOR.cyan})*5.*max(within(vec3(85.2,41.9,27.),vec3(86.,42.6,33.2)),max(within(vec3(86.6,38.,21.),vec3(88.,39.,27.2)),within(vec3(77.6,47.6,23.),vec3(78.6,48.5,35.2))));`,
  Lens_Green:`totalEmissiveRadiance+=datumGlow*vec3(${COLOR.green})*2.2*step(beamSpot.y,19.6);`,
  Lens_Amber:`totalEmissiveRadiance+=ballGlow*3.;`,
  Lens_Red:`totalEmissiveRadiance+=lampGlow.w*vec3(${COLOR.red})*3.;`
 }
 for(const k in glow)glow[k]=glow[k].replace(/vec3\(([\d.]+),([\d.]+),([\d.]+)\)/g,(_,...a)=>`vec3(${a.slice(0,3).map(x=>x.includes('.')?x:x+'.')})`)
 const seen=new WeakSet()
 function adopt(root){
  root.traverse(o=>{
   if(!o.isMesh||o.isShade&&!o.isPerson)return
   for(const m of [o.material].flat()){
    if(seen.has(m)||m.userData.adopted||!m.isMeshStandardMaterial)continue
    seen.add(m)
    const lit=glow[m.name]||'',edit=Object.hasOwn(m,'onBeforeCompile')?m.onBeforeCompile:null,key=Object.hasOwn(m,'customProgramCacheKey')?m.customProgramCacheKey:null
    m.onBeforeCompile=(shader,gl)=>{
     edit?.call(m,shader,gl);Object.assign(shader.uniforms,uniforms)
     shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      varying vec3 beamSpot;uniform mat4 intoModel;`).replace('#include <project_vertex>',`#include <project_vertex>
      vec4 beamPlace=vec4(transformed,1.);
      #ifdef USE_INSTANCING
       beamPlace=instanceMatrix*beamPlace;
      #endif
      beamSpot=(intoModel*modelMatrix*beamPlace).xyz;`)
     shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
      ${shader.fragmentShader.includes('#include <packing>')?'#include <packing>':''}${head}${inside}`)
      .replace(/(#include <common>[\s\S]*)#include <packing>([\s\S]*)#include <packing>/,'$1#include <packing>$2')
      .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      ${lit}`)
      .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>${body}`)
      .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>${hangar}`)
    }
    m.customProgramCacheKey=()=>'beams '+m.name.replace(/^(?!Glass|Lamp_Glass|Lens_|Hangar_).*/,'')+' '+(key?key.call(m):edit?edit.toString():'')
    m.needsUpdate=true
   }
  })
 }
 // ---- depth maps
 const depth=new T.ShaderMaterial({side:T.DoubleSide,uniforms:{eye:{value:new T.Vector3()},far:{value:FAR}},
  vertexShader:`varying vec3 at;void main(){vec4 p=vec4(position,1.);
   #ifdef USE_INSTANCING
    p=instanceMatrix*p;
   #endif
   p=modelMatrix*p;at=p.xyz;gl_Position=projectionMatrix*viewMatrix*p;}`,
  fragmentShader:`#include <packing>
   varying vec3 at;uniform vec3 eye;uniform float far;void main(){gl_FragColor=packDepthToRGBA(min(.9999,length(at-eye)/far));}`})
 // proxied: another shape, drawn as well, casts for it.
 const skip=o=>o.userData.proxied||o.isPoints||o.isLine||o.isSprite||o.isMesh&&(o.isShade&&!o.castShadow||[o.material].flat().some(m=>m.isShaderMaterial||m.transparent||m.blending===T.AdditiveBlending))
 let wanted=true
 const clear=new T.Color()
 function draw(){
  wanted=false
  ship.updateMatrixWorld(true);before?.()
  // Before anything is hidden below, which would look like a change.
  const now=parts.check()
  const hidden=[],{background,fog,overrideMaterial}=scene,target=renderer.getRenderTarget(),auto=renderer.autoClear,alpha=renderer.getClearAlpha()
  renderer.getClearColor(clear)
  for(const o of scene.children)if(o!==ship&&o.visible){o.visible=false;hidden.push(o)}
  ship.traverseVisible(o=>{if(skip(o))hidden.push(o)})
  for(const o of hidden)o.visible=false
  scene.background=null;scene.fog=null;scene.overrideMaterial=depth;renderer.autoClear=true;renderer.setClearColor(0xffffff,1)
  const fresh=now!==version||!eyes[0].base,masks=new Map(),own=new Set(parts.meshes)
  // No camera looks at a layer mask of zero.
  const mute=o=>{masks.set(o,o.layers.mask);o.layers.disableAll()},free=()=>{for(const [o,m] of masks)o.layers.mask=m;masks.clear()}
  const pass=into=>whileCasting(()=>{for(const e of eyes){
   depth.uniforms.eye.value.setFromMatrixPosition(e.cam.matrixWorld);depth.uniformsNeedUpdate=true
   renderer.setRenderTarget(into(e));renderer.render(scene,e.cam)
  }})
  try{
   for(const e of eyes){e.cam.matrix.multiplyMatrices(model.matrixWorld,e.local);e.cam.updateMatrixWorld(true)}
   if(fresh){
    ship.traverse(o=>{if((o.isMesh||o.isPoints||o.isLine||o.isSprite)&&!own.has(o))mute(o)})
    pass(e=>e.base??=new T.WebGLRenderTarget(SIZE,SIZE,{minFilter:T.NearestFilter,magFilter:T.NearestFilter,generateMipmaps:false}))
    free();version=now
   }
   for(const o of own)mute(o)
   for(const e of eyes)copyTarget(renderer,e.base,e.map)
   renderer.autoClear=false;pass(e=>e.map)
  }finally{free()}
  renderer.setRenderTarget(target);renderer.setClearColor(clear,alpha);renderer.autoClear=auto
  Object.assign(scene,{background,fog,overrideMaterial})
  for(const o of hidden)o.visible=true
  after?.()
 }
 let count=0,version=-1
 function update({amber,blue,rest,red,aid,datum,low,waveoff,hangar}){
  const on=Math.max(amber,blue,rest)>.004
  uniforms.beamOn.value=+on;uniforms.hangarGlow.value.fromArray(hangar)
  uniforms.outOfModel.value.copy(model.matrixWorld);uniforms.intoModel.value.copy(model.matrixWorld).invert()
  // Models that joined later, such as an aircraft that is taken over.
  if(count++%20===0)adopt(model)
  uniforms.lampGlow.value.set(amber,blue,0,waveoff);uniforms.ballGlow.value.fromArray(low?COLOR.red:COLOR.amber).multiplyScalar(aid);uniforms.datumGlow.value=aid*datum;uniforms.roomGlow.value=rest
  if(!on){
   // Give the memory of the kept maps back by day.
   if(eyes[0].base){for(const e of eyes){e.base.dispose();e.base=null}wanted=true}
   return
  }
  rows.forEach((r,i)=>uniforms.beamColor.value[i].fromArray(COLOR[r.color]).multiplyScalar(r.power*(r.color==='sodium'?amber:r.color==='cyan'?blue:red)))
  if(wanted)draw()
 }
 return {adopt,update,redraw(){wanted=true}}
}
