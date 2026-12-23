import * as T from 'three'
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js'

// Two inverse transforms in lockstep. RG is the 173 m band and BA the
// 31 m band. Bit reversal is baked into the immutable spectrum texture.
export function seeds(n){
 let seed=9831
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)+1)/4294967297
 const reverse=x=>{let v=0;for(let i=1;i<n;i*=2){v=2*v+(x&1);x>>=1}return v}
 const amp=new Float32Array(4*n*n),phase=amp.slice(),modes=[]
 for(const [channel,size,peak,rms] of [[0,173,1.48,.151],[2,31,3.95,.038]]){
  let sum=0
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const x=2*Math.PI*(i<n/2?i:i-n)/size,z=2*Math.PI*(j<n/2?j:j-n)/size
   const k=Math.hypot(x,z),w=Math.sqrt(9.81*k)
   if(!k||k>Math.PI*n*.91/size||(channel? k<1.32:k>=1.32))continue
   const dir=Math.max(0,(-.82*x+.57*z)/k)**(channel?2:4)
   const gamma=3.3**Math.exp(-.5*((w/peak-1)/(w<peak?.07:.09))**2)
   const density=w**-5*Math.exp(-1.25*(peak/w)**4)*gamma*dir*w/(2*k*k)
   const a=Math.sqrt(-2*Math.log(rand())*density)
   const b=4*(reverse(i)+n*reverse(j))+channel
   amp[b]=a;phase[b]=rand()*6.283185307;phase[b+1]=w;sum+=a*a*.5
   if(!channel&&a>0)modes.push({x,z,b})
  }
  for(let b=channel;b<amp.length;b+=4)amp[b]*=rms/Math.sqrt(sum)
 }
 const data=new Float32Array(4*n*n),omega=data.slice()
 for(let i=0;i<amp.length;i+=2){
  data[i]=amp[i]*Math.cos(phase[i]);data[i+1]=amp[i]*Math.sin(phase[i])
  omega[i]=phase[i+1]
 }
 // No synchronous GPU readback in the animation loop. Only energetic modes
 // affect the vessel at this scale, alongside the analytic long swell.
 const coeff=modes.sort((a,b)=>amp[b.b]-amp[a.b]).slice(0,96)
 const sample=(x,z,t)=>{
  let h=0
  for(const m of coeff)h+=amp[m.b]*Math.cos(m.x*x+m.z*z+phase[m.b]-t*omega[m.b])
  return h
 }
 return {data,omega,sample,reverse}
}
export function makePass(fragmentShader,uniforms){
 return new FullScreenQuad(new T.ShaderMaterial({depthTest:false,depthWrite:false,uniforms,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',fragmentShader}))
}
export function target(n,filter=T.NearestFilter){
 return new T.WebGLRenderTarget(n,n,{type:T.HalfFloatType,depthBuffer:false,
  minFilter:filter,magFilter:filter,wrapS:T.RepeatWrapping,wrapT:T.RepeatWrapping})
}
export function gpuSpectrum(renderer,n=128){
 const init=seeds(n)
 function texture(a){
  const tex=new T.DataTexture(a,n,n,T.RGBAFormat,T.FloatType);tex.needsUpdate=true;return tex
 }
 const ping=[target(n),target(n)],maps=[target(n,T.LinearFilter),target(n,T.LinearFilter)]
 for(const map of maps){
  map.texture.generateMipmaps=true
  map.texture.minFilter=T.LinearMipmapLinearFilter
 }
 const u={source:{value:null},coeff:{value:texture(init.data)},omega:{value:texture(init.omega)},time:{value:0},span:{value:1},axis:{value:0},channel:{value:0}}
 const product=`vec4 cmul(vec4 a,vec4 b){return a.xxzz*b+a.yyww*b.yxwz*vec4(-1.,1.,-1.,1.);}`
 const evolve=makePass(`uniform sampler2D coeff,omega;uniform float time;
 ${product}
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  vec2 w=-texelFetch(omega,p,0).xz*time;
  gl_FragColor=cmul(texelFetch(coeff,p,0),vec4(cos(w.x),sin(w.x),cos(w.y),sin(w.y)));
 }`,u)
 const butterfly=makePass(`uniform sampler2D source;uniform int span,axis;
 ${product}
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy);
  ivec2 stepDir=axis==0?ivec2(1,0):ivec2(0,1);
  int i=axis==0?p.x:p.y;
  int j=i%(2*span);
  ivec2 lo=p-stepDir*(j>=span?span:0);
  float angle=3.141592654*float(j)/float(span);
  vec2 w=vec2(cos(angle),sin(angle));
  gl_FragColor=texelFetch(source,lo,0)+cmul(texelFetch(source,lo+stepDir*span,0),w.xyxy);
 }`,u)
 const derive=makePass(`uniform sampler2D source;uniform int channel;
 float h(ivec2 p){vec4 v=texelFetch(source,p & ivec2(${n-1}),0);return channel==0?v.x:v.z;}
 void main(){
  ivec2 p=ivec2(gl_FragCoord.xy),dx=ivec2(1,0),dz=ivec2(0,1);
  float v=h(p),r=h(p+dx),l=h(p-dx),t=h(p+dz),b=h(p-dz);
  float k=${n}.0/(channel==0?173.:31.);
  gl_FragColor=vec4(v,(r-l)*.5*k,(t-b)*.5*k,(4.*v-r-l-t-b)*k*k);
 }`,u)
 let last=-1
 function step(t){
  if(t===last)return
  last=t
  const old=renderer.getRenderTarget()
  let a=0;u.time.value=t
  renderer.setRenderTarget(ping[a]);evolve.render(renderer)
  for(let axis=0;axis<2;axis++)for(let span=1;span<n;span*=2){
   u.axis.value=axis;u.span.value=span;u.source.value=ping[a].texture
   a=1-a;renderer.setRenderTarget(ping[a]);butterfly.render(renderer)
  }
  u.source.value=ping[a].texture
  for(let c=0;c<2;c++){
   u.channel.value=c;renderer.setRenderTarget(maps[c]);derive.render(renderer)
  }
  renderer.setRenderTarget(old)
 }
 return {step,tex:maps[0].texture,chop:maps[1].texture,sample:init.sample,maps}
}
