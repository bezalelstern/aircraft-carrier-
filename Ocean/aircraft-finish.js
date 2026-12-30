import {Vector4} from 'three'

// The paint and hardware belong to the aircraft. Only the reflected light
// changes with the clock. The moon vector also carries cloud transmission.
export const aircraftLight={evening:{value:0},day:{value:0},night:{value:0},moon:{value:new Vector4(0,1,0,0)}}

function aircraft(shader,glass=false){
 shader.uniforms.flightNight=aircraftLight.night
 shader.fragmentShader='#define FORD_AIRCRAFT\nuniform float flightNight;\n'+shader.fragmentShader
 if(glass){
  shader.uniforms.flightEvening=aircraftLight.evening
  shader.uniforms.flightSun=aircraftLight.day
  shader.uniforms.flightMoon=aircraftLight.moon
  shader.fragmentShader='#define FORD_CANOPY\nuniform float flightSun,flightEvening; uniform vec4 flightMoon;\n'+shader.fragmentShader
 }
}

// Use the environment radiance already computed by MeshStandardMaterial.
// The back of the pane and the HUD must not turn into a mirror in the cockpit.
export function glazing(material){
 const old=Object.hasOwn(material,'onBeforeCompile')?material.onBeforeCompile:null
 material.customProgramCacheKey=()=>old?'parked-canopy':'flight-glass'
 material.onBeforeCompile=s=>{
  old?.(s)
  aircraft(s,true)
  s.fragmentShader=s.fragmentShader
   .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    float exterior=gl_FrontFacing?smoothstep(1.25,2.65,length(vViewPosition)):0.;
    float outerPane=exterior*flightSun;
    float darkPane=exterior*flightNight;
    float sunsetPane=exterior*flightEvening;
    roughnessFactor=mix(roughnessFactor,.068,outerPane+darkPane+sunsetPane);`)
   .replace('#include <opaque_fragment>',`
    vec3 paneEye=normalize(vViewPosition);
    float paneEdge=pow(1.-clamp(dot(paneEye,normal),0.,1.),4.);
    vec3 reflectedRay=inverseTransformDirection(reflect(-paneEye,normal),viewMatrix);
    float above=smoothstep(-.09,.13,reflectedRay.y);
    vec3 skyTint=mix(vec3(.29,.35,.41),vec3(.57,.77,.98),above);
    vec3 highlight=reflectedLight.directSpecular;
    vec3 coating=radiance*skyTint*(.52+.31*paneEdge)+highlight*1.8;
    float opacityDay=clamp(.19+.11*above+.52*paneEdge+max3(highlight),.19,.91);
    diffuseColor.a=mix(diffuseColor.a,opacityDay,outerPane);
    outgoingLight=mix(outgoingLight,coating,outerPane);
    if(sunsetPane>0.){
     // The evening environment already contains the warm solar aureole.
     // Use its direction and the shadowed specular term, not a painted stripe.
     vec3 glassTint=mix(vec3(.38,.47,.54),vec3(.83,.90,.98),above);
     vec3 sunsetCoat=radiance*glassTint*(.44+.58*paneEdge);
     sunsetCoat+=min(1.78*highlight,vec3(2.4));
     float opacityEvening=clamp(.16+.07*above+.44*paneEdge+.24*max3(sunsetCoat),.16,.81);
     diffuseColor.a=mix(diffuseColor.a,opacityEvening,sunsetPane);
     outgoingLight=mix(outgoingLight,sunsetCoat,sunsetPane);
    }
    if(darkPane>0.){
     // The real directional specular term carries the aircraft shadow.
     // Broaden the lunar glint on the curved pane without lighting the HUD.
     float alignment=clamp(dot(reflectedRay,flightMoon.xyz),0.,1.);
     float lunar=flightMoon.w*(.26*pow(alignment,110.)+1.7*pow(alignment,1100.));
     vec3 reflectedSky=radiance*vec3(.43,.66,.96)*(.23+.48*above+.62*paneEdge);
     vec3 silver=vec3(.51,.69,1.)*lunar;
     vec3 nightCoat=reflectedSky+min(highlight*2.1,vec3(2.))+silver;
     float opacityNight=clamp(.15+.08*above+.41*paneEdge+.55*max3(nightCoat),.15,.86);
     diffuseColor.a=mix(diffuseColor.a,opacityNight,darkPane);
     outgoingLight=mix(outgoingLight,nightCoat,darkPane);
    }
    #include <opaque_fragment>`)
 }
}

// Use the decal cell as a stable paint batch across instancing, towing,
// LOD swaps and the rigged jet. Never key the finish by instance index.
export function fighterPaint(s){
 aircraft(s)
 s.vertexShader=s.vertexShader.replace('#include <common>',`#include <common>
  varying vec3 airframePoint;`).replace('#include <begin_vertex>',`#include <begin_vertex>
  airframePoint=position;`)
 s.fragmentShader=s.fragmentShader.replace('#include <common>',`#include <common>
  varying vec3 airframePoint;`)
 .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
  float age=fract(dot(vModex,vec2(1.87,4.57))+.21);
  float value=dot(diffuseColor.rgb,vec3(.24,.67,.09));
  float paintBand=smoothstep(.025,.17,value)*(1.-smoothstep(.52,.76,value))*(1.-metalnessFactor);
  // The supplied roughness atlas follows panel boundaries and rivets.
  float panel=clamp((roughnessFactor-.63)*2.,-.45,.55);
  float paintWeight=paintBand;
  vec3 finish=mix(vec3(.60,.65,.71),vec3(.89,.88,.86),age);
  diffuseColor.rgb*=mix(vec3(1.),finish*(1.+.21*panel),paintWeight);
  roughnessFactor=mix(roughnessFactor,clamp(.53+.42*panel+.08*age,.36,.86),paintWeight);
  // Twin hot sections on either side of the tail. Keep the outer fins,
  // moving control surfaces and insignia clear of the exhaust staining.
  vec2 radial=vec2(abs(airframePoint.z)-.51,airframePoint.y-2.11);
  float hot=(1.-smoothstep(-5.72,-3.72,airframePoint.x))*
            (1.-smoothstep(.51,1.03,length(radial)));
  float soot=hot*clamp(.44-.24*panel+.24*age,.18,.83);
  diffuseColor.rgb*=mix(vec3(1.),vec3(.53,.45,.39),soot);
  roughnessFactor=mix(roughnessFactor,.39+.19*panel,hot*.68);
  metalnessFactor=mix(metalnessFactor,.62,hot*.67);`)
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
  if(paintWeight>0.)normal=normalize(normal+(normal-nonPerturbedNormal)*(.38*paintWeight));`)
}

// Painted struts, polished hydraulics and supporting aircraft use their own
// packed material maps. No additional texture or pass is needed.
export function hardware(material,gear){
 material.userData.variant=gear?'oleo':'airwing-finish'
 material.customProgramCacheKey=()=>material.userData.variant
 material.onBeforeCompile=s=>{
  aircraft(s)
  s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
   float bareMetal=smoothstep(.14,.7,metalnessFactor);
   float trim=${gear?'1.':'.63'};
   float joint=1.-smoothstep(.12,.56,dot(diffuseColor.rgb,vec3(.23,.65,.12)));
   diffuseColor.rgb*=1.-trim*(.11+.18*joint)*(1.-.72*bareMetal);
   roughnessFactor=mix(roughnessFactor,clamp(roughnessFactor-.075-.16*bareMetal,.22,.89),trim);`)
 }
}
