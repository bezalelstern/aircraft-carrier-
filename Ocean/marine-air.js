// Metres above mean sea level. Integrating (1 + h / H)^-2 along a
// straight line gives the product of the endpoint factors, even on a
// level ray. The second, thinner component reaches above the marine layer.
export const marineAir = `
 float marineColumn(float eye, float endHeight){
  return 1. / ((1.+max(eye,0.)/330.)*(1.+max(endHeight,0.)/330.));
 }
 float marineForward(vec3 ray, vec3 sunDir){
  // Low sun angles on the horizon still look warmer on the sunward side.
  float toward=clamp(.5+.71*dot(ray.xz,sunDir.xz),0.,1.);
  return toward*toward*toward;
 }
 float marineOpacity(float metres,float column,float forwardLight,float cloud){
  float path=max(metres-30.,0.)*smoothstep(30.,115.,metres);
  float extinction=.000024+column*(.000052+.000033*forwardLight+.00018*cloud);
  return 1.-exp(-path*extinction);
 }
 vec3 marineTint(float forwardLight,float cloud){
  vec3 clearAir=mix(vec3(.265,.455,.704),vec3(.615,.676,.746),forwardLight);
  return mix(clearAir,vec3(.39,.49,.566),cloud);
 }
 vec3 marineHorizon(vec3 panoramaColor,float forwardLight,float cloud){
  return mix(panoramaColor,marineTint(forwardLight,cloud),.43)+vec3(.071,.034,.006)*forwardLight*(1.-cloud);
 }
`

// Golden Haze. Its warm fog belongs to the sky around the sun. Away from the sun that sky is
// grey, and a ship in warm fog seemed to glow in front of it. Display values, like fogColor.
export const eveningHaze = `
 vec3 hazeToward(vec3 warm,vec3 ray,vec3 sunDir,float turn){
  float side=smoothstep(.15,.95,dot(normalize(ray.xz+vec2(.00001)),normalize(sunDir.xz+vec2(.00001))));
  return mix(warm,vec3(.475,.475,.465),turn*(1.-side));
 }
`

// Reuse the standard material's view vector. Blend display-linear light
// after ACES, before the output conversion. Leave the renderer's original
// fog chunk in place for the transition to storms and the evening.
export function shipAir(root,weight,solar,cloud,turn={value:0}){
 const seen=new Set()
 root.traverse(o=>{
  if(!o.isMesh || o.isShade)return
  for(const m of [o.material].flat()){
   if(!m.isMeshStandardMaterial || !m.fog || seen.has(m))continue
   seen.add(m)
   const prior=m.onBeforeCompile
   const key=m.customProgramCacheKey()
   m.customProgramCacheKey=()=>key+' marine'
   m.onBeforeCompile=function(shader,renderer){
    prior.call(this,shader,renderer)
    Object.assign(shader.uniforms,{airWeight:weight,airSun:solar,airCloud:cloud,hazeTurn:turn})
    shader.fragmentShader=marineAir+eveningHaze+`
     uniform float airWeight,airCloud,hazeTurn;
     uniform vec3 airSun;
    `+shader.fragmentShader.replace('#include <colorspace_fragment>',`
     if(airWeight>0. && dot(vViewPosition,vViewPosition)>900.){
      vec3 toSurface=-vViewPosition*mat3(viewMatrix);
      float metres=length(toSurface);
      float column=marineColumn(cameraPosition.y,cameraPosition.y+toSurface.y);
      float forwardLight=marineForward(toSurface/metres,airSun);
      float veil=marineOpacity(metres,column,forwardLight,airCloud);
      gl_FragColor.rgb=mix(gl_FragColor.rgb,marineTint(forwardLight,airCloud),airWeight*veil);
     }
     #include <colorspace_fragment>`).replace('#include <fog_fragment>',`
     #ifdef USE_FOG
      vec3 hazeColor=hazeTurn>0. ? hazeToward(fogColor,-vViewPosition*mat3(viewMatrix),airSun,hazeTurn) : fogColor;
      #define fogColor hazeColor
     #endif
     #include <fog_fragment>
     #undef fogColor`)
   }
  }
 })
}
