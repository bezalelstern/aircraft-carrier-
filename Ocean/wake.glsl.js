import * as T from 'three'
// Straight-course wake memory. Each texel holds `metres` of track. S48: a real
// wake stays pale to the horizon, so the track is 2.5 km long and fades slowly.
export const metres=2.5,fade=100
// Evolve in floating point, quantize only for upload so decay never stalls.
export function history(){
 const n=1024,buf=new Uint8Array(n),energy=new Float32Array(n)
 const tex=new T.DataTexture(buf,n,1,T.RedFormat)
 tex.minFilter=tex.magFilter=T.LinearFilter
 let initial=true
 function step(k,dt,seek){
  const v=k*.51444,drive=T.MathUtils.smoothstep(k,0,28)
  const dx=dt*v/metres,decay=Math.exp(-dt/fade)
  if(initial||seek){
   for(let i=0;i<n;i++)energy[i]=drive*Math.exp(-i*metres/(Math.max(.01,v)*fade))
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
  return textureLod(trailMap,vec2((max(0.,d)/${metres.toFixed(1)}+.5)/1024.,.5),0.).r*(1.-smoothstep(1700.,2500.,d));
 }
 // Half the width of the churned water: about the beam of the ship at first.
 float wakeHalf(float d){return 12.5+.60*sqrt(d)+.010*d;}
 // Propeller wash flattens the small waves inside the wake.
 float slick(vec2 x){
  if(x.x>-163.)return 0.;
  float d=max(0.,-x.x-163.),w=wakeHalf(d);
  return smoothstep(-163.,-175.,x.x)*track(d)*smoothstep(w+4.,w-5.,abs(x.y))*exp(-d/1300.);
 }
 float sternHeight(vec2 x){
  float d=-x.x-163.,r=max(0.,d),z=abs(x.y);
  float pressure=track(r)*smoothstep(-3.,5.,d);
  // Water leaves the flat stern low, then heaps up over the propeller wash.
  float hump=1.25*bell((d-19.)/12.)*bell(z/12.)-.55*bell((d-3.)/5.)*bell(z/12.);
  hump+=.42*bell((d-58.)/20.)*bell(z/13.);
  vec2 q=x+vec2(travel,0.);
  float rough=texture2D(wave,q/61.+.05*time).r+.7*texture2D(wave,q.yx/29.-.04*time).r;
  return pressure*(hump+bell(z/(15.+.05*r))*rough*2.2*exp(-r/55.));
 }
`
export const wake=`
  float aft=-p.x-162.,range=max(0.,aft);
  float live=aft>-3.?smoothstep(-3.,5.,aft)*track(range):0.;
  // The noise bends the edge by a limited way. Farther out there is no foam to work out. Reads
  // name their own steps, as they stand inside a condition: else the card works out both sides.
  if(live>.004&&abs(p.z)<wakeHalf(range)+18.+.035*range){
   vec2 zx=vec2(stepX.x,dFdxZ),zy=vec2(stepY.x,dFdyZ);
   #define WAKE(map,at,size) textureGrad(map,at,zx/(size),zy/(size))
   float bend=WAKE(detail,vec2(q.x/230.,.37),vec2(230.,1e6)).b-.5;
   float eddy=WAKE(detail,vec2(q.x/58.,p.z/41.)+vec2(.008,-.006)*time,vec2(58.,41.)).b-.5;
   float swirl=WAKE(detail,vec2(q.x/21.,p.z/15.)-.012*time,vec2(21.,15.)).b-.5;
   float across=p.z+bend*min(1.,range/160.)*13.;
   float edge=wakeHalf(range)+(eddy*(7.+.012*range)+swirl*3.)*min(1.,.25+range/60.)-abs(across);
   float inside=smoothstep(-1.2-.004*range,2.2+.012*range,edge);
   float fresh=exp(-range/52.),middle=exp(-range/210.),old=exp(-range/950.);
   // Foam is drawn out along the track. The filaments keep their place in the water.
   vec2 lay=vec2(q.x,across)+vec2(eddy,swirl)*5.;
   float strand=WAKE(laceMap,lay/vec2(88.,31.),vec2(88.,31.)).r;
   float thread=WAKE(laceMap,lay/vec2(29.,12.)+.004*time,vec2(29.,12.)).r;
   float web=clamp((strand-.20)*1.9+(thread-.20)*1.4+.5*eddy,0.,1.35);
   // Two propeller races on each side stay white longest, the edge folds over.
   float race=bell((abs(across)-7.5)/4.2);
   float rim=bell((edge-1.7)/(1.7+.006*range))*smoothstep(8.,45.,range);
   // Break up the fresh sheet along each race, thinning the older foam.
   web*=1.+daylight*(.34*swirl-.15*(1.-middle));
   fresh*=1.+daylight*(.30*race+.37*eddy-.15);
   foam+=live*inside*(1.45*fresh+middle*(.18+.62*web)*(.75+.4*race)+.40*old*web*web);
   foam+=live*rim*(.50*middle+.24*old)*(.25+.9*web);
   churn+=live*inside*(.70*fresh+.52*middle+.42*old)*(.78+.7*eddy+.4*swirl);
   #undef WAKE
  }
`
