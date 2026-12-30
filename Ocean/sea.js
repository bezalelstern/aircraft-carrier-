import {marineAir} from './marine-air.js'
import {duskGLSL,glitterGLSL} from './dusk.js'
import {loads,launchHistory} from './impact.js'
import {sectionUniforms} from './sections.js'
import {panorama} from './panorama.js'
import {assets} from './assets.js'
import {offshore} from './offshore.js'
import {breaking,accumulated} from "./breaking.js"
import {optics} from './optics.js'
import {shade} from './shade.js'
import {height,swellGLSL} from "./swell.js"
import {bubbles,foamGLSL} from "./foam.js"
import {follow} from "./motion.js"
import {kelvin,kelvinGLSL} from './kelvin.js'
import {whitecapGLSL,openSea} from './whitecaps.js'
import {wake,history,sternGLSL} from "./wake.glsl.js"
import {hullGLSL,bowGLSL} from "./contact.js"
import {Reflector} from "three/addons/objects/Reflector.js"
import {details} from "./details.js"
import {gpuSpectrum} from './gpu.js'
import {spectrum} from "./spectrum.js"
import {SEA} from './front.js'
import {mark as timed} from './passes.js'
import * as T from 'three'
export function ocean(scene,ship,renderer,params){
 // Stretch grid spacing with distance from the waterline.
 const water=(nx,ny)=>{
 const grid=new T.PlaneGeometry(2,2,nx,ny),pos=grid.attributes.position
 for(let i=0;i<pos.count;i++){
  let x=pos.getX(i),y=pos.getY(i)
  // Keep sub-metre cells all the way to the bow, then expand offshore.
  const edge=(v,k)=>Math.sign(v)*(t=>220*t*t+12280*t**12)(Math.max(0,(Math.abs(v)-k)/(1-k)))
  pos.setXY(i,x*225+edge(x,.79),y*73+edge(y,.61))
 }
 return grid
 }
 const grids={500:water(500,280)}
 const gpu=params.get('quality')!=='lite' && renderer.extensions.has('EXT_color_buffer_float')
 const fft=gpu?gpuSpectrum(renderer):spectrum(),trail=history()
 const impacts=loads(),past=launchHistory()
 const uniforms={moonStrength:{value:0},kelvinMap:{value:kelvin()},launchMap:{value:past.tex},loadsMap:{value:impacts.tex},...sectionUniforms(),...assets,gpu:{value:gpu?1:0},chop:{value:fft.chop||fft.tex},flash:{value:0},storm:{value:0},trailMap:{value:trail.tex},cells:{value:bubbles()},detail:{value:details()},wave:{value:fft.tex},time:{value:0},travel:{value:0},knots:{value:0}}
 const memory=gpu?breaking(renderer,uniforms,innerWidth<700?256:384):null
 uniforms.froth={value:fft.tex}
 Object.assign(uniforms,{castMap:{value:null},castMatrix:{value:new T.Matrix4()},castOn:{value:0},castSpread:{value:new T.Vector2(.0052,.0038)},castBias:{value:.0008}})
 const vertexShader=`
 uniform mat4 textureMatrix; varying vec4 mirror;
 varying vec3 p;
 varying vec4 swellData;
 uniform float time,travel,knots;
 uniform float gpu;uniform sampler2D wave,detail,chop;
 ${offshore}${swellGLSL}${hullGLSL}${bowGLSL}${sternGLSL}${kelvinGLSL}
 void main(){
  p=(modelMatrix*vec4(position,1.)).xyz;
  if(contactMode>.5 && p.x>68. && p.x<218.){
   p.x+=14.4*sin((p.x-68.)*.041887902);
  }
  float radius=length(p.xz);
  float smoothFar=smoothstep(285.,1250.,radius);
  swellData=swell(p.xz+vec2(travel,0.))*(1.-smoothFar);
  vec2 q=distort(p.xz,p.xz+vec2(travel,0.));
  float middle=texture2D(wave,q/(160.+13.*gpu)).r;
  float fine=texture2D(chop,q/31.).r*gpu;
  p.y+=swellData.x+(1.+storm*2.)*(middle+fine*.74)*(1.-smoothstep(180.,510.,radius));
  vec3 crest=breaker(p.xz,smoothstep(0.,28.,knots));
  float runup=exp(-abs(contactMode>.5?hullGap(p):sideGap(p.xz))*.19)*storm;
  float slam=smoothstep(-1.,4.8,swellData.x+2.6*swellData.w);
  p.y+=hullWave(p.xz)+kelvinAt(p.xz).x*(1.-smoothFar)+crest.x+sternHeight(p.xz)+(1.-contactMode)*runup*slam*(2.6+crest.x*.95);
  p.xz+=swellData.yz*1.43*(1.-runup);
  float curl=contactMode>.5?.38*min(1.6,crest.z)*smoothstep(0.,2.5,abs(p.z)):crest.z*.51;
  p.z+=sign(p.z)*curl;
  mirror=textureMatrix*vec4(mix(position.x,p.x,contactMode),position.yz,1.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
 }`
 const fragmentShader=`
 ${duskGLSL}${panorama}${marineAir}
 uniform float airWeight,moonStrength;
 uniform vec4 newMaps; uniform sampler2D rippleMap,laceMap;
 uniform float flash;uniform sampler2D tDiffuse,cells,froth; varying vec4 mirror;
 varying vec3 p;
 varying vec4 swellData;
 uniform float time,travel,knots;
 uniform float gpu;uniform sampler2D wave,detail,chop;
 #define WATER_STEPS
 ${offshore}${swellGLSL}${hullGLSL}${bowGLSL}${sternGLSL}${kelvinGLSL}${whitecapGLSL}${shade}${glitterGLSL}
 void main(){
  vec3 col=vec3(.008,.107,.23);
  vec2 q=distort(p.xz,p.xz+vec2(travel,0.));
  stepX=dFdx(q);stepY=dFdy(q);
  float dFdxZ=dFdx(p.z),dFdyZ=dFdy(p.z);
  vec4 mid=texture2D(wave,q/(160.+13.*gpu));
  vec4 shortWave=texture2D(chop,q/31.);
  vec2 slope=mid.gb+shortWave.gb*1.21*gpu;
  if(gpu<1.)slope+=texture2D(wave,q.yx/42.+time*.014).bg*.99*(1.-gpu);
  // Independent wind and crosswind ripples. Retain wave heights and silhouette.
  vec2 oldDetail=(texture2D(detail,q/69.+vec2(.022,.006)*time).rg-.5)*.42;
  oldDetail+=(texture2D(detail,q.yx/24.-vec2(.018,.036)*time).gr-.5)*.29;
  oldDetail+=(texture2D(detail,q/6.+time*.07).rg-.5)*.20;
  mat2 turn=mat2(.8,.6,-.6,.8);
  vec2 n1=texture2D(rippleMap,q/59.+vec2(.011,-.004)*time).rg-.498;
  vec2 n2=texture2D(rippleMap,turn*q/24.-vec2(.006,.016)*time).rg-.498;
  vec2 n3=texture2D(rippleMap,q.yx/7.+vec2(-.016,.019)*time).gr-.498;
  float distanceEye=length(p-cameraPosition);
  float closeDetail=1.-smoothstep(45.,275.,distanceEye);
  vec2 ripples=.29*oldDetail+.58*n1+.43*(n2*turn)+.28*n3;
  slope+=mix(oldDetail,ripples,newMaps.x*(.24+.76*closeDetail));
  // Fade far slopes only at a grazing view, where they alias. From above, keep them.
  float steep=smoothstep(.16,.62,abs(cameraPosition.y-p.y)/distanceEye);
  // Retain broad slopes offshore, while letting subpixel ripples fall away.
  float daylight=(1.-dusk)*(1.-smoothstep(.22,.90,skyCover));
  float eveningSea=sunsetStyle>0.?dusk*(1.-night)*sunVisible(storm):0.;
  float waveDetail=daylight+.84*eveningSea;
  float slopeFade=1.-.87*smoothstep(115.,730.,distanceEye)*(1.-.8*steep);
  slopeFade+=waveDetail*.47*smoothstep(165.,830.,distanceEye)*(1.-steep)
             *(1.-smoothstep(950.,2300.,distanceEye));
  // A stretched grid at sea can turn swell into triangular streaks.
  // Resolve the slope in world space offshore and filter near the horizon.
  float offshore=length(p.xz);
  float refine=smoothstep(165.,360.,offshore);
  vec2 longSlope=swellData.yz;
  if(refine>0. && offshore<1250. && storm>0.){
   vec2 full=swell(p.xz+vec2(travel,0.)).yz;
   longSlope=mix(longSlope,full*(1.-smoothstep(300.+waveDetail*330.,1120.+waveDetail*130.,offshore)*(1.-.7*steep)),refine);
  }
  slope=slope*(.87+.52*storm)*slopeFade+longSlope;
  // Subpixel wave contrast falls away in the marine layer. Retain
  // steep views of the wake, even when the eye is well above the deck.
  slope*=1.-.58*airWeight*(1.-steep)*smoothstep(650.,2900.,distanceEye);
  float offshoreWeight=smoothstep(50.,300.,abs(p.z)+max(0.,abs(p.x)-150.));
  vec2 secondary=mat2(.798,.603,-.603,.798)*q;
  slope+=texture2D(wave,secondary/129.+.0019*time).bg*.46*slopeFade*offshoreWeight;
  float smoothWake=slick(p.xz);
  slope*=1.-.42*smoothWake*steep;
  slope+=kelvinAt(p.xz).yz;
  float power=smoothstep(0.,28.,knots);
  vec3 breaking=breaker(p.xz,power);
  vec3 face=normalize(cross(dFdx(p),dFdy(p)));
  slope-=face.xz*min(1.,abs(breaking.x)*2.+(p.x< -157.?smoothstep(157.,170.,-p.x)*track(-p.x-160.)*exp(-max(0.,-p.x-160.)/70.):0.));
  vec3 N=normalize(vec3(-slope.x,1.,-slope.y));
  vec3 V=normalize(cameraPosition-p),R=reflect(-V,N);
  float shadeRaw=shipShade(p);
  float shadeHere=shadeRaw*(1.-storm);
  float gap=contactMode>.5?hullGap(p):sideGap(p.xz);
  ${optics}
  if(gap < (contactMode>.5? -1.6 : -.65-4.*storm))discard;
  // Slide the foam pattern down a steep crest, or it stretches into stripes.
  vec2 qf=q+contactMode*vec2(.35,1.25*sign(p.z))*breaking.x;
  vec2 flow=qf*vec2(.62,1.);
  float a=texture2D(detail,flow/29.+time*.014).b;
  float b=texture2D(detail,flow/8.-time*.04).b;
  float grain=texture2D(detail,flow/3.5).a;
  float foamNoise=(a-.5)*.85+(b-.5)*.82+(grain-.5)*.43;
  float band=max(gap,0.);
  // S47: only a thin, broken line stays on the hull. The bow wave carries the rest.
  float wall=exp(-band/mix(.55+power*3.7,.35+power*.9,contactMode));
  float hug=mix(1.,.40+.9*storm,contactMode);
  float foam=wall*hug*(.16+power*(.56+.48*breaking.y))*(.86+foamNoise);
  foam+=breaking.z*(.86+foamNoise)+.25*breaking.y*power*wall;
  float churn=.57*foam+power*.39*wall;
  float skirt=(1.-contactMode)*power*bell((band-4.-a*3.)/5.)*bell((p.x-108.)/58.);
  foam+=skirt*(.25+.68*foamNoise);churn+=skirt*.39;
  // Wind strips white water from the compressed side of each crest.
  float stress=swellData.w*.92+swellData.x*.023;
  float capFront=smoothstep(.16,.42,stress+foamNoise*.32);
  float fleck=texture2D(detail,(q+vec2(6.,-2.)*time)*vec2(.011,.028)).b;
  float washout=smoothstep(.06,.34,stress+.26*(fleck-.5));
  float contact=exp(-band*.155)*smoothstep(-.7,4.6,swellData.x+2.6*swellData.w);
  foam+=storm*(.65*capFront+.16*washout+.89*contact);
  churn+=storm*(.42*washout+.47*contact);
  ${accumulated}
  if(contactMode>.5){
   float zone=exp(-band*.070)*smoothstep(53.,112.,p.x)*(1.-smoothstep(156.,167.,p.x));
   float turbulence=smoothstep(.04,.94,breaking.z);
   float flood=1.-exp(-foam*.87);
   foam=mix(foam,flood*(1.05+foamNoise*.61),zone*(1.-.6*turbulence));
   churn=mix(churn,min(.81,.80*churn+.21*turbulence),zone);
  }
  ${wake}
  ${openSea}
  ${foamGLSL}
  // A moderate day stays blue. The grey of the storm comes in later.
  float cloudMix=mix(mix(storm,smoothstep(.12,.95,storm),contactMode),cover(storm),dusk);
  col=mix(col,vec3(dot(col,vec3(.25,.6,.15)))*vec3(.71,.89,1.),.84*cloudMix);
  float visibility=length(cameraPosition-p);
  vec3 steel=mix(vec3(.021,.046,.057),vec3(.175,.237,.258),f);
  float lift=clamp(.71+.95*dot(N,normalize(vec3(.3,.21,-.7)))+.058*swellData.x,.4,1.4);
  vec3 dark=mix(steel*lift,(col+through*rimLight*.57*(1.-cap))*vec3(.61,.69,.74),clamp(.47+cap*.52+.14*air,0.,1.));
  col=mix(col,mix(dark,vec3(.167,.21,.235),1.-exp(-visibility*visibility*.00000155)),cloudMix);
  col+=flash*vec3(.63,.78,1.)*(.025+.13*f+max(0.,col.r)*.26);
  float farFade=mix(smoothstep(900.,4200.,visibility),smoothstep(380.,1270.,visibility),storm);
  vec3 fogTint=horizonTint(storm);
  if(newMaps.z>.5){
   float angle=abs(V.y);
   float depthFade=mix(smoothstep(mix(1200.,2600.,contactMode),mix(6000.,15000.,contactMode),visibility),smoothstep(420.,2200.,visibility),mix(storm,smoothstep(.1,.9,storm),contactMode));
   farFade=max(depthFade,smoothstep(180.,540.,visibility)*(1.-smoothstep(.0,mix(.024,mix(.0045,.024,smoothstep(.15,.7,storm)),contactMode),angle)));
   // The old local haze plateau was visible as a grey band behind the ship.
   // Spread it down the sightline without opening a seam at grazing angles.
   float bank=mix(storm*smoothstep(265.,740.,length(p.xz)),skyCover*smoothstep(470.,1450.,visibility),daylight);
   farFade=max(farFade,.66*bank);
   if(farFade>.0)fogTint=horizonAir(-V,fogTint,storm);
  }
  if(airWeight>0.){
   float forwardLight=marineForward(-V,solar);
   float column=marineColumn(cameraPosition.y,p.y);
   float pathFade=marineOpacity(visibility,column,forwardLight,skyCover);
   // Merge the finite sea grid with the dome before its far edge.
   float grazing=(1.-smoothstep(.0,.009,abs(V.y)))*smoothstep(500.,1950.,visibility);
   float rim=max(grazing,smoothstep(2300.,10400.,visibility));
   float mergeAir=mix(pathFade,1.,rim);
   vec3 target=mix(marineTint(forwardLight,skyCover),
                   marineHorizon(fogTint,forwardLight,skyCover),rim);
   // At oblique angles both paths cross the same layer. Do not stack
   // the fair-weather attenuation on top of the original storm haze.
   farFade=mix(farFade,mergeAir,airWeight);
   fogTint=mix(fogTint,target,airWeight);
  }
  if(dusk>0. && farFade>.0){
   vec3 haze=eveningAir(fogTint,vec3(-V.x,.0,-V.z),storm,0.);
   fogTint=mix(fogTint,haze,dusk);
  }
  // Retain a cooler distant sea before the horizon disappears into mist.
  float edgeHaze=smoothstep(.001,.010,abs(V.y));
  float clearDusk=dusk*(1.-smoothstep(.28,.7,storm));
  fogTint*=mix(vec3(1.),vec3(.68,.71,.86),edgeHaze*clearDusk);
  col=mix(col,fogTint+horizonFlash(-V,time,flash),farFade);
  if(night>0.){
   // Keep the path broken across individual wave faces. Use the
   // cloud above the moon, even if the camera looks away from it.
   float toMoon=clamp(dot(R,solar),0.,1.);
   float glints=.55*pow(toMoon,550.)+.046*pow(toMoon,65.);
   vec3 late=moonlit(col)+vec3(.55,.71,1.)*glints*moonStrength*(1.-shadeRaw);
   // Lamps of the ship, drawn out into streaks by the waves.
   vec3 lamps=vec3(0.);
   vec2 base=mirror.xy/mirror.w+vec2(N.x*.05,0.);
   for(int i=0;i<7;i++){
    vec2 at=base+vec2(0.,N.z*.16+(float(i)-3.)*.016*(1.+2.*abs(N.z)));
    if(min(at.x,at.y)>.002&&max(at.x,at.y)<.998)lamps+=max(textureLod(tDiffuse,at,0.).rgb-.16,0.);
   }
   late+=min(lamps*.34,vec3(1.2))*(.25+.75*f)*(1.-.6*storm);
   late=mix(late,nightHorizon(storm),farFade);
   col=mix(col,late,night);
  }
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
 }`
 const sea=new Reflector(grids[500],{textureWidth:640,textureHeight:360,multisample:0,shader:{uniforms:{color:{value:null},textureMatrix:{value:null},tDiffuse:{value:null}},vertexShader,fragmentShader}})
 Object.assign(sea.material.uniforms,uniforms)
 // Mirror the ship alone on a clear background. Its alpha then says exactly
 // where hull is reflected. The water takes its sky from the panorama.
 const mirrorPass=sea.onBeforeRender,clear=new T.Color()
 let skip=1,turn=0,plainMirror=[],noMirror=false
 sea.onBeforeRender=(gl,world,eye,geometry,...rest)=>{
  // The sea is drawn after the ship, see front.js. Its mirror picture comes first of all, so that
  // the big picture is not left in the middle: a mark without a pixel calls this, not the sea itself.
  if(geometry===sea.geometry){timed('sea');return}
  if(noMirror||turn++%skip)return timed('ship')
  timed('mirror')
  const hidden=plainMirror.filter(o=>o.visible);for(const o of hidden)o.visible=false
  const back=world.background,alpha=gl.getClearAlpha();gl.getClearColor(clear)
  const away=world.children.filter(o=>o.userData.sky&&o.visible)
  world.background=null;gl.setClearColor(0,0);for(const o of away)o.visible=false
  mirrorPass.call(sea,gl,world,eye,geometry,...rest)
  world.background=back;gl.setClearColor(clear,alpha);for(const o of away)o.visible=true
  for(const o of hidden)o.visible=true
  timed('ship')
 }
 sea.rotation.x=-Math.PI/2;sea.frustumCulled=false;sea.renderOrder=SEA
 const mark=new T.Mesh(new T.BufferGeometry().setAttribute('position',new T.BufferAttribute(new Float32Array(9),3)),new T.MeshBasicMaterial({colorWrite:false,depthWrite:false}))
 mark.name='SeaMirror';mark.isShade=true;mark.frustumCulled=false;mark.renderOrder=-100
 mark.onBeforeRender=(...a)=>sea.onBeforeRender(...a)
 sea.add(mark)
 scene.add(sea)
 let distance=0,lastSeek=-1,lastStorm=-1,lastSpeed=-1
 const advance=(t,dt,speed,seek,storm)=>{
  fft.step(t)
  trail.step(speed,dt,seek)
  distance=seek?t*speed*.51444:distance+speed*.51444*dt
  uniforms.storm.value=storm
  const jump=seek&&(lastSeek!==t||storm!==lastStorm||speed!==lastSpeed)
  const short=follow(ship,fft.sample||fft.field,distance,seek?0:dt,t,storm,jump?Math.max(speed*.51444,.001):0)
  lastSeek=t;lastStorm=storm;lastSpeed=speed
  impacts.step(t,distance,speed,storm,ship,short)
  past.step(t,impacts.field)
  ship.updateMatrixWorld(true)
  uniforms.intoShip.value.copy(ship.matrixWorld).invert()
  uniforms.time.value=t;uniforms.travel.value=distance;uniforms.knots.value=speed
  if(memory)uniforms.froth.value=memory(t)
 }
 // Size of the ship's reflection, and how often it is drawn.
 const refine=({mirror:[w,h],every,simple,grid:[nx,ny]})=>{
  sea.getRenderTarget().setSize(w,h);skip=every;turn=0;plainMirror=[]
  sea.geometry=grids[nx]??=water(nx,ny)
  const big=simple==='most'?/^(Hull|Island|Sponsons|DeckEdge|SternFittings|BowAndSternFrames|WeaponMounts|FlightDeck|Transom|SideOpenings|Lift_)/:/^(Hull|Island|Sponsons)/
  if(simple)ship.traverse(o=>{if(o.isMesh&&!big.test(o.name)&&!big.test(o.parent.name))plainMirror.push(o)})
 }
 // The benchmark leaves the ship's reflection out, to see what it costs.
 const mirrorOff=off=>{noMirror=off;if(off){const target=gl=>{const before=gl.getRenderTarget(),color=gl.getClearColor(new T.Color()),a=gl.getClearAlpha();gl.setRenderTarget(sea.getRenderTarget());gl.setClearColor(0,0);gl.clear();gl.setRenderTarget(before);gl.setClearColor(color,a)};return target}}
 return Object.assign(advance,{uniforms,gpu,refine,mirrorOff,water:sea,mark,surface:(x,z)=>uniforms.storm.value*height(x+distance,z,uniforms.time.value)})
}
