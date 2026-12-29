// Which F/A-18F carries what, and where the weapons carts wait. Pure numbers, no renderer.
// The rule: an aircraft is armed for what it does next. The mix within a wave is made up.
//   bombs or air to air  it launches with the wave that comes next
//   tips                 waits for that load: wing tip missiles and tanks
//   clean                wing tip missiles only: waits for bombs, came back, or stays on deck today
//   spent                came back without its bombs, before it is made ready again
//   bare                 on the way to or from the hangar, or some of those that stay on deck
export const LOADING=2700  // seconds before the first launch of a wave at which its loads hang
export const CLEAR=2400    // and at which the carts have left
export const MUST=1250     // from here on nothing waits for the camera to look away: the engines start soon
export const COME=5400     // the carts come this long before
const GONE=600,READY=1800,BREAK=1200,BELOW=600
export const armed=kind=>kind==='gbu12'||kind==='gbu38'||kind==='air'
const idle=id=>+id%2?'clean':'bare'
const before=kind=>kind==='air'?'tips':'clean',after=kind=>kind==='air'?'air':'spent'
// Half of a wave gets laser guided bombs, a quarter satellite guided ones, a quarter escorts. By
// number, so that neighbours fly as a pair with the same load.
export function share(jets){
 const list=[...jets].sort((a,b)=>a-b),n=list.length,laser=2*Math.round(n/4),satellite=2*Math.round((n-laser)/4)
 return new Map(list.map((id,i)=>[id,i<laser?'gbu12':i<laser+satellite?'gbu38':'air']))
}
// flights: [{jet,key,at}] of the handler. A pause without launches starts a new wave.
export function waves(flights){
 const list=[]
 for(const f of flights.filter(f=>f.key==='launch').sort((a,b)=>a.at-b.at)){
  let w=list.at(-1)
  if(!w||f.at-w.last>BREAK)list.push(w={from:f.at,last:f.at,jets:[]})
  w.last=f.at;w.jets.push(f.jet)
 }
 for(const w of list)w.loads=share(w.jets)
 return list
}
// The load of one aircraft at second t. must: it may not wait until nobody looks.
export function load(id,t,{flights,rides=[],plan=waves(flights)}){
 const own=flights.filter(f=>f.jet===id&&(f.key==='launch'||f.key==='landing')).sort((a,b)=>a.at-b.at),
  last=own.findLast(f=>f.at<=t),next=own.find(f=>f.at>t&&f.key==='launch'),
  wave=f=>plan.find(w=>f.at>=w.from&&f.at<=w.last),kind=f=>wave(f).loads.get(id),
  down=rides.some(r=>r.down===id&&t>r.t0-BELOW),up=rides.some(r=>r.up===id)
 if(last?.key==='launch')return {kind:t<last.at+GONE?kind(last):after(kind(last)),must:t<last.at+GONE}
 if(down||up&&!next)return {kind:'bare',must:false}
 if(next&&t>wave(next).from-LOADING)return {kind:kind(next),must:t>wave(next).from-MUST}
 if(last&&t<last.at+READY){const out=own.findLast(f=>f.key==='launch'&&f.at<last.at);return {kind:out?after(kind(out)):'spent',must:false}}
 if(next)return {kind:before(kind(next)),must:false}
 return {kind:last?'clean':idle(id),must:false}
}
// A deck without a flight plan stands still just before the first wave of the recorded day
// (apps/deck/Day.json). tests/loads.test.mjs compares the two. 202 and 227 stand at the catapults.
export const FIRST=['205','207','210','211','220','221','222','223'],SECOND=['203','204','206','213','217','224','225','226']
const first=share(FIRST),second=share(SECOND),pair=['202','227']
export const still=id=>pair.includes(id)?'gbu12':first.get(id)||(second.has(id)?before(second.get(id)):idle(id))
// The carts that go out to the aircraft, and what they bring. The others stay at the island.
export const OUT=[['S1','gbu12'],['S6','gbu12'],['S2','gbu38']]
// Which aircraft each of them belongs to at second t, or null for its place at the island.
// full: are the weapons still on it?
export function errands(t,plan){
 const w=t===null?{from:Infinity,loads:second}:plan.find(w=>t>=w.from-COME&&t<w.from-CLEAR),
  busy=t!==null&&plan.find(w=>t>=w.from-CLEAR&&t<w.from+GONE),taken=new Set()
 return OUT.map(([cart,kind])=>{
  if(!w)return {cart,kind,to:null,full:!busy,must:!!busy&&t>busy.from-MUST}
  const to=[...w.loads].find(([id,k])=>k===kind&&!taken.has(id))?.[0]||null
  if(to)taken.add(to)
  return {cart,kind,to,full:true,must:false}
 })
}
