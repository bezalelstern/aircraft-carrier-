// The ship's own shadow map, looked up at the displaced water surface. A wide
// rotated disc blurs the edge, because light spreads inside the water.
export const shade=`
 #include <packing>
 uniform sampler2D castMap;uniform mat4 castMatrix;uniform float castOn,castBias;uniform vec2 castSpread;
 float shipShade(vec3 at){
  if(castOn<.5)return 0.;
  vec4 c=castMatrix*vec4(at,1.);
  vec3 s=c.xyz/c.w;
  if(min(s.x,s.y)<.004||max(s.x,s.y)>.996)return 0.;
  // Low sun throws the shadow far beyond the depth range of the map.
  s.z=min(s.z,.9999);
  float spin=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
  float dark=0.;
  for(int i=0;i<12;i++){
   float r=sqrt((float(i)+.5)/12.),a=2.3999632*float(i)+spin;
   dark+=step(unpackRGBAToDepth(texture2D(castMap,s.xy+vec2(cos(a),sin(a))*r*castSpread)),s.z-castBias);
  }
  return dark/12.;
 }`
