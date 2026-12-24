import * as T from 'three'
import {DECK} from './carrier.js'
import table from '../Ford/Data/Lights.json' with {type:'json'}
import {floods} from './floods.js'
// Lights of the ship: lamps you can see, and the light they throw on the ship.
// Every position, color and arc comes from Ford/Data/Lights.json, which also
// says what each group is based on. Sources: Docs/Ford-Lights.md
export const COLOR={white:[1,.80,.52],blue:[.06,.085,1],red:[1,.035,.02],green:[.03,1,.42],amber:[1,.42,.03],sodium:[1,.36,.018],cyan:[.12,.74,.92]}
const LANDING=/^(landing_|drop_line|lens_datum|lens_ball)/,LEVEL={blue:2.6,white:2.6,cyan:2.2,sodium:2.6,red:2.8,green:2.4,amber:2.6}
const own=p=>p[2]<21?[.45,-.15,-.88]:[.86,-.2,p[2]<30?-.47:.47]
export function shipLights({renderer,scene,ship,model,before,after}){
 const names=table.groups.map(g=>g.id),list=[]
 table.groups.forEach((g,k)=>g.lights.forEach((p,i)=>{
  let to=g.facing==='own'?own(p):g.facing,arc=g.arc??-2
  if(g.between){const a=g.between[1]*Math.PI/360;to=[Math.cos(a),0,g.between[0]*Math.sin(a)];arc=Math.cos(a)}
  const dir=new T.Vector3(...to||[0,1,0]).normalize()
  // Legal arcs cut off sharply. Lamps and deck fittings fade.
  list.push({p,k,i,dir,arc,soft:/^(side_|masthead|stern)/.test(g.id)?.05:.4,tint:COLOR[g.color].map(x=>x*(LEVEL[g.color]||1)),size:g.size})
 }))
 const flat=f=>new Float32Array(list.flatMap(f)),geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(flat(l=>l.p),3))
 geometry.setAttribute('tint',new T.BufferAttribute(flat(l=>l.tint),3))
 geometry.setAttribute('facing',new T.BufferAttribute(flat(l=>l.dir.toArray()),3))
 // size, arc, soft edge, group, place in the running flash or -1
 geometry.setAttribute('trait',new T.BufferAttribute(flat(l=>[l.size,l.arc,l.soft,l.k]),4))
 geometry.setAttribute('turn',new T.BufferAttribute(flat(l=>[names[l.k]==='landing_center'?l.i:-1]),1))
 const uniforms={level:{value:new Float32Array(names.length)},px:{value:800},storm:{value:0},time:{value:0},floor:{value:3}}
 const points=new T.Points(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  // Adds light but leaves alpha alone: the water reads alpha as "ship here".
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:`attribute vec3 tint,facing;attribute vec4 trait;attribute float turn;uniform float level[${names.length}];uniform float px,storm,time,floor;varying vec3 c;
  void main(){
   vec4 world=modelMatrix*vec4(position,1.),v=viewMatrix*world;
   vec3 eye=normalize(cameraPosition-world.xyz);
   float seen=smoothstep(trait.y-trait.z*.25,trait.y+trait.z*.75,dot(eye,normalize(mat3(modelMatrix)*facing)));
   float power=level[int(trait.w+.5)]*seen;
   // The center line shows a steady glow and one bright spot that runs forward.
   if(turn>-.5){float a=mod(time*1.1,1.6)*17.-turn;power*=.42+1.5*exp(-a*a*1.4);}
   float w=trait.x*px/-v.z,q=clamp(w,floor,110.);
   c=tint*power*min(1.,.42+w/q*.58)*exp(-storm*length(v.xyz)*.0014);
   gl_PointSize=power<.003?0.:q;
   v.xyz*=1.-min(.02,.45/length(v.xyz));gl_Position=power<.003?vec4(2.,2.,2.,1.):projectionMatrix*v;
  }`,
  fragmentShader:`varying vec3 c;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
   float core=exp(-r*r*38.);gl_FragColor=vec4(c*(core*1.6+exp(-r*4.4)*.23)*(1.-r)+dot(c,vec3(.34,.3,.04))*core*.36,1.);
   #include <colorspace_fragment>
  }`}))
 points.name='ShipLights';points.isShade=true;points.renderOrder=3;points.frustumCulled=false;points.visible=false
 // Layer 0 too, so the mirrored camera draws them on the water.
 points.layers.enable(DECK)
 let base=800
 points.onBeforeRender=gl=>{
  const target=gl.getRenderTarget(),h=gl.getDrawingBufferSize(size).y
  uniforms.px.value=target&&target.height<h*.9?base*target.height/h:base
  uniforms.floor.value=target&&target.height<h*.9?2:Math.max(4,h/190);points.material.uniformsNeedUpdate=true
 }
 const size=new T.Vector2()
 model.add(points)
 const beams=floods({renderer,scene,ship,model,table,COLOR,before,after})
 beams.adopt(model)
 const set=(id,v)=>{uniforms.level.value[names.indexOf(id)]=v}
 const state={floods:'both',landing:true,waveoff:false}
 // on: all lamps, 0 to 1. dark: 0 in full daylight, 1 at night.
 function update({on,dark,time,pixels,storm,glare=1}){
  base=pixels;uniforms.storm.value=storm;uniforms.time.value=time;points.visible=on>.01
  const amber=state.floods==='both'||state.floods==='amber'?1:0,blue=state.floods==='both'||state.floods==='blue'?1:0
  for(const g of table.groups)set(g.id,on*(.35+.65*dark)*(LANDING.test(g.id)?+state.landing:1))
  set('flood_amber',on*amber*(.3+.7*dark));set('flood_blue',on*blue*(.3+.7*dark));set('wall_lamps',on*amber*(.3+.7*dark))
  set('lens_waveoff',state.waveoff&&time%.7<.36?on*1.4:0)
  if(state.waveoff){set('lens_datum',0)}
  beams.update({amber:on*amber*(.18+.82*dark),blue:on*blue*(.18+.82*dark),rest:on,landing:+state.landing,waveoff:uniforms.level.value[names.indexOf('lens_waveoff')]})
 }
 return Object.assign(update,{state,redraw:beams.redraw,groups:names,count:list.length,levels:()=>Object.fromEntries(names.map((n,i)=>[n,uniforms.level.value[i]]))})
}
