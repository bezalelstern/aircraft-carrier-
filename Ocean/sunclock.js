import * as T from 'three'
const day=new T.Vector3(.65,.76,.25).normalize()
const elev=6.064453125*Math.PI/180,angle=-147*Math.PI/180
export const evening=new T.Vector3(Math.cos(angle)*Math.cos(elev),Math.sin(elev),Math.sin(angle)*Math.cos(elev))
export const moon=new T.Vector3(-.74,.52,.43).normalize()
// 0 is day, 1 sunset, 2 night.
export function sunclock(initial,instant=false){
 let value=initial,from=value,target=value,elapsed=4
 const direction=day.clone()
 function set(next,immediate=false){
  if(target===next&&!immediate)return
  from=value;target=next;elapsed=instant||immediate?4:0
  if(elapsed===4)value=target
 }
 function advance(dt){
  elapsed=Math.min(4,elapsed+dt)
  value=T.MathUtils.lerp(from,target,T.MathUtils.smoothstep(elapsed,0,4))
  value<=1?direction.lerpVectors(day,evening,value):direction.lerpVectors(evening,moon,value-1)
  direction.normalize()
  return value
 }
 advance(0)
 return {set,advance,direction,get value(){return value},get target(){return target}}
}
