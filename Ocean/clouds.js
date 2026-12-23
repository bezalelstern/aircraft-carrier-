export const clouds=`
 uniform float storm;
 float layer(vec2 p){
  mat2 rot=mat2(1.62,1.18,-1.18,1.62);
  float f=0.,w=.58;
  for(int i=0;i<5;i++){f+=w*texture2D(cloud,p).b;w*=.49;p=rot*p+.115;}
  return f;
 }
 vec3 overcast(vec3 d){
  float h=max(0.,d.y);
  vec2 wind=vec2(.006,-.0022)*time;
  vec2 uv=d.xz/(h+.09)*.051;
  float low=layer(uv+wind);
  float high=layer(uv*.69+wind*.46+.417);
  float relief=low-layer(uv+wind+vec2(.007,.005));
  float density=smoothstep(.16,.93,low*.87+high*.32);
  float gap=pow(max(0.,1.-density),2.);
  vec3 ceiling=mix(vec3(.034,.047,.069),vec3(.38,.453,.495),gap);
  ceiling+=.27*relief+.11*max(0.,high-.3);
  vec3 haze=vec3(.202,.255,.286)*(.88+.19*high);
  float curtain=texture2D(cloud,d.xz*.44+wind*.35).b;
  return mix(haze,ceiling,smoothstep(.017,.145,h+curtain*.068))*(1.-.27*curtain);
 }
`
