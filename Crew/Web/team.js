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

// The left glove of the technician on the nose wheel, the right one on the thigh of the knee
// that is down. Seconds of the clip "kneel", so that the hands follow the body at any pace.
// The wrist rises over the tire, the palm turns, comes down on the tread, and the fingers
// close last. On the way out the fingers open, the hand lifts, then it comes back.
const REACH = { go: [1.42, .32], turn: [1.58, .26], flat: [1.60, .22], down: [1.74, .34], close: [2.00, .26] }
const LEAVE = { close: [3.28, .22], down: [3.42, .32], turn: [3.90, .40], flat: [3.94, .36], go: [3.98, .46] }
// He pushes himself up from the thigh, so that hand and the raised chest stay until he rises.
const FREE = { on: [1.50, .46], off: [4.12, .46] }
const OVER = [.12, .16] // metres above the tire and out from it on the way
const phase = (t, k) => ease((t - REACH[k][0]) / REACH[k][1]) * (1 - ease((t - LEAVE[k][0]) / LEAVE[k][1]))

/**
 * near: the wheel beside the person, far: its twin, both { x, y, z } of the middle in deck
 * coordinates, radius: of the free tire, t: second of the clip. Returns the two holds for
 * rig.js, or null where the tire is out of reach: an arm is not stretched across the deck.
 */
export function wheelGrip(body, near, far, radius, deck, weight = 1, t = body.time) {
  if (!near || !far || weight <= 0) return null
  const c = Math.cos(body.heading), s = Math.sin(body.heading)
  const local = (x, z) => [c*x - s*z, s*x + c*z]
  const [x, z] = local(near.x - body.at.x, near.z - body.at.z).map(v => v / body.wide)
  const y = (near.y - deck + radius) / body.tall
  if (z < .45 || z > .9 || Math.abs(x) > .45 || y < .3 || y > .75) return null
  const l = Math.hypot(far.x - near.x, far.z - near.z)
  const [ax, az] = local((far.x - near.x) / l, (far.z - near.z) / l)
  // A small check of the wrist while the palm stays down.
  const check = .10 * Math.sin((t - 2.35) * 6.8) * ease((t - 2.35) / .2) * (1 - ease((t - 3.0) / .27))
  const k = name => phase(t, name) * weight, up = 1 - phase(t, 'down')
  const free = ease((t - FREE.on[0]) / FREE.on[1]) * (1 - ease((t - FREE.off[0]) / FREE.off[1])) * weight
  return {
    touch: { hand: 'l', grip: 'round', at: [x - ax*(.022 + OVER[1]*up), y + OVER[0]*up, z - az*(.022 + OVER[1]*up)], normal: [0, -1, 0],
      fingers: [ax - az*check, 0, az + ax*check], go: k('go'), turn: k('turn'), flat: k('flat'), close: phase(t, 'close'), pole: [.92, .30, -.25] },
    free: { hand: 'r', go: free, turn: free, flat: free, close: 0 },
    // Weight goes onto the wheel arm once the palm is down, and off it before the hand lifts.
    // The chest stays up from the reach until he rises.
    load: k('close'),
    lift: free,
  }
}
