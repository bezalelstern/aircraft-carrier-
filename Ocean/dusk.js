// The analytical sun and water share one world-space direction.
// 0.599853515625 - (-147/360), wrapped to one turn.
export const duskGLSL=`
 uniform sampler2D sunsetMap;
 uniform float dusk;
 uniform vec3 solar;
 float sunVisible(float k){return 1.-smoothstep(.08,.96,k);}
 vec3 amberSky(vec3 d,float level){
  float az=atan(d.z,d.x)*.159154943+.008186849;
  float v=acos(clamp(d.y,0.,1.))*.636619772;
  vec3 sampleSky=textureLod(sunsetMap,vec2(az,v),level).rgb;
  vec3 radiance=(exp2(sampleSky*6.)-1.)*.125;
  float horizon=exp(-max(0.,d.y)*4.);
  vec3 exposed=radiance*mix(vec3(.26,.27,.385),vec3(.91,.39,.207),horizon);
  return 1.-exp(-exposed);
 }
 vec3 twilight(vec3 d,float k,float level){
  vec3 raw=amberSky(d,level);
  float fwd=max(0.,dot(normalize(d.xz+vec2(.00001)),normalize(solar.xz)));
  vec3 veil=vec3(.19,.117,.134)+vec3(.5,.156,.026)*pow(fwd,8.);
  raw=mix(veil,raw,smoothstep(0.,.055,d.y)*.95+.05);
  return mix(raw,vec3(.098,.112,.155)+.17*raw,k*.76);
 }`
