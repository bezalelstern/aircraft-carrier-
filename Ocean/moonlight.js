import {MathUtils} from 'three'

// Resolve solar and lunar cloud transmission once
// per frame for the ship and the entire sea, with no GPU readback. Match
// the sky shader at the centre of each disc.
export function cloudSampler(texture){
 const {width:n,data}=texture.image
 // Only the blue noise channel, through the two mip levels used by cloudField.
 const levels=[new Uint8Array(n*n)]
 for(let i=0;i<n*n;i++)levels[0][i]=data[i*4+2]
 for(let size=n;size>n/4;size/=2){
  const prev=levels.at(-1),next=new Uint8Array(size*size/4)
  let j=0
  for(let y=0;y<size;y+=2)for(let x=0;x<size;x+=2){
   const i=y*size+x
   next[j++]=Math.round((prev[i]+prev[i+1]+prev[i+size]+prev[i+size+1])*.25)
  }
  levels.push(next)
 }
 const {lerp,smoothstep}=MathUtils
 function sample(u,v,l){
  const k=n>>l,mask=k-1,p=levels[l]
  const x=u*k-.5,y=v*k-.5,i=Math.floor(x),j=Math.floor(y)
  const a=(j&mask)*k,b=((j+1)&mask)*k,c=i&mask,d=(i+1)&mask
  return lerp(lerp(p[a+c],p[a+d],x-i),lerp(p[b+c],p[b+d],x-i),y-j)/255
 }
 function field(u,v){
  const x=1.89*u-1.29*v,y=1.29*u+1.89*v,a=x*2.62-.36,b=y*2.62-.36
  return .61*sample(u,v,0)
   +.26*lerp(sample(x+.27,y+.27,0),sample(x+.27,y+.27,1),.55)
   +.13*lerp(sample(a,b,1),sample(a,b,2),.1)
 }
 // Same moving lower layer and gap at the horizon as eveningCloud in sky.js.
 function solar(ray,seconds,after){
  const h=Math.max(0,ray.y)
  const u=ray.x/(h+.104)*.166+seconds*.00064+(after ? .26 : .91)
  const v=ray.z/(h+.104)*.211-seconds*.00032+.51
  const f=field(u,v)
  const mask=after?smoothstep(h+.092*(f-.51),.014,.064):smoothstep(f,.495,.665)*smoothstep(h,.018,.074)
  return 1-.78*mask
 }
 function lunar(ray,seconds,storm){
  if(storm>=.87)return 0
  const h=Math.max(0,ray.y)+.125
  const u=ray.x/h*.198+.0018*seconds+.26,v=ray.z/h*.236-.00074*seconds+.51
  const density=field(u,v)
  const threshold=.568-.29*lerp(storm,smoothstep(storm,.19,.81),.72)
  return (1-smoothstep(storm,.13,.87))*(1-.92*smoothstep(density,threshold-.077,threshold+.088))
 }
 return {solar,lunar}
}
export function moonSampler(texture){return cloudSampler(texture).lunar}
