// Northern hemispheres of two Poly Haven panoramas. Encoded as sqrt(radiance/4).
// Keep the high-energy sun analytical. Fixed reflection LOD suppresses seam
// artifacts when adjacent pixels lie across the longitude wrap.
export const panorama=`
 uniform float skyCover;
 uniform sampler2D daySky,rainSky;
 vec3 panoramaAt(vec3 ray,float k,float level){
  float az=atan(ray.z,ray.x)*.159154943;
  float v=acos(clamp(ray.y,.0,1.))*.636619772;
  // Compress haze at the horizon, preserving the zenith and sun direction.
  v-=.09*smoothstep(.62,1.,v);
  vec3 raw=textureLod(daySky,vec2(az+.5363,v),level).rgb;
  vec3 day=raw*raw*4.;
  day=1.-exp(-day*vec3(1.42,1.85,2.64));
  // Use the same altitude gradient and cloud shoulder for direct views,
  // reflections and the filtered sky light. Leave the horizon seam alone.
  float clearDay=(1.-dusk)*(1.-smoothstep(.32,.94,k));
  float altitude=smoothstep(.025,.47,ray.y);
  float cloudLight=smoothstep(.33,.81,day.r);
  vec3 blue=day*mix(vec3(.58,.86,.94),vec3(.27,.72,.89),altitude);
  vec3 sunlit=mix(blue,vec3(1.,.987,.97),cloudLight*.84);
  day=mix(day,sunlit,clearDay*smoothstep(.015,.14,ray.y));
  vec3 grey=textureLod(rainSky,vec2(az+.842,v),level).rgb;
  float cloud=dot(grey*grey*4.,vec3(.2,.68,.12));
  float depth=smoothstep(.285,.55,cloud);
  vec3 front=mix(vec3(.013,.021,.037),vec3(.39,.455,.51),depth*depth);
  return mix(day,front,skyCover);
 }
 // Blend both sides of the horizon through a low-frequency slice of the panorama.
 vec3 horizonAir(vec3 d,vec3 haze,float k){
   vec3 distant=panoramaAt(vec3(d.x,.035,d.z),k,4.6);
   return mix(haze,distant,mix(.38,.46,k));
 }`
