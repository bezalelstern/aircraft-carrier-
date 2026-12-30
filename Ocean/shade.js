// The ship's own shadow map, looked up at the displaced water surface. A wide
// rotated disc blurs the edge, because light spreads inside the water.
// The twelve points of the disc are fixed. Each pixel turns all of them by one angle of its own.
const disc=Array.from({length:12},(_,i)=>{const r=Math.sqrt((i+.5)/12),a=2.3999632*i;return `vec2(${(Math.cos(a)*r).toFixed(7)},${(Math.sin(a)*r).toFixed(7)})`})
export const shade=`
 const vec2 shadeDisc[12]=vec2[12](${disc});
 #include <packing>
 uniform sampler2D castMap;uniform mat4 castMatrix;uniform float castOn,castBias;uniform vec2 castSpread;
 float shipShade(vec3 at){
  // In the full storm by day nothing reads it.
  if(castOn<.5||storm>=1.&&night<=0.)return 0.;
  vec4 c=castMatrix*vec4(at,1.);
  vec3 s=c.xyz/c.w;
  if(min(s.x,s.y)<.004||max(s.x,s.y)>.996)return 0.;
  // Low sun throws the shadow far beyond the depth range of the map.
  s.z=min(s.z,.9999);
  float spin=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float dark=0.,c1=cos(spin),s1=sin(spin);
  mat2 whirl=mat2(c1,s1,-s1,c1);
  for(int i=0;i<12;i++)dark+=step(unpackRGBAToDepth(textureLod(castMap,s.xy+whirl*shadeDisc[i]*castSpread,0.)),s.z-castBias);
  return dark/12.;
 }`
