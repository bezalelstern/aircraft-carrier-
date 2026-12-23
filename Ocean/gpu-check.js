// Browser test. Bundle with esbuild, then load in a page with WebGL2.
import * as T from 'three'
import {seeds,gpuSpectrum} from './gpu.js'
const r=new T.WebGLRenderer(),n=128,t=4.24
const fft=gpuSpectrum(r,n),{reverse,data,omega}=seeds(n)
fft.step(t)
const error=[]
for(let c=0;c<2;c++){
 const buf=new Uint16Array(n*n*4)
 r.readRenderTargetPixels(fft.maps[c],0,0,n,n,buf)
 for(const [x,z] of [[0,0],[7,91],[27,65],[67,99],[122,73],[47,27]]){
  let h=0
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
   const k=4*(reverse(i)+n*reverse(j))+2*c
   const ang=2*Math.PI*(i*x+j*z)/n-t*omega[k]
   h+=data[k]*Math.cos(ang)-data[k+1]*Math.sin(ang)
  }
  const measured=T.DataUtils.fromHalfFloat(buf[4*(x+n*z)])
  error.push(Math.abs(h-measured))
 }
}
window.result={error,passed:error.every(x=>x<.0015)}
