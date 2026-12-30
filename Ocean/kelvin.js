import * as T from 'three'
// S48. The V of waves every ship draws behind her (Kelvin, 1887). One table of
// the linear pattern behind a moving point, in units of v^2/g, serves every
// speed: only the scale changes. R height, G slope along, B slope across.
const W=512,H=192,X=64,Z=24,N=360,LIMIT=1.2
export function table(){
 const h=new Float32Array(W*H),hx=new Float32Array(W*H),hz=new Float32Array(W*H)
 for(let n=0;n<N;n++){
  const a=-LIMIT+2*LIMIT*(n+.5)/N,sec=1/Math.cos(a),k=sec*sec
  // A hull is wide and round, so it makes few of the shortest waves.
  const w=sec**1.5*Math.exp(-((k/4.2)**2)),kx=k*Math.cos(a),kz=k*Math.sin(a)
  const c=Math.cos(kx*X/W),s=Math.sin(kx*X/W)
  for(let j=0;j<H;j++){
   let re=Math.cos(kz*j*Z/H),im=Math.sin(kz*j*Z/H)
   for(let i=0,o=j*W;i<W;i++,o++){
    h[o]+=w*im;hx[o]+=w*kx*re;hz[o]+=w*kz*re
    const t=re*c-im*s;im=re*s+im*c;re=t
   }
  }
 }
 return {h,hx,hz}
}
export function kelvin(){
 const {h,hx,hz}=table(),out=new Uint16Array(W*H*4),f=T.DataUtils.toHalfFloat,g=3/N
 for(let i=0;i<W*H;i++){out[4*i]=f(g*h[i]);out[4*i+1]=f(g*hx[i]);out[4*i+2]=f(g*hz[i])}
 const tex=new T.DataTexture(out,W,H,T.RGBAFormat,T.HalfFloatType)
 tex.minFilter=tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
export const kelvinGLSL=`
 uniform sampler2D kelvinMap;
 // Height, slope along x and slope along z. One source at the stem, one at the
 // stern with the opposite sign. Depth of the pattern grows with speed squared.
 vec3 kelvinAt(vec2 x){
  float v=knots*.51444;
  if(contactMode<.5||v<3.)return vec3(0.);
  float k=9.81/(v*v),side=x.y<0.?-1.:1.;
  vec3 sum=vec3(0.);
  for(int i=0;i<2;i++){
   vec2 at=k*vec2((i==0?150.:-158.)-x.x,abs(x.y));
   float fade=smoothstep(.6,4.,at.x)*(1.-smoothstep(44.,63.,at.x))*(1.-smoothstep(19.,23.5,at.y));
   if(fade<=0.)continue;
   sum+=(i==0?1.:-.75)*fade*textureLod(kelvinMap,vec2(at.x/${X}.,at.y/${Z}.)+vec2(.5/${W}.,.5/${H}.),0.).rgb;
  }
  if(sum==vec3(0.))return sum;
  float tall=.0032*v*v*smoothstep(3.,8.,v);
  // Beside the hull her own long wave is already drawn.
  tall*=1.-exp(-max(0.,sideGap(x))/22.)*smoothstep(-175.,-155.,x.x);
  return tall*sum*vec3(1.,-k,side*k);
 }
`
