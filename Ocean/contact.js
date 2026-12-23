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
 uniform sampler2D beam;
 float sideGap(vec2 q){
  float halfWidth=texture2D(beam,vec2((q.x+162.)/317.,.5)).r*25.5;
  return max(abs(q.y)-halfWidth,max(q.x-155.,-162.-q.x));
 }
 float bell(float x){return exp(-x*x);}
`
export const bowGLSL=`
 float bow(vec2 x,float power){
  float s=155.-x.x;
  float ridge=abs(x.y)-.395*s;
  return power*smoothstep(-2.,7.,s)*exp(-max(s,0.)*.016)*bell(ridge/(3.3+.022*max(0.,s)));
 }
`
