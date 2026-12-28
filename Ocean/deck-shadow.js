import * as T from 'three'

// One scalar for both moving and instanced contact patches. Leave the original
// coverage intact for dusk, night and storm, including the fade during liftoff.
export const contactLight={value:0}
export function contactMaterial(material,tractor=false){
 material.onBeforeCompile=shader=>{
  shader.uniforms.contactLight=contactLight
  shader.fragmentShader='uniform float contactLight;\n'+shader.fragmentShader.replace('#include <map_fragment>',`
   vec4 patchSample=texture2D(map,vMapUv);
   float edgeAlpha=${tractor?'patchSample.r':'sqrt(patchSample.a)'};
   diffuseColor.rgb=vec3(0.);
   diffuseColor.a*=mix(patchSample.a,edgeAlpha,contactLight);
  `)
 }
 material.customProgramCacheKey=()=>tractor?'tractor-contact':'wheel-contact'
 return material
}

// Use the existing map. The contact core stays sharp when the camera is on
// deck and blends back to the wider PCF kernel from a distance.
export function deckDetail({x,y,z},size){
 const distance=Math.hypot(Math.max(0,Math.abs(x)-166),y-20,Math.max(0,Math.abs(z)-40))
 return (1-T.MathUtils.smoothstep(distance,8,58))*T.MathUtils.smoothstep(size,1024,2048)
}

// Local coordinates relative to the centre of the tractor body. Keep the
// broad chassis shadow soft, with four denser patches around the axles.
export function tractorShade(x,z){
 const axle=Math.abs(Math.abs(x)-.94),side=Math.abs(Math.abs(z)-.70)
 const tire=1-T.MathUtils.smoothstep(Math.hypot(axle/.48,side/.34),.19,1)
 const body=(1-T.MathUtils.smoothstep(Math.abs(x),.88,1.94))*(1-T.MathUtils.smoothstep(Math.abs(z),.28,1.16))
 return .61*body+(.95-.61*body)*tire
}
