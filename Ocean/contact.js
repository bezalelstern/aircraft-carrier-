import profile from './profile.json' with {type:'json'}
export function widthAt(x){
 const i=profile.findIndex(v=>v[0]>=x)
 if(i<0)return .16
 if(!i)return 13.9
 const [a,b]=profile[i-1],[c,d]=profile[i]
 return b+(d-b)*(x-a)/(c-a)
}
// Half the width of the hull at the waterline, 1024 steps from stern to bow.
export const widths=()=>Uint8Array.from({length:1024},(_,i)=>Math.round(widthAt(-162+317*i/1023)*10))
// The hull maps have no smaller copies: textureLod(..., 0.) reads the same as texture2D, and the
// graphics card may skip it inside a condition.
export const hullGLSL=`
 // Rows 0 to 44: hull sections. Row 45: widths(). See sections.js.
 uniform sampler2D hullSlices;
 uniform mat4 intoShip;
 uniform float contactMode;
 uniform sampler2D loadsMap;
 vec4 loadAt(vec2 x){
  return textureLod(loadsMap,vec2((x.x+162.5)/319.,x.y<0.?.25:.75),0.);
 }
 float halfBeam(float x,float y){
  vec2 uv=(vec2(x+168.,clamp(y,-10.,12.)+10.)*2.+.5)/vec2(1024.,46.);
  return textureLod(hullSlices,uv,0.).r*25.5;
 }
 float hullGap(vec3 point){
  vec3 local=(intoShip*vec4(point,1.)).xyz;
  float w=halfBeam(local.x,local.y);
  // Open water beyond a disappearing cross section must not grow a foam line.
  float endGap=max(max(-162.-local.x,local.x-155.),0.);
  return abs(local.z)-w+endGap*(1.-smoothstep(.0,.25,w));
 }
 float sideGap(vec2 q){
  float halfWidth=textureLod(hullSlices,vec2((q.x+162.)/317.,45.5/46.),0.).r*25.5;
  return max(abs(q.y)-halfWidth,max(q.x-155.,-162.-q.x));
 }
 float bell(float x){return exp(-x*x);}
`
export const bowGLSL=`
 // The long wave a hull makes along her own side. Its length follows from the
 // speed alone: 2 pi v^2 / g, 82 m at 22 knots. Crest near the bow, hollow aft.
 float hullWave(vec2 x){
  float v=knots*.51444,k=9.81/max(9.,v*v),s=155.-x.x;
  float along=smoothstep(-8.,8.,s)*exp(-max(0.,s)/300.)*smoothstep(-185.,-150.,x.x);
  return contactMode*.0040*v*v*smoothstep(4.,9.,v)*cos(k*(s-9.))*along*exp(-max(0.,sideGap(x))/38.);
 }
 // How far the open water moves from one pixel to the next. A shader that draws pixels sets both.
 #ifdef WATER_STEPS
  vec2 stepX,stepY;
  #define PROBE(at,swap,scale) textureGrad(wave,at,vec2(stepX.x,gap>0.?0.:stepX.y).swap/(scale),vec2(stepY.x,gap>0.?0.:stepY.y).swap/(scale))
 #else
  #define PROBE(at,swap,scale) texture2D(wave,at)
 #endif
 // Height, impact, aerated crest. Sample the incoming swell on each side.
 vec3 breaker(vec2 x,float power){
  // Beyond this box the crest is under 3 mm high and carries no foam.
  if(abs(x.y)>65.||x.x>175.||x.x< -185.)return vec3(0.);
  float gap=sideGap(x);
  float s=155.-x.x;
  float side=sign(x.y);
  vec2 probe=vec2(x.x+travel,x.y+side*(2.-max(0.,gap)));
  vec3 incoming=PROBE(probe/(160.+13.*gpu),xy,160.+13.*gpu).rgb;
  float impact=smoothstep(-.16,.24,incoming.x+side*incoming.z*3.3+.075*sin(probe.x*.62+time*1.4+side));
  float run=max(0.,s);
  float stem=smoothstep(-2.,4.,s)*exp(-.022*run);
  float front=gap-(.38+run*.132+.65*impact);
  float core=bell(front/(1.8+run*.035));
  float lip=bell((front-.85)/(1.1+run*.032));
  float nearWall=bell(max(0.,gap)/2.3)*smoothstep(-1.,1.,s)*smoothstep(-1.,5.,x.x+162.);
  float wash=nearWall*(.18+.86*impact)*(.54+.46*cos(.37*s-time*1.15));
  float lift=stem*(core*(1.28+impact*1.55+.17*sin(probe.x*2.65+side+time*2.))-.41*bell((front-5.)/2.4));
  if(contactMode>.5 && x.x> -163. && x.x<166. && abs(x.y)<65.){
   vec4 hit=loadAt(x);
   float g=hullGap(vec3(x.x,hit.b,x.y));
   float u=hit.r,n=impact-.5;
   float spike=clamp(PROBE(probe.yx/37.+.021*time,yx,37.).r*2.4,-.5,.5);
   // S47. The bow wave leaves the hull. It is small at the stem, breaks hardest
   // between 20 and 120 m aft and runs outboard with smooth water behind it.
   float reach=mix(.6,1.12,power);
   float c=(.35+.042*run+.00050*run*run)*reach+1.5*n*smoothstep(4.,50.,run)+.9*spike+.5*u;
   float w=1.35+.030*run+.35*u;
   float lane=g-c;
   float first=exp(-run/30.)*smoothstep(-2.,5.,s),second=bell((run-84.)/62.)+.42*bell((run-165.)/46.);
   float crest=power*(1.5*first+1.7*second+.6*u*exp(-run*.02));
   // Further aft the crest falls apart into short pieces, each a little outboard.
   float pieces=smoothstep(.30,.72,.5+.33*cos(run*.21-g*.33+3.*n)+.75*n);
   pieces=mix(1.,.12+.88*pieces,smoothstep(34.,100.,run));
   float inner=max(0.,-lane);
   float body=smoothstep(1.05*w,.1*w,lane)*exp(-inner/(1.6+.11*run));
   float tip=power*bell((x.x-155.)/2.6)*bell(x.y/2.4);
   float wild=.62+.38*smoothstep(0.,.2,storm);
   float foam=power*wild*(1.8*first+2.5*second)*body*pieces*(.85+.6*impact+.6*spike)+.75*power*(first+.5*second)*bell((lane+.3*w)/(.8*w));
   foam+=power*(.16+.55*impact*impact)*bell(g/.75)*smoothstep(-1.,3.,s);
   foam+=.94*u*storm*bell(g/(1.1+.8*u))+.5*tip;
   float dip=smoothstep(12.,48.,run)*bell((g-.45*c)/(.34*c+.8));
   float pile=hit.g*(.30+.54*storm)*exp(-abs(g)*.32);
   return vec3(pile+crest*(bell(lane/w)*(.66+.42*impact+.42*spike)*mix(.6,1.,pieces)-.42*dip)+tip*.8,u,foam);
  }
  return vec3(power*(lift+wash)+.14*wash,impact,power*(stem*lip*(.84+.84*impact)+wash*.72));
 }
`
