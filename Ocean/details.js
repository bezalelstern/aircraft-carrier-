import * as T from 'three'
// Tileable noise plus two slope channels. Mips suppress distant sparkle.
export function details(){
 let s=487
 const rnd=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 const N=512,h=new Float32Array(N*N),b=new Uint8Array(N*N*4)
 const smooth=x=>x*x*(3-2*x)
 for(let n=4;n<=256;n*=2){
  const a=Float32Array.from({length:n*n},rnd),get=(x,y)=>a[x%n+n*(y%n)]
  for(let i=0;i<h.length;i++){
   let u=i%N*n/N,v=Math.floor(i/N)*n/N,x=Math.floor(u),y=Math.floor(v),f=smooth(u-x),g=smooth(v-y)
   h[i]+=((get(x,y)*(1-f)+get(x+1,y)*f)*(1-g)+(get(x,y+1)*(1-f)+get(x+1,y+1)*f)*g-.5)*Math.pow(4/n,.69)
  }
 }
 const byte=x=>Math.max(0,Math.min(255,127+x*255))
 for(let i=0;i<h.length;i++){
  const x=i%N,j=i-x
  b[4*i]=byte((h[j+(x+1)%N]-h[j+(x+N-1)%N])*5)
  b[4*i+1]=byte((h[(i+N)%h.length]-h[(i+h.length-N)%h.length])*5)
  b[4*i+2]=byte(h[i]*.59);b[4*i+3]=rnd()*255
 }
 const tex=new T.DataTexture(b,N,N)
 tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.generateMipmaps=true
 tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;tex.needsUpdate=true
 return tex
}
