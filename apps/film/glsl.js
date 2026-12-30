// Shared by the live picture and the rendered film: display curve, haze with the sun in it, hot air.
export const vertexShader = 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}'
export const optics = `
 #define tex(s,p) textureLod(s,p,0.)
 varying vec2 v;uniform sampler2D pic,depth;uniform vec2 res;uniform float near,far,seed,floorY;uniform mat4 toWorld,unproject;uniform vec3 at,sunDir,glow,drift;uniform vec4 haze,puff,puffTo;uniform vec2 hotFrom,hotTo,hot;uniform float time;
 float dist(vec2 p){float d=tex(depth,p).r*2.-1.;return 2.*near*far/(far+near-d*(far-near));}
 // Back from the display curve, so that sun and lamps are much brighter than white
 vec3 open(vec3 c){c=pow(clamp(c,0.,1.),vec3(2.2));return c/(1.10-c*1.02);}
 float h(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
 float n(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h(i),h(i+vec3(1,0,0)),f.x),mix(h(i+vec3(0,1,0)),h(i+vec3(1,1,0)),f.x),f.y),mix(mix(h(i+vec3(0,0,1)),h(i+vec3(1,0,1)),f.x),mix(h(i+vec3(0,1,1)),h(i+vec3(1,1,1)),f.x),f.y),f.z);}
 vec3 eyeRay(){vec4 e=unproject*vec4(v*2.-1.,1.,1.);return normalize(e.xyz/e.w);}
 // Occlude the lens response using the depth of the actual disc.
 // No screen-fixed ghost when the sun passes a bulkhead or the frame edge.
 uniform vec4 disc;
 vec3 solarFlare(){
  if(disc.w<=0.)return vec3(0.);
  vec2 ratio=vec2(res.x/res.y,1.),center=disc.xy;
  float edge=min(min(center.x,1.-center.x),min(center.y,1.-center.y));
  if(edge<=0.)return vec3(0.);
  float visible=0.;
  for(int i=0;i<9;i++){
   float a=float(i)*2.39996;
   vec2 q=center+disc.z*sqrt(float(i)/9.)*vec2(cos(a),sin(a))/ratio;
   visible+=smoothstep(.995,.999,dist(q)/far);
  }
  vec2 d=(v-center)*ratio, ghost=(v-(vec2(.5)-.43*(center-.5)))*ratio;
  float veil=.135*exp(-length(d)*5.2);
  float streak=.078*exp(-abs(d.y)*190.-abs(d.x)*4.9);
  float fleck=.020*exp(-dot(ghost,ghost)*490.);
  return (vec3(1.,.57,.24)*(veil+streak)+vec3(.66,.8,1.)*fleck)
    *disc.w*smoothstep(0.,.07,edge)*visible/9.;
 }
 uniform vec3 tipA,tipB,trailDir;
 uniform float mist;
 // Closest approach of the camera ray to a tapered filament in world space.
 float vapor(vec3 ray,vec3 tip,float visible){
  vec3 b=at-tip;
  float k=dot(ray,trailDir),along=clamp(dot(b,trailDir-k*ray)/max(1.e-5,1.-k*k),0.,13.);
  vec3 c=along*trailDir-b;
  float hit=dot(c,ray),r=length(c-hit*ray)/(.085+.031*along);
  if(r>2.5||hit<0.||hit>visible)return 0.;
  float grain=n(vec3(1.3*c.yz,along*.7-time*9.));
  return exp(-r*r*1.45)*(.48+.72*grain)*smoothstep(0.,1.1,along)*(1.-smoothstep(2.,13.,along));
 }
 // Haze, thicker near the deck, drifting with the wind, and exhaust between two places
 vec3 air(vec3 c,float z){
  if(haze.x+haze.y+puffTo.w+mist<=0.)return c;
  vec3 e=eyeRay(),ray=(toWorld*vec4(e,0.)).xyz;float len=min(z/max(.2,-e.z),haze.w),side=pow(max(dot(ray,sunDir),0.),6.),fog=0.,smoke=0.,walk=len/float(STEPS),from=fract(52.9829189*fract(dot(gl_FragCoord.xy+seed*5.588238,vec2(.06711056,.00583715))));
  for(int i=0;i<STEPS;i++){vec3 p=at+ray*walk*(float(i)+from);float low=exp(-max(p.y-floorY,0.)/haze.z);vec3 q=p*.16-drift*.16;float d=n(q)*.6+n(q*2.7+4.)*.3+n(q*6.1)*.1;
   fog+=(haze.x+haze.y*low*smoothstep(.36,.78,d))*walk;
   if(puffTo.w>0.&&puff.w>0.){vec3 ab=puffTo.xyz-puff.xyz;float t=clamp(dot(p-puff.xyz,ab)/dot(ab,ab),0.,1.),g=length(p-puff.xyz-ab*t)/(puff.w*(1.+2.2*t));smoke+=exp(-g*g*2.)*smoothstep(.30,.72,n(p*.55-drift*.9)*.65+n(p*1.7-drift*2.)*.35)*puffTo.w*walk*(1.-.55*t);}}
  if(mist>0.){
   float visible=z/max(.05,-e.z);
   float cloud=vapor(ray,tipA,visible)+vapor(ray,tipB,visible);
   c=mix(c,vec3(1.,.91,.78)*(.95+side),mist*cloud);
  }
  return mix(c,glow*(.32+2.4*side),1.-exp(-fog-smoke))+solarFlare();}
 // Air behind the engines bends the picture, as in the lens of the viewer
 float wave(vec2 p){return n(vec3(p,1.7))-.5;}
 uniform vec2 jetZ;
 vec2 bend(vec2 uv){
  if(hot.x<=0.)return uv;
  vec2 k=vec2(res.x/res.y,1.),p=(uv-hotFrom)*k,d=(hotTo-hotFrom)*k;
  float u=dot(p,d)/max(dot(d,d),1.e-6),s=clamp(u,0.,1.);
  float w=max(.0001,hot.y)*(.69+1.13*s),r=length(p-d*s)/w;
  if(r>2.6||u<-.08)return uv;
  // Perspective-correct plume depth. Keep nearby people and the aircraft
  // steady even where they overlap the projected exhaust.
  float z=jetZ.x*jetZ.y/max(.001,mix(jetZ.y,jetZ.x,s));
  float a=hot.x*exp(-1.46*r*r)*(1.-.68*s)*smoothstep(-.08,.08,u)*smoothstep(-.25,.65,dist(uv)-z);
  vec2 flow=d/max(.0001,length(d)),q=p/max(.0001,hot.y)*2.7-flow*time*10.;
  vec2 f=vec2(wave(q),wave(q.yx+7.3));
  vec2 fine=q*2.18+flow*time*6.+.74*f;
  vec2 delta=(f+.43*vec2(wave(fine+3.),wave(fine.yx)))*a*min(.006,hot.y*.078)/k;
  return uv+delta*smoothstep(-.25,.65,dist(uv+delta)-z);
 }
`
// The same look as grade.py. gold: 0 keeps the colors, 1 is the film.
export const grading = `
 uniform float exposure,contrast,pivot,keep,vignette,gold,grain;
 vec3 develop(vec3 x,vec2 uv,float noise){
  x*=exposure;float y=max(dot(x,vec3(.2126,.7152,.0722)),1e-5),k=pow(y/pivot,contrast)*pivot,t=k*(1.+k/9.)/(1.+k);
  vec3 m=mix(vec3(t),vec3(min(1.24*pow(t,.88),1.2),.86*pow(t,1.12),.36*pow(t,1.6)),gold),col=min(x/y*t,vec3(1.3))*mix(vec3(1.),vec3(1.04,.92,.55),gold),o=mix(m,col,mix(.88,keep,gold));
  vec2 c=uv*2.-1.;o*=1.-vignette*min(c.x*c.x*.75+c.y*c.y*.45,1.);
  o=pow(clamp(o,0.,1.),vec3(1./2.2));return o+noise*grain*(1.-.6*dot(o,vec3(.333)));}
`
