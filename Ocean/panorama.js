// Northern hemispheres of two Poly Haven panoramas. Encoded as sqrt(radiance/4).
// Keep the high-energy sun analytical. Fixed reflection LOD suppresses seam
// artifacts when adjacent pixels lie across the longitude wrap.
export const panorama=`
 uniform sampler2D daySky,rainSky;
 vec3 panoramaAt(vec3 ray,float k,float level){
  float az=atan(ray.z,ray.x)*.159154943;
  float v=acos(clamp(ray.y,.0,1.))*.636619772;
  vec3 raw=textureLod(daySky,vec2(az+.5363,v),level).rgb;
  vec3 day=raw*raw*4.;
  day=1.-exp(-day*vec3(1.38,1.51,1.61));
  vec3 grey=textureLod(rainSky,vec2(az+.183,v),level).rgb;
  float cloud=dot(grey*grey*4.,vec3(.2,.68,.12));
  float depth=smoothstep(.21,.70,cloud);
  vec3 front=mix(vec3(.015,.027,.043),vec3(.32,.397,.46),depth*depth);
  return mix(day,front,k);
 }`
