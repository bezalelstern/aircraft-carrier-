import * as T from 'three'
import {makePass,target} from './gpu.js'
import {swellGLSL} from './swell.js'
import {hullGLSL} from './contact.js'
// Ship-local memory. Backtrace the velocity of the surface in the moving
// frame. Red tracks fresh froth, green retains longer-lived subsurface air.
export function breaking(renderer,shared,n=512){
 const pair=[target(n,T.LinearFilter),target(n,T.LinearFilter)]
 const u={...shared,previous:{value:null},delta:{value:0},retain:{value:0}}
 const pass=makePass(`
  uniform float delta,retain,time,travel,knots;
  uniform sampler2D previous,wave,chop,detail;
  ${swellGLSL}${hullGLSL}
  void main(){
   vec2 uv=gl_FragCoord.xy/${n}.0;
   vec2 p=(uv-.5)*vec2(560.,432.),q=p+vec2(travel,0.);
   vec4 sea=swell(q),mid=texture2D(wave,q/173.);
   vec4 shortBand=texture2D(chop,q/31.);
   float gap=sideGap(p),drive=smoothstep(0.,24.,knots);
   vec2 wind=vec2(-1.3,.8)*storm;
   float outflow=drive*exp(-max(gap,0.)*.11)*(1.3+2.5*bell((p.x-135.)/19.));
   vec2 drift=wind+vec2(-knots*.51444,sign(p.y)*outflow)+2.4*sea.yz+mid.gb;
   vec2 last=uv-drift*delta/vec2(560.,432.);
   vec2 old=texture2D(previous,clamp(last,.001,.999)).rg*retain;
   old*=smoothstep(0.,.022,min(min(last.x,last.y),min(1.-last.x,1.-last.y)));
   vec2 shift=texture2D(detail,q/54.+time*.019).rg-.5;
   float stress=sea.w+.025*sea.x+mid.a*.74+shortBand.a*.079+shift.x*.16;
   float breakage=storm*smoothstep(.217,.44,stress);
   float contact=exp(-abs(gap)*.54)*smoothstep(-.35,2.8,sea.x+mid.r*2.+sea.w*3.);
   float injection=max(breakage,contact*(.31+.66*storm)+drive*bell(gap/1.9)*.24);
   float white=max(injection,old.r*exp(-delta*(.8+.26*shift.y)));
   float air=max(white,old.g*exp(-delta*.31));
   gl_FragColor=vec4(white,air,0.,1.);
  }`,u)
 let index=0,prior=-1
 return t=>{
  if(prior===t)return pair[index].texture
  u.retain.value=prior>=0&&t>prior&&t-prior<.5?1:0
  u.delta.value=T.MathUtils.clamp(t-prior,0,.48)
  prior=t
  u.previous.value=pair[index].texture
  index=1-index
  const orig=renderer.getRenderTarget()
  renderer.setRenderTarget(pair[index]);pass.render(renderer);renderer.setRenderTarget(orig)
  return pair[index].texture
 }
}
export const accumulated=`
  vec2 relative=p.xz/vec2(560.,432.);
  float weight=gpu*(1.-smoothstep(.31,.49,max(abs(relative.x),abs(relative.y))));
  vec2 aged=texture2D(froth,relative+.5+vec2(a-.5,b-.5)*.005).rg*weight;
  float fragmented=clamp(.76+foamNoise+fleck*.4,.25,1.45);
  foam=max(foam*(1.-.32*weight*storm),aged.r*.76*fragmented);
  foam+=max(0.,aged.g-aged.r)*(.13+.26*fleck);
  churn+=aged.g*.28;
`
