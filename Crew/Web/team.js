// Angles in radians. All cues depend on the scene clock, including during seeks.
const ease = x => x <= 0 ? 0 : x >= 1 ? 1 : x*x*(3-2*x)
const arc = a => Math.atan2(Math.sin(a),Math.cos(a))
const clamp = (x,limit) => Math.max(-limit,Math.min(limit,x))
const windowAt = (t,start,end,ramp) => ease((t-start)/ramp)*ease((end-t)/ramp)

// Pair static neighbours only when they can see each other without turning
// their backs on their posts. This runs on a layout change, never per draw.
export function partners(people) {
  const pairs=[]
  const free=people.filter(p=>!p.role&&!p.errand&&p.clip!=='kneel')
  const sight=(a,b)=>Math.abs(arc(Math.atan2(b.x-a.x,b.z-a.z)-a.heading))
  while(free.length){
    const a=free.shift()
    let at=-1, closest=4.8
    free.forEach((b,i)=>{
      const d=Math.hypot(a.x-b.x,a.z-b.z)
      if(d>.85 && d<closest && sight(a,b)<1.63 && sight(b,a)<1.63){at=i;closest=d}
    })
    if(at>=0) pairs.push([a,free.splice(at,1)[0],a.body.phase])
  }
  return pairs
}

// Brief eye contact, an approving nod and a separate answering nod.
// Give way to active aircraft, walks and emergency avoidance.
export function exchange(a,b,clock,phase=0) {
  const cycle=10.2+phase*.19, t=clock+phase, n=Math.floor(t/cycle), u=t-cycle*n
  if(u>4.6) return
  const gate=(1-(a.busy||0))*(1-(b.busy||0))
  if(gate<=0) return
  const first=n%2 ? b:a, second=n%2 ? a:b
  function face(p,q,delay) {
    const dx=q.at.x-p.at.x,dz=q.at.z-p.at.z
    const angle=arc(Math.atan2(dx,dz)-p.heading)
    const look=windowAt(u,delay,4+delay,.53)*gate
    const nod=windowAt(u,1.18+delay*3,1.81+delay*3,.28)
    p.yaw+=(clamp(angle,1.12)-p.yaw)*look
    p.pitch+=(clamp(Math.atan2((p.tall-q.tall)*1.6,Math.hypot(dx,dz)),.18)+.16*nod-p.pitch)*look
    p.lean+=.029*nod*look
  }
  face(first,second,0)
  face(second,first,.41)
}

// Axle in deck coordinates to a glove target just outside the paired tires.
// Reject out-of-reach targets rather than stretching an arm across the deck.
export function wheelContact(body,axle,deck,weight) {
  if(!axle||weight<=0) return null
  const dx=axle.x-body.at.x, dz=axle.z-body.at.z
  const c=Math.cos(body.heading),s=Math.sin(body.heading)
  const x=(c*dx-s*dz)/body.wide, z=(s*dx+c*dz-.335)/body.wide
  const y=(axle.y-deck+.018)/body.tall
  if(z<.3||z>.8||Math.abs(x)>.45||y<.1||y>.55)return null
  return {x,y,z,weight:weight*windowAt(body.time,1.52,4.08,.49)}
}
