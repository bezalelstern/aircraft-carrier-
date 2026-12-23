import * as T from 'three'
// Straight-course wake memory. Each texel holds one metre of track.
// Evolve in floating point, quantize only for upload so decay never stalls.
export function history(){
 const n=1024,buf=new Uint8Array(n),energy=new Float32Array(n)
 const tex=new T.DataTexture(buf,n,1,T.RedFormat)
 tex.minFilter=tex.magFilter=T.LinearFilter
 let initial=true
 function step(k,dt,seek){
  const v=k*.51444,drive=T.MathUtils.smoothstep(k,0,28)
  const dx=dt*v,decay=Math.exp(-dt/39)
  if(initial||seek){
   for(let i=0;i<n;i++)energy[i]=drive*Math.exp(-i/(Math.max(.01,v)*39))
  }else if(dt>0){
   for(let i=n-1;i>=0;i--){
    const j=i-dx,lo=Math.floor(j)
    const prev=j<0?drive:T.MathUtils.lerp(energy[lo],energy[Math.min(lo+1,n-1)],j-lo)
    energy[i]=decay*prev
   }
   energy[0]=drive
  }
  initial=false
  for(let i=0;i<n;i++)buf[i]=Math.round(energy[i]*255)
  tex.needsUpdate=true
 }
 return {tex,step}
}
export const sternGLSL=`
 uniform sampler2D trailMap;
 float track(float d){
  return texture2D(trailMap,vec2((max(0.,d)+.5)/1024.,.5)).r*(1.-smoothstep(700.,1010.,d));
 }
 float sternHeight(vec2 x){
  float d=-x.x-160.;
  float r=max(0.,d);
  float z=abs(x.y);
  float ridge=z-14.-.22*r;
  float pressure=track(r)*smoothstep(-4.,7.,d);
  float rough=texture2D(wave,(x+vec2(travel,0.))/(160.+13.*gpu)).r;
  return pressure*(.78*bell(ridge/3.8)+.23*cos(.58*ridge)*bell(ridge/14.)
   +bell(z/(16.+.095*r))*(rough*2.9+.26*sin((d-travel)*.67+z*.51)))*exp(-r*.012);
 }
`
export const wake=`
  float aft=-p.x-160.;
  float range=max(0.,aft);
  float wash=smoothstep(-6.,5.,aft)*track(range);
  float spread=15.+range*.088;
  vec2 stream=vec2(q.x*.33,p.z);
  float eddy=texture2D(detail,stream/55.+vec2(.016,-.009)*time).b-.5;
  float dist=abs(p.z+eddy*(6.+range*.054)+(a-.5)*3.);
  float lane=dist/spread;
  float curl=sin(.19*q.x+1.3*sign(p.z)+7.*eddy+time*.65);
  float screws=bell((lane-.33-.065*curl)/.17)+bell((lane-.79+.096*curl)/.21);
  float boil=bell(lane*.88)*exp(-range/46.);
  float front=dist-14.-.22*range+min(3.,range*.04)*curl;
  float rim=bell(front/(2.9+.018*range));
  float wing=bell((dist-16.-.35*range)/(3.+.015*range));
  float jet=wash*(.22*bell(lane)*smoothstep(18.,122.,range)+.50*screws+.73*boil+.73*rim+.32*wing);
  float striation=texture2D(detail,stream*vec2(.048,.125)+vec2(.024,-.014)*time).b;
  foam+=jet*(.57+.83*striation+.28*foamNoise+.22*curl);
  churn+=wash*(.94*bell(lane*.79)+.36*rim+.22*wing+.18*screws);
  // Ripples fan outward, without a hard white outline.
  float ripple=pow(max(0.,cos(.52*front+.82*eddy+.28*time)),5.);
  churn+=wash*.34*ripple*bell(front/14.);
  float shoulder=dist-.3*(156.-p.x);
  churn+=.19*power*bell(shoulder/12.)*smoothstep(5.,76.,155.-p.x)*exp(-abs(p.x)*.005);
`
