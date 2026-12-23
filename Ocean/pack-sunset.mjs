// Optional offline conversion, invoked from Ocean with Node and ImageMagick.
import fs from 'node:fs'
import {execFileSync} from 'node:child_process'
import {HDRLoader} from 'three/addons/loaders/HDRLoader.js'
import {FloatType} from 'three'
const file=fs.readFileSync(process.argv[2])
const {width:w,height:h,data:d}=new HDRLoader().setDataType(FloatType).parse(file.buffer.slice(file.byteOffset,file.byteOffset+file.byteLength))
if(w!==2048||h!==1024)throw Error('Use the 2K Qwantani Sunset Pure Sky HDR')
let peak=0,idx=0
for(let i=0;i<w*h/2;i++){
 const lum=.2126*d[i*4]+.7152*d[i*4+1]+.0722*d[i*4+2]
 if(lum>peak){peak=lum;idx=i}
}
const cx=idx%w,cy=Math.floor(idx/w)
if(cx!==1228||cy!==477)throw Error('Unexpected source sun direction '+[cx,cy])
console.log('peak',peak,'u',(cx+.5)/w,'elevation',90-180*(cy+.5)/h)
// Use a thin annulus to replace the baked solar disc. Retain the surrounding haze.
const avg=[0,0,0]
let count=0
for(let x=-7;x<=7;x++)for(let y=-7;y<=7;y++){
 if(Math.hypot(x,y)<5||Math.hypot(x,y)>7)continue
 for(let c=0;c<3;c++)avg[c]+=d[4*(idx+x+w*y)+c]
 count++
}
const buf=Buffer.alloc(w*h/2*3)
for(let i=0;i<w*h/2;i++){
 const keep=Math.min(1,Math.max(0,(Math.hypot(i%w-cx,Math.floor(i/w)-cy)-3)/3))
 for(let c=0;c<3;c++){
  const v=d[4*i+c]*keep+avg[c]/count*(1-keep)
  buf[3*i+c]=Math.round(Math.min(255,255*Math.log2(1+v*8)/6))
 }
}
execFileSync('convert',['-size',w+'x'+h/2,'-depth','8','rgb:-','-sampling-factor','4:4:4','-quality','97','assets/sunset.jpg'],{input:buf})
