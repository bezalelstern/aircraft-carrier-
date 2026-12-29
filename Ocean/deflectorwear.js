// I44. The back of the blast deflectors: years of soot, grease, rust and chipped paint.
// It is only seen while a deflector is up, so it is only computed then: `raised` is 0 on a
// closed one and the shader steps over all of it. It fades in during the first degree,
// before anyone can look under the plate. The arms get it with their deflector.
import * as T from 'three'
const NAMES=/^(Deflector_Cream|Deflector_Red|Marking_White)$/
// From Source/D/e02.py: seven stations of cross ribs from the hinge to the free edge, six
// panels side by side, three cells in each.
const FIRST=-.115,STEP=.6229,FADE=1.2
export const degrees=q=>2*Math.acos(Math.min(1,Math.abs(q.w)))*180/Math.PI
// Before wetness(), which keeps this edit and brings aboard and wetNoise into the shader.
export function deflectorWear(root){
 root.updateMatrixWorld(true)
 const state={on:true},plates=[]
 for(let n=1;n<5;n++){
  const plate=root.getObjectByName('JBD_'+n)
  if(!plate)continue
  plates.push(plate)
  let half=0
  const box=new T.Box3(),dress=(part,arm)=>part.traverse(o=>{
   if(!o.isMesh||!NAMES.test(o.material.name))return
   // Metres in the frame of the part, so that the wear rides along.
   let owner=o;while(!/^JBD_\d(_Crank|_Strut)?$/.test(owner.name))owner=owner.parent
   const local=owner.matrixWorld.clone().invert().multiply(o.matrixWorld)
   if(!arm){o.geometry.computeBoundingBox();box.copy(o.geometry.boundingBox).applyMatrix4(local);half=Math.max(half,box.max.z)}
   const m=o.material.clone(),paint=/Cream/.test(m.name)?0:/Red/.test(m.name)?1:2
   const uniforms={raised:{value:0},jbdFrame:{value:local},jbdKind:{value:new T.Vector4(arm?1:0,paint,n*7.31,1)}}
   m.name='Deflector_Back_'+n;m.userData.variant='deflector'
   m.onBeforeCompile=shader=>edit(shader,uniforms)
   o.material=m
   o.onBeforeRender=()=>{
    uniforms.raised.value=state.on?Math.min(1,degrees(plate.quaternion)/FADE):0
    uniforms.jbdKind.value.w=half/9
   }
  })
  dress(plate,false)
  const arms=root.getObjectByName(`JBD_${n}_Crank`)
  if(arms)dress(arms,true)
 }
 // The lining of the four pits is one mesh. It counts as open with any of them.
 const at=new T.Matrix4()
 root.getObjectByName('BlastDeflectors')?.traverse(o=>{
  if(!o.isMesh||o.material.name!=='Deflector_Pit')return
  const m=o.material.clone(),uniforms={raised:{value:0},jbdFrame:{value:at.copy(root.matrixWorld).invert().multiply(o.matrixWorld).clone()},jbdKind:{value:new T.Vector4(2,0,3.1,1)}}
  m.name='Deflector_Pit_Worn';m.userData.variant='deflector'
  m.onBeforeCompile=shader=>edit(shader,uniforms)
  o.material=m
  o.onBeforeRender=()=>{uniforms.raised.value=state.on?Math.min(1,Math.max(...plates.map(p=>degrees(p.quaternion)))/FADE):0}
 })
 return state
}
function edit(shader,uniforms){
 Object.assign(shader.uniforms,uniforms)
 shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
  varying vec3 jbdAt;uniform mat4 jbdFrame;`).replace('#include <project_vertex>',`#include <project_vertex>
  jbdAt=(jbdFrame*vec4(transformed,1.)).xyz;`)
 shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
  varying vec3 jbdAt;uniform float raised;uniform vec4 jbdKind;`)
 .replace('#include <map_fragment>',`#include <map_fragment>
  float backShine=0.,backBare=0.;vec2 backSlope=vec2(0.);
  if(raised>0.){
   vec3 l=jbdAt,lx=dFdx(l),ly=dFdy(l),ln=abs(normalize(cross(lx,ly)));
   // Flat coordinates of the face: s runs down the raised plate, t across it.
   vec2 q=ln.y>.6?l.xz:ln.x>.6?l.yz:l.xy,qx=ln.y>.6?lx.xz:ln.x>.6?lx.yz:lx.xy,qy=ln.y>.6?ly.xz:ln.x>.6?ly.yz:ly.xy;
   vec2 seed=vec2(jbdKind.z*.37,jbdKind.z*.71);
   #define BACK(a,b) textureGrad(wetNoise,q*vec2(a,b)+seed,qx*vec2(a,b),qy*vec2(a,b))
   vec4 mid=BACK(.83,.83),fine=BACK(3.1,3.1);
   float broad=BACK(.21,.21).b-.5,blot=mid.b-.5,speck=fine.b-.5,grain=BACK(9.7,9.7).b-.5;
   // Water, oil and rust run down the plate when it stands.
   float run=BACK(.16,3.3).b-.5,thin=BACK(.37,9.1).b-.5;
   float soot=0.,rust=0.,gone=0.,grease=0.,dust=0.,edge=0.;
   vec3 paint=diffuseColor.rgb;
   if(jbdKind.x<.5){
    float wide=jbdKind.w;                              // one cell across, in metres
    vec2 cell=vec2((${FIRST.toFixed(3)}-l.x)/${STEP.toFixed(4)},l.z/wide+9.),id=floor(cell),f=fract(cell);
    float h=fract(sin(dot(id+seed,vec2(12.99,78.23)))*4375.5),h2=fract(h*57.3);
    vec2 near=min(f,1.-f)*vec2(${STEP.toFixed(4)},wide);
    float deep=smoothstep(-.30,-.08,l.y);              // 0 on the ribs' edge, 1 at the plate
    float corner=(1.-smoothstep(.0,.16,near.x+blot*.10))+(1.-smoothstep(.0,.13,near.y+blot*.10));
    if(ln.y>.6){
     // The plate between the ribs, and the narrow edges of the ribs.
     float floor_=smoothstep(-.16,-.10,l.y);
     soot=floor_*clamp(.30+corner*.42+broad*1.3+blot*.9+(h-.5)*.45,0.,1.);
     // Tongues of dirt hang from every cross rib.
     float tongue=smoothstep(.02,.30,run+thin*.35+.16*h2)*smoothstep(.05+.6*h,1.,f.x);
     soot=max(soot,floor_*tongue*.85);
     rust=floor_*(smoothstep(.10,.34,thin+blot*.5+run*.4)*smoothstep(.25,1.,f.x)*(.35+.65*h2)+smoothstep(.22,.38,blot+speck*.35)*.6);
     edge=1.-floor_;
    }else{
     // The sides of the ribs: grime at the root. Dust and grease lie on the ledges.
     soot=clamp(.12+deep*.55+blot*1.1+broad*.8,0.,1.);
     float ledge=step(.6,ln.x);
     dust=ledge*smoothstep(-.08,.20,blot+speck*.3)*.55;
     grease=ledge*smoothstep(.04,.24,broad+blot*.6)*.7;
     rust=smoothstep(.15,.36,thin*.7+blot*.8+deep*.06)*.6;
     edge=1.-smoothstep(-.30,-.262,l.y);
    }
    // Chains, boots and tools take the paint off the ribs' edges.
    gone=edge*smoothstep(.03,.17,blot*.6+speck*.85+grain*.4);
    // Grease thrown around the two arms of each panel.
    float arm=abs(abs(fract(l.z/(3.*wide))-.5)-1./6.)*3.*wide;
    float spot=length(vec2((l.x+2.30)*.55,arm))+blot*.35+run*.25;
    grease=max(grease,(1.-smoothstep(.10,.42,spot))*.9);
    // Exhaust that comes over the free edge and through the gaps between panels.
    float gap=min(fract(l.z/(3.*wide)),1.-fract(l.z/(3.*wide)))*3.*wide;
    soot=max(soot,(1.-smoothstep(.02,.20,gap+blot*.18))*.75);
    soot=max(soot,smoothstep(-3.55,-4.45,l.x+blot*1.3+run*.8)*.72);
    // Pit water leaves the foot of the plate rusty.
    rust=max(rust,smoothstep(-.95,-.15,l.x+blot*1.6)*smoothstep(-.06,.26,blot+speck*.5+run*.5)*.7);
    // One cell in six was painted again, cleaner and a little lighter.
    float fresh=step(.84,h)*(1.-edge)*smoothstep(.02,.05,min(near.x,near.y));
    soot*=1.-.5*fresh;paint*=1.+(h2-.5)*.22+fresh*.10;
    // The stripes stay readable.
    if(jbdKind.y>.5){soot=clamp(.16+blot*1.5+broad+run*.9,0.,.72);rust=smoothstep(.16,.32,thin+blot*.4)*.6;grease*=.3;dust=0.;gone=smoothstep(.10,.22,blot*.75+speck*.8+grain*.25);}
   }else if(jbdKind.x>1.5){
    // Pit: standing water, oil from the hydraulics, soot that falls through the gaps.
    soot=clamp(.34+broad*2.+blot*1.3+speck*.3,0.,.95);
    if(ln.y<.6)soot=max(soot,smoothstep(.0,.26,run+blot*.4)*.8);
    rust=smoothstep(.10,.32,blot+broad*.6+speck*.3)*.6;
    gone=smoothstep(.24,.34,blot*.6+speck*.9)*.5;
    grease=smoothstep(.02,.20,broad+blot*.35)*.95;
    dust=smoothstep(.10,.30,-broad+speck*.4)*.3;
   }else{
    // Arms: greasy at the joints, paint worn off where they slide and knock.
    soot=clamp(.16+blot*1.4+broad*1.2+run*.6,0.,.8);
    rust=smoothstep(.16,.36,blot+speck*.4)*.45;
    gone=smoothstep(.17,.27,blot*.45+speck+grain*.4)*.75;
    grease=smoothstep(.02,.26,broad*1.4+blot*.6)*.8;
   }
   #undef BACK
   vec3 back=paint*(1.+speck*.30+grain*.16);
   back*=mix(vec3(1.),vec3(.20,.185,.17),clamp(soot,0.,1.)*.88);
   back=mix(back,vec3(.27,.255,.225)*(1.+speck*.5),dust*.7);
   vec3 ore=mix(vec3(.105,.043,.018),vec3(.27,.105,.032),clamp(.5+speck*1.6+blot,0.,1.));
   back=mix(back,ore,clamp(rust,0.,1.)*.74);
   back=mix(back,mix(vec3(.105,.098,.092),ore*.75,smoothstep(-.05,.14,blot+grain*.4))*(1.+grain*.6),gone*.92);
   back=mix(back,vec3(.022,.019,.016),clamp(grease,0.,1.)*.72);
   diffuseColor.rgb=mix(diffuseColor.rgb,max(back,0.),raised);
   backShine=raised*(grease*.42-rust*.12-soot*.05);backBare=raised*gone;
   backSlope=raised*((mid.rg-.5)*.35+(fine.rg-.5)*.45)*(.5+rust*.8+gone*.6);
  }`)
 .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
  roughnessFactor=clamp(roughnessFactor-backShine,.24,1.);`)
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  if(raised>0.){
   vec3 across=normalize(dFdx(-vViewPosition)),up_=normalize(cross(normal,across));
   normal=normalize(normal+(normalize(cross(up_,normal))*backSlope.x+up_*backSlope.y));
  }`)
}
