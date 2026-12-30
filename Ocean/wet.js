// Rain and sea water on the ship. Level steel gets a water film with shallow
// puddles: darker paint, a smoother surface and flatter normals. The hull is
// wet up to the height that waves and spray reach.
export function wetness(root,shared){
 const uniforms={residualWet:{value:0},wet:{value:0},time:shared.time,intoShip:shared.intoShip,wetNoise:shared.detail}
 const edit=shader=>{
  Object.assign(shader.uniforms,uniforms)
  shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
   varying vec3 aboard;uniform mat4 intoShip;`).replace('#include <project_vertex>',`#include <project_vertex>
   vec4 placed=vec4(transformed,1.);
   #ifdef USE_INSTANCING
    placed=instanceMatrix*placed;
   #endif
   aboard=(intoShip*modelMatrix*placed).xyz;`)
  shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`#include <common>
   varying vec3 aboard;uniform float wet,time,residualWet;uniform sampler2D wetNoise;`)
  .replace('#include <map_fragment>',`#include <map_fragment>
   vec3 steel=normalize(cross(dFdx(aboard),dFdy(aboard)));
   float level=smoothstep(.72,.97,abs(steel.y));
   float broad=texture2D(wetNoise,aboard.xz/61.).b*.62+texture2D(wetNoise,aboard.zx/17.).b*.38;
   float puddle=level*smoothstep(.48,.60,broad+.12*(wet-1.))*(1.-smoothstep(20.1,20.4,aboard.y));
   float reach=mix(.7,8.5,wet)+(broad-.5)*mix(1.,9.,wet);
   float washed=(1.-level)*(1.-smoothstep(reach-1.,reach+2.2,aboard.y));
   float film=max(wet*mix(.55,1.,level),washed);
   // Leftover rain collects in shallow pockets on the flight deck.
   // Use ship coordinates so the patches follow the heave and roll.
   if(residualWet>0.){
    float deck=level*smoothstep(19.65,19.96,aboard.y)*(1.-smoothstep(20.12,20.36,aboard.y));
    float pool=smoothstep(.465,.605,broad);
    float left=deck*residualWet*(.27+1.26*pool);
    film=max(film,min(1.,left));
    puddle=max(puddle,pool*deck*smoothstep(.0,.45,residualWet));
   }
   // The hangar stays dry.
   if(aboard.y>9.2&&aboard.y<17.45&&abs(aboard.z)<13.&&aboard.x>39.&&aboard.x<223.)film=0.;
   diffuseColor.rgb*=1.-film*mix(.40,.55,max(puddle*wet,washed*.3));`)
  .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
   roughnessFactor=mix(roughnessFactor,mix(mix(.52,.64,level),.14,puddle),film);`)
  .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   metalnessFactor*=1.-.8*film*level;`)
  // Non-skid is coarse, so a film on it never mirrors the sky like a sheet.
  .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
   material.specularF90*=1.-film*level*mix(.82,.50,puddle);`)
  .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
   vec3 shaken=nonPerturbedNormal;
   // Drops only in real rain. In the gentle swell the film is so thin that they turn nothing.
   if(wet>.08){
    vec2 drops=texture2D(wetNoise,aboard.xz*.41+vec2(.7,-.5)*time).rg+texture2D(wetNoise,aboard.zx*.53-vec2(.6,.8)*time).gr-1.;
    shaken=normalize(shaken+mat3(viewMatrix)*vec3(drops.x,0.,drops.y)*.085*wet*level);
   }
   if(film>0.)normal=normalize(mix(normal,shaken,film*mix(.45,.96,puddle)));`)
 }
 const seen=new Set()
 root.traverse(o=>{
  if(!o.isMesh||o.isShade)return
  for(const m of [o.material].flat()){
   if(seen.has(m)||m.userData.dry)continue
   seen.add(m)
   // Keep an earlier edit, such as the aircraft numbers, and its own program.
   const own=Object.hasOwn(m,'onBeforeCompile')?m.onBeforeCompile:null
   m.onBeforeCompile=shader=>{own?.(shader);edit(shader)}
   m.customProgramCacheKey=()=>'wet '+(m.userData.variant||'')
  }
 })
 // The deck wets in seconds and dries over about half a minute.
 // Residual surface moisture is visual only. It does not start rain
 // or change how much water the real weather leaves behind.
 let rainWet=0,deckWet=0
 const soak=(storm,dt,seek,residual=0)=>{
  const goal=Math.min(1,Math.max(0,(storm-.22)/.45)),rate=goal>rainWet?4:28
  rainWet=seek?goal:rainWet+(goal-rainWet)*(1-Math.exp(-dt/rate))
  // Only real rain creates running drops or a wet hull.
  uniforms.wet.value=rainWet
  deckWet=Math.max(rainWet,residual)
  // Do not subtract fresh rain from existing puddles. Fade their extra
  // footprint only once the rain film covers even the deepest pools.
  uniforms.residualWet.value=residual*Math.min(1,(1-rainWet)*8)
 }
 soak.level=()=>deckWet
 return soak
}
