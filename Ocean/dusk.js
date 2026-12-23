// The analytical sun and water share one world-space direction.
// 0.599853515625 - (-147/360), wrapped to one turn.
export const duskGLSL=`
 uniform sampler2D sunsetMap;
 uniform float dusk;
 uniform vec3 solar;
 // Keep open sky over the gentle swell. A storm closes in later.
 float cover(float k){return mix(k,smoothstep(.19,.81,k),.72);}
 float sunVisible(float k){return 1.-smoothstep(.08,.96,k);}
 vec3 amberSky(vec3 d,float level){
  float az=atan(d.z,d.x)*.159154943+.008186849;
  float v=acos(clamp(d.y,0.,1.))*.636619772;
  vec3 sampleSky=textureLod(sunsetMap,vec2(az,v),level).rgb;
  vec3 radiance=(exp2(sampleSky*6.)-1.)*.125;
  float horizon=exp(-max(0.,d.y)*4.);
  vec3 exposed=radiance*mix(vec3(.11,.115,.23),vec3(.66,.192,.098),horizon);
  // Compress the brightest cloud edges, leaving headroom for the disc.
  vec3 sky=1.-exp(-exposed);
  return sky*vec3(1.,.82,.81);
 }
 vec3 twilight(vec3 d,float k,float level){
  vec3 raw=amberSky(d,level);
  float fwd=max(0.,dot(normalize(d.xz+vec2(.00001)),normalize(solar.xz)));
  vec3 veil=vec3(.16,.085,.108)+vec3(.69,.114,.009)*pow(fwd,8.);
  raw=mix(veil,raw,smoothstep(0.,.045,d.y)*.86+.14);
  return mix(raw,vec3(.098,.112,.155)+.081*raw,cover(k)*.91);
 }
 vec3 eveningAir(vec3 original,vec3 d,float k,float level){
  vec3 evening=twilight(d,k,level);
  vec3 cloudy=original*vec3(.71,.57,.67)+evening*.24;
  return mix(evening,cloudy,cover(k)*.87);
 }`

// In ship space, intersect a low solar ray with a softened flight-deck
// envelope. The second slab casts the wider deck shadow only near 19 m.
export const glitterGLSL=`
 float sunOcclusion(vec3 p, vec3 toward){
  vec3 a=(intoShip*vec4(p,1.)).xyz;
  vec3 d=(intoShip*vec4(toward,0.)).xyz;
  float t=clamp(-a.z/(abs(d.z)<.001?.001:d.z),.0,220.);
  vec3 b=a+t*d;
  float width=20.5-14.*smoothstep(79.,161.,b.x);
  float hull=max(abs(b.z)-width,max(abs(b.x)-156.,b.y-18.));
  float s=clamp((18.7-a.y)/max(d.y,.015),0.,270.);
  vec3 deck=a+d*s;
  float shade=max(abs(deck.z)-31.,abs(deck.x)-162.);
  return smoothstep(-1.5,3.,min(hull,shade));
 }
 vec3 sunsetSea(vec3 p,vec3 V,vec3 N,vec3 R,float f,float storm,float resolve,
                float hullWeight,vec3 reflected,float occlusion,vec3 through){
  vec3 env=twilight(vec3(R.x,abs(R.y),R.z),storm,mix(4.3,2.55,resolve));
  vec3 shade=vec3(.006,.017,.048)+through*vec3(.34,.21,.23);
  // Keep deep blue troughs under the orange sky at grazing angles.
  vec3 body=mix(shade,env,.035+.63*f);
  body*=mix(vec3(.68,.81,1.),vec3(1.),smoothstep(.28,.94,f));
  body=mix(body,reflected,.69*hullWeight)*occlusion;
  // Each moving normal reflects the same world-space disc. A broad lobe
  // covers unresolved ripples. A narrow lobe produces broken highlights.
  float spec=clamp(dot(solar,R),0.,1.);
  float lit=sunVisible(storm)*sunOcclusion(p,solar)*occlusion;
  float roughness=mix(.031,.051,resolve)+storm*.044;
  float core=exp((spec-1.)/(roughness*roughness));
  float halo=pow(spec,75.);
  float forward=max(0.,dot(normalize(-V.xz),normalize(solar.xz)));
  float glitter=(core*(1.46+2.05*resolve)+halo*.124)*smoothstep(-.05,.09,R.y);
  body+=lit*vec3(1.,.377,.088)*(glitter+.038*pow(forward,9.));
  return body;
 }`
