import FFT from 'fft.js'
import * as T from 'three'
// Directional JONSWAP energy density sampled in Cartesian k space.
// The real part of the inverse complex field is the height.
export function spectrum(N=64,L=160){
 const fft=new FFT(N),a=new Float64Array(N*N*2),line=new Float64Array(N*2),out=line.slice()
 const field=new Float32Array(N*N*4),waves=[]
 let seed=78
 const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)+1)/4294967297
 const tex=new T.DataTexture(new Uint16Array(field.length),N,N,T.RGBAFormat,T.HalfFloatType)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter
 let sum=0
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
  const kx=(i>N/2?i-N:i)*2*Math.PI/L,kz=(j>N/2?j-N:j)*2*Math.PI/L
  const k=Math.hypot(kx,kz),w=Math.sqrt(9.81*k),wp=1.32
  if(!k)continue
  const peak=Math.exp(-0.5*((w/wp-1)/(w<wp?.07:.09))**2)
  const S=w**-5*Math.exp(-1.25*(wp/w)**4)*3.3**peak
  const dir=Math.max(0,(-.78*kx+.626*kz)/k)**4
  const amp=Math.sqrt(S*dir*w/(2*k*k)*-2*Math.log(rand()))
  sum+=amp*amp/2
  waves.push([2*(i+j*N),amp,w,rand()*Math.PI*2])
 }
 const norm=.105*N*N/Math.sqrt(sum)
 const h=(x,y)=>a[2*((x+N)%N+N*((y+N)%N))]
 function step(t){
  for(const [q,b,w,phase] of waves){
   a[q]=norm*b*Math.cos(phase-t*w);a[q+1]=norm*b*Math.sin(phase-t*w)
  }
  for(let j=0;j<N;j++){
   fft.inverseTransform(out,a.subarray(j*N*2,(j+1)*N*2));a.set(out,j*N*2)
  }
  for(let i=0;i<N;i++){
   for(let j=0;j<2*N;j+=2){line[j]=a[j*N+2*i];line[j+1]=a[j*N+2*i+1]}
   fft.inverseTransform(out,line)
   for(let j=0;j<2*N;j+=2)a[j*N+2*i]=out[j]
  }
  for(let y=0;y<N;y++)for(let x=0;x<N;x++){
   const q=4*(x+N*y)
   field[q]=h(x,y);field[q+1]=(h(x+1,y)-h(x-1,y))*N/(2*L);field[q+2]=(h(x,y+1)-h(x,y-1))*N/(2*L)
  }
  for(let i=0;i<field.length;i++)tex.image.data[i]=T.DataUtils.toHalfFloat(field[i])
  tex.needsUpdate=true
 }
 return {tex,step,field}
}
