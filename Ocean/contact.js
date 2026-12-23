import profile from './profile.json'
import * as T from 'three'
export function widthAt(x){
 const i=profile.findIndex(v=>v[0]>=x)
 if(i<0)return .16
 if(!i)return 13.9
 const [a,b]=profile[i-1],[c,d]=profile[i]
 return b+(d-b)*(x-a)/(c-a)
}
export function widths(){
 const buf=Uint8Array.from({length:1024},(_,i)=>Math.round(widthAt(-162+317*i/1023)*10))
 const t=new T.DataTexture(buf,1024,1,T.RedFormat)
 t.minFilter=t.magFilter=T.LinearFilter;t.needsUpdate=true
 return t
}
export const hullGLSL=`
 uniform sampler2D beam,hullSlices;
 uniform mat4 intoShip;
 uniform float contactMode;
 float halfBeam(float x,float y){
  vec2 uv=(vec2(x+168.,clamp(y,-10.,12.)+10.)*2.+.5)/vec2(677.,45.);
  return texture2D(hullSlices,uv).r*25.5;
 }
 float hullGap(vec3 point){
  vec3 local=(intoShip*vec4(point,1.)).xyz;
  float w=halfBeam(local.x,local.y);
  // Open water beyond a disappearing cross section must not grow a foam line.
  float endGap=max(max(-162.-local.x,local.x-155.),0.);
  return abs(local.z)-w+endGap*(1.-smoothstep(.0,.25,w));
 }
 float sideGap(vec2 q){
  float halfWidth=texture2D(beam,vec2((q.x+162.)/317.,.5)).r*25.5;
  return max(abs(q.y)-halfWidth,max(q.x-155.,-162.-q.x));
 }
 float bell(float x){return exp(-x*x);}
`
export const bowGLSL=`
 // Height, impact, aerated crest. Sample the incoming swell on each side.
 vec3 breaker(vec2 x,float power){
  float gap=sideGap(x);
  float s=155.-x.x;
  float side=sign(x.y);
  vec2 probe=vec2(x.x+travel,x.y+side*(2.-max(0.,gap)));
  vec3 incoming=texture2D(wave,probe/(160.+13.*gpu)).rgb;
  float impact=smoothstep(-.16,.24,incoming.x+side*incoming.z*3.3+.075*sin(probe.x*.62+time*1.4+side));
  float run=max(0.,s);
  float stem=smoothstep(-2.,4.,s)*exp(-.022*run);
  float front=gap-(.38+run*.132+.65*impact);
  float core=bell(front/(1.8+run*.035));
  float lip=bell((front-.85)/(1.1+run*.032));
  float nearWall=bell(max(0.,gap)/2.3)*smoothstep(-1.,1.,s)*smoothstep(-1.,5.,x.x+162.);
  float wash=nearWall*(.18+.86*impact)*(.54+.46*cos(.37*s-time*1.15));
  float lift=stem*(core*(1.28+impact*1.55+.17*sin(probe.x*2.65+side+time*2.))-.41*bell((front-5.)/2.4));
  return vec3(power*(lift+wash)+.14*wash,impact,power*(stem*lip*(.84+.84*impact)+wash*.72));
 }
`
