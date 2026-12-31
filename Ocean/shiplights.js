import * as T from 'three'
import {DECK} from './carrier.js'
import table from '../Ford/Data/Lights.json' with {type:'json'}
import {floods} from './floods.js'
import {FLASH,fittings} from './fittings.js'
import {landingAid} from './landing-aid.js'
import {lampPools} from './lamp-pools.js'
import {CELLS,GLSL,HALF,MID,RED} from './landing-aid-plan.js'
// Lights of the ship: lamps you can see, and the light they throw on the ship.
// Every position, color and arc comes from Ford/Data/Lights.json, which also
// says what each group is based on. Sources: Docs/Ford-Lights.md
export const COLOR={white:[1,.80,.52],blue:[.06,.085,1],red:[1,.035,.02],green:[.03,1,.42],amber:[1,.42,.03],sodium:[1,.36,.018],cyan:[.12,.74,.92]}
// Which switch each group of lamps belongs to
const CIRCUIT={deck_edge:'edge',landing_center:'landing',landing_edge:'landing',landing_ramp:'landing',drop_line:'landing',deck_status:'status',island_status:'status',masthead:'navigation',side_port:'navigation',side_starboard:'navigation',stern:'navigation',mast_red:'navigation'}
// The glow around a lamp in metres for each metre of its size in the table, and the width of its
// glass. Close by the glass itself shines and the glow steps back. Far away only the glow is left.
const GLOW={flush:.40,edge:.40,ladder:.50,bracket:.42,own:.62,aid:.62},GLASS={flush:.10,edge:.10,ladder:.15,bracket:.15,own:0,aid:.13}
const LEVEL={blue:2.6,white:2.6,cyan:2.2,sodium:2.6,red:2.8,green:2.4,amber:2.6}
const own=p=>p[2]<21?[.45,-.15,-.88]:[.86,-.2,p[2]<30?-.47:.47]
export function shipLights({renderer,scene,ship,model,before,after}){
 const names=table.groups.map(g=>g.id),list=[]
 table.groups.forEach((g,k)=>g.lights.forEach((p,i)=>{
  let to=g.facing==='own'?own(p):g.facing,arc=g.arc??-2
  if(g.between){const a=g.between[1]*Math.PI/360;to=[Math.cos(a),0,g.between[0]*Math.sin(a)];arc=Math.cos(a)}
  const dir=new T.Vector3(...to||[0,1,0]).normalize()
  // Legal arcs cut off sharply. Lamps and deck fittings fade.
  list.push({p,k,i,dir,arc,soft:/^(side_|masthead|stern)/.test(g.id)?.05:.4,tint:COLOR[g.color].map(x=>x*(LEVEL[g.color]||1)),size:g.size*GLOW[g.fit],glass:GLASS[g.fit],turn:g.id==='landing_center'?i:g.id==='lens_ball'?-3:/^lens_/.test(g.id)?-2:-1})
 }))
 const flat=f=>new Float32Array(list.flatMap(f)),geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.BufferAttribute(flat(l=>l.p),3))
 geometry.setAttribute('tint',new T.BufferAttribute(flat(l=>l.tint),3))
 geometry.setAttribute('facing',new T.BufferAttribute(flat(l=>l.dir.toArray()),3))
 // size, arc, soft edge, group. turn: place in the running flash, -2 for the landing aid, -3 for its ball, else -1
 geometry.setAttribute('trait',new T.BufferAttribute(flat(l=>[l.size,l.arc,l.soft,l.k]),4))
 geometry.setAttribute('turn',new T.BufferAttribute(flat(l=>[l.turn,l.glass]),2))
 const uniforms={level:{value:new Float32Array(names.length)},px:{value:800},storm:{value:0},time:{value:0},least:{value:3}}
 const points=new T.Points(geometry,new T.ShaderMaterial({uniforms,transparent:true,depthWrite:false,
  // Adds light but leaves alpha alone: the water reads alpha as "ship here".
  blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
  vertexShader:`attribute vec3 tint,facing;attribute vec4 trait;attribute vec2 turn;uniform float level[${names.length}];uniform float px,storm,time,least;varying vec3 c;varying float close;
  ${FLASH}${GLSL}
  void main(){
   vec3 spot=position,color=tint;float beam=1.;
   // Every eye has its own ball: the lit cell depends on the angle from which it looks.
   if(turn.x<-2.5){
    vec2 ball=ballSeen(levelEye(modelMatrix,cameraPosition));
    float cell=(floor(clamp(ball.x*.5+.5,0.,.999)*${CELLS}.)+.5)/${CELLS}.;
    spot.y=${MID}+(cell*2.-1.)*${HALF.toFixed(3)};beam=ball.y;
    if(cell<${(RED/CELLS).toFixed(4)})color=vec3(${COLOR.red.map(x=>(x*LEVEL.red).toFixed(4))});
   }
   vec4 world=modelMatrix*vec4(spot,1.),v=viewMatrix*world;
   vec3 eye=normalize(cameraPosition-world.xyz);
   float seen=smoothstep(trait.y-trait.z*.25,trait.y+trait.z*.75,dot(eye,normalize(mat3(modelMatrix)*facing)));
   float power=level[int(trait.w+.5)]*seen*beam*lampFlash(turn.x,time);
   // The landing aid is made to be read from far away.
   bool aid=turn.x<-1.5;float w=trait.x*px/-v.z,q=clamp(w,aid?least*1.5:least,90.);
   close=turn.y>0.?smoothstep(3.5,11.,turn.y*px/-v.z):0.;
   c=color*power*(aid?1.:min(1.,.42+w/q*.58))*exp(-storm*length(v.xyz)*.0014);
   gl_PointSize=power<.003?0.:q;
   v.xyz*=1.-min(.02,.45/length(v.xyz));gl_Position=power<.003?vec4(2.,2.,2.,1.):projectionMatrix*v;
  }`,
  fragmentShader:`varying vec3 c;varying float close;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;
   float core=exp(-r*r*38.)*(1.-close);gl_FragColor=vec4(c*(core*1.6+exp(-r*4.4)*(.23-.13*close))*(1.-r)+dot(c,vec3(.34,.3,.04))*core*.36,1.);
   #include <colorspace_fragment>
  }`}))
 points.name='ShipLights';points.isShade=true;points.renderOrder=3;points.frustumCulled=false;points.visible=false
 // Layer 0 too, so the mirrored camera draws them on the water.
 points.layers.enable(DECK)
 let base=800
 points.onBeforeRender=gl=>{
  const target=gl.getRenderTarget(),h=gl.getDrawingBufferSize(size).y
  uniforms.px.value=target&&target.height<h*.9?base*target.height/h:base
  uniforms.least.value=target&&target.height<h*.9?2:Math.max(4,h/190);points.material.uniformsNeedUpdate=true
 }
 const size=new T.Vector2()
 model.add(points)
 // Lamps can be moved: a lift takes its own along.
 const tints={at:(k,i)=>list.find(l=>l.k===k&&l.i===i)},input={model,table,tints,uniforms}
 const bodies=fittings(input),pools=lampPools(input),aidUnit=landingAid({model,COLOR,level:id=>uniforms.level.value[names.indexOf(id)]})
 const carried=(k,i,dy)=>{const n=list.findIndex(l=>l.k===k&&l.i===i);geometry.attributes.position.setY(n,list[n].p[1]+dy);geometry.attributes.position.needsUpdate=true}
 const beams=floods({renderer,scene,ship,model,table,COLOR,before,after})
 beams.adopt(model)
 const set=(id,v)=>{uniforms.level.value[names.indexOf(id)]=v}
 // The landing aid. aid: 1 while it is in use, then it shines by day too. flash: whether
 // the red lamps are lit now, null to let them flash by themselves. cut: the green lamps
 // above the lens. ball and low: what the pilot sees, for the panels. The lamps in the scene
 // follow the eye that looks at them.
 const state={waveoff:false,aid:0,flash:null,cut:false,ball:0,low:false}
 // landing: 1 while a landing is on, else 0. The landing area is dark without one.
 // on: all lamps, 0 to 1. dark: 0 in full daylight, 1 at night.
 // White lamps burn in the hangar by day. At night amber ones, bright enough to
 // work by, as in photo 7780912 (Docs/Hangar-References.md). Their strength is set by eye.
 function hangarLight(dark,night){const k=1-night;return [3*k+3.3*night,2.8*k+1.32*night,2.5*k+.16*night].map(x=>x*(1-.35*dark*k))}
 function update({on,dark,night=0,time,pixels,storm,circuits:c,landing=1}){
  const aid=c.aid?Math.max(on*landing*(.35+.65*dark),state.aid):0
  base=pixels;uniforms.storm.value=storm;uniforms.time.value=time;points.visible=on>.01||aid>.01||state.waveoff
  const amber=+c.amber,blue=+c.blue
  for(const g of table.groups)set(g.id,on*(.35+.65*dark)*(CIRCUIT[g.id]?+c[CIRCUIT[g.id]]:1)*(CIRCUIT[g.id]==='landing'?landing:1))
  set('flood_amber',on*amber*(.3+.7*dark));set('flood_blue',on*blue*(.3+.7*dark));set('wall_lamps',on*amber*(.3+.7*dark))
  set('lens_datum',state.waveoff?0:aid);set('lens_ball',aid)
  set('lens_waveoff',state.waveoff&&(state.flash??time%.7<.36)?1.4:0)
  set('lens_cut',state.cut&&!state.waveoff?aid*1.2:0)
  bodies.ride(carried);pools.update(uniforms.level.value);aidUnit.update()
  beams.update({amber:on*amber*(.18+.82*dark),blue:on*blue*(.18+.82*dark),rest:on,red:on*c.navigation,hangar:hangarLight(dark,night)})
 }
 return Object.assign(update,{state,redraw:beams.redraw,groups:names,count:list.length,bodies:bodies.count,levels:()=>Object.fromEntries(names.map((n,i)=>[n,uniforms.level.value[i]]))})
}
