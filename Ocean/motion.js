import {height} from "./swell.js"
import {widthAt} from './contact.js'
// Sample the same cell centres as the vertex shader. Fit a plane to 48
// points, then damp its heave and slopes. Visual model, not a ship solver.
export function follow(ship,field,distance,dt,t,storm){
 const h=(i,j)=>field[4*((i&63)+64*(j&63))]
 function sample(x,z){
  if(typeof field==='function')return field(x+distance-173/256,z-173/256,t)
  let u=(x+distance)*.4-.5,v=z*.4-.5,i=Math.floor(u),j=Math.floor(v)
  u-=i;v-=j
  return (1-v)*((1-u)*h(i,j)+u*h(i+1,j))+v*((1-u)*h(i,j+1)+u*h(i+1,j+1))
 }
 let y=0,xx=0,zz=0,xy=0,zy=0
 for(let i=0;i<24;i++)for(const side of [-1,1]){
  const x=(i-11.5)*12.5,z=widthAt(x)*side,v=sample(x,z)*(1+storm*2)+storm*height(x+distance,z,t)
  y+=v;xx+=x*x;zz+=z*z;xy+=x*v;zy+=z*v
 }
 const f=1-Math.exp(-dt*1.3)
 ship.position.y+=f*(y/48-ship.position.y)
 ship.rotation.z+=f*(Math.max(-.048,Math.min(.048,xy/xx))-ship.rotation.z)
 ship.rotation.x+=f*(Math.max(-.084,Math.min(.084,-zy/zz*.66))-ship.rotation.x)
 return sample
}
