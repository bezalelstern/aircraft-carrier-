import * as T from 'three'
import {height} from './swell.js'
import {widthAt} from './contact.js'
import {sink} from './draft.js'
const clamp=T.MathUtils.clamp,smooth=T.MathUtils.smoothstep
export const count=319
// One metre stations along each side. Estimate relative vertical approach
// and normal head from the hull entry angle. Dimensions are metres and seconds.
const probes=Array.from({length:count},(_,i)=>{
 const x=i-162,beam=widthAt(x)
 const slope=Math.max(0,(widthAt(x-3)-widthAt(x+3))/6)
 const taper=smooth(x,-162,-153)*(1-smooth(x,152,159))
 return {x,beam,taper,normal:slope/Math.hypot(1,slope)}
})
export function loads(){
 const data=new Uint16Array(count*8),field=new Float32Array(count*8)
 const tex=new T.DataTexture(data,count,2,T.RGBAFormat,T.HalfFloatType)
 tex.minFilter=tex.magFilter=T.LinearFilter
 let last=null
 function step(t,travel,knots,storm,ship,short){
  const speed=knots*.51444,drive=smooth(knots,0,27)
  const yaw=ship.rotation.y,offset=ship.position
  const pose=[ship.position.y+sink,ship.rotation.z,-ship.rotation.x]
  const dt=last?t-last.t:0
  const rates=pose.map((v,i)=>dt>0&&dt<.4?clamp((v-last.pose[i])/dt,-2,2):0)
  if(dt===0&&last&&knots===last.knots&&storm===last.storm)return
  last={t,pose,knots,storm}
  for(let i=0;i<count;i++)for(let b=0;b<2;b++){
   const side=b?1:-1,{x,beam,normal,taper}=probes[i],z=side*(beam+1.6)
   const wx=x+offset.x+z*yaw,wz=z+offset.z-x*yaw
   const a=wx+travel,local=pose[0]+x*pose[1]+z*pose[2]
   const incident=height(a,wz,t)*storm
   const ripple=short(wx,wz)
   const level=incident+(1+storm*2)*ripple
   const dz=(height(a+.08*speed,wz,t+.08)-height(a-.08*speed,wz,t-.08))*storm/.16
   const rise=dz-(rates[0]+x*rates[1]+z*rates[2])
   const immersion=smooth(level-local,-3.5,2.7)
   const hit=clamp(speed*normal,0,6)
   const head=hit*hit/19.62
   const pulse=clamp(.5+ripple*1.92,0,1)
   const entry=drive*(.25+.75*pulse)*(.17+2.4*normal)*(.6+.6*immersion)
   const slam=storm*smooth(rise,.18,5.5)*(.34+.66*immersion)
   const pressure=taper*Math.min(1.5,entry*.73+slam*1.17+storm*.26*immersion)
   const lift=taper*clamp(head*(.86+1.28*pulse)+.65*entry+2.42*slam+.9*storm*immersion,0,4.6)
   const j=(b*count+i)*4
   field[j]=pressure;field[j+1]=lift;field[j+2]=level;field[j+3]=rise
  }
  for(let j=0;j<field.length;j++)data[j]=T.DataUtils.toHalfFloat(field[j])
  tex.needsUpdate=true
 }
 return {tex,step,field}
}

// Launch time is sampled on a fixed 20 Hz clock, independently of draw rate.
// The texture holds two banks side by side and wraps only along time.
export function launchHistory(){
 const stride=count*8,frames=32
 const buffer=new Uint16Array(stride*frames)
 const tex=new T.DataTexture(buffer,count*2,frames,T.RGBAFormat,T.HalfFloatType)
 tex.wrapT=T.RepeatWrapping;tex.minFilter=tex.magFilter=T.LinearFilter
 let written=-1,prior=-1
 const prev=new Float32Array(stride)
 function step(t,samples){
  const end=Math.floor(t*20)
  if(prior<0||t<prior||t-prior>.45){
   for(let i=0;i<stride;i++)buffer[i]=T.DataUtils.toHalfFloat(samples[i])
   for(let row=1;row<frames;row++)buffer.copyWithin(row*stride,0,stride)
   tex.needsUpdate=true
  }else if(t>prior){
   for(let j=written+1;j<=end;j++){
    const u=T.MathUtils.clamp((j/20-prior)/(t-prior),0,1)
    const offset=(j%frames)*stride
    for(let i=0;i<stride;i++)buffer[offset+i]=T.DataUtils.toHalfFloat(prev[i]+(samples[i]-prev[i])*u)
   }
   if(end!==written)tex.needsUpdate=true
  }
  prev.set(samples);written=end;prior=t
 }
 return {tex,step}
}
