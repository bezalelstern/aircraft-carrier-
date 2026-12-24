import {height} from "./swell.js"
import {widthAt} from './contact.js'
import {sink} from './draft.js'
// Fit a plane to 48 water samples along the hull, then let heave, roll and
// pitch swing toward it as damped springs. Periods are typical for a large
// carrier: slow roll, faster pitch and heave. Visual model, not a ship solver.
// [natural period in seconds, damping ratio, gain on the fitted plane, limit]
const modes={heave:[10.5,.34,1.2,4],roll:[24,.075,1.5,.11],pitch:[11,.32,1.2,.045]}
const names=Object.keys(modes),STEP=.05
export function follow(ship,field,distance,dt,t,storm,seek=0){
 const h=(i,j)=>field[4*((i&63)+64*(j&63))]
 function sample(x,z,time=t,travel=distance){
  if(typeof field==='function')return field(x+travel-173/256,z-173/256,time)
  let u=(x+travel)*.4-.5,v=z*.4-.5,i=Math.floor(u),j=Math.floor(v)
  u-=i;v-=j
  return (1-v)*((1-u)*h(i,j)+u*h(i+1,j))+v*((1-u)*h(i,j+1)+u*h(i+1,j+1))
 }
 function plane(time,travel){
  let y=0,xx=0,zz=0,xy=0,zy=0
  for(let i=0;i<24;i++)for(const side of [-1,1]){
   const x=(i-11.5)*12.5,z=widthAt(x)*side,v=sample(x,z,time,travel)*(1+storm*2)+storm*height(x+travel,z,time)
   y+=v;xx+=x*x;zz+=z*z;xy+=x*v;zy+=z*v
  }
  return {heave:y/48,roll:-zy/zz,pitch:xy/xx}
 }
 const state=ship.userData.motion??={heave:[0,0],roll:[0,0],pitch:[0,0]}
 function swing(target,step){
  for(const k of names){
   const [period,damping,gain,limit]=modes[k],w=2*Math.PI/period,s=state[k]
   s[1]+=step*(w*w*(gain*target[k]-s[0])-2*damping*w*s[1])
   s[0]+=step*s[1]
   if(Math.abs(s[0])>limit){s[0]=Math.sign(s[0])*limit;s[1]*=.5}
  }
 }
 if(seek){
  // A jump in time has no past. Replay the last minute, so the pose depends
  // only on the time, the speed and the weather.
  for(const k of names)state[k]=[0,0]
  const n=300,step=.2
  for(let i=1;i<=n;i++){const past=(n-i)*step;swing(plane(t-past,distance-past*seek),step)}
 }else if(dt>0){
  const target=plane(t,distance),n=Math.ceil(dt/STEP)
  for(let i=0;i<n;i++)swing(target,dt/n)
 }
 ship.position.y=state.heave[0]-sink;ship.rotation.x=state.roll[0];ship.rotation.z=state.pitch[0]
 return sample
}
