export const breeze=.24
const el=id=>document.getElementById(id)
export function panel(start,enabled){
 const state={k:start,light:enabled,from:start,to:start,length:0,elapsed:0}
 function paint(){
  const pc=Math.round(100*state.k)
  el('mix').value=pc;el('pc').textContent=pc+'%'
  el('calm').setAttribute('aria-pressed',pc===0)
  el('swell').setAttribute('aria-pressed',pc===breeze*100)
  el('gale').setAttribute('aria-pressed',pc===100)
  el('ramp').textContent=state.length===30?'Stop':(pc>50?'Clear • 30s':'Storm • 30s')
  el('light').setAttribute('aria-pressed',state.light)
  el('light').textContent='Lightning '+(state.light?'on':'off')
 }
 function move(to,length){
  state.from=state.k;state.to=to;state.elapsed=0;state.length=length
  if(!length)state.k=to
  paint()
 }
 el('mix').oninput=e=>move(+e.target.value/100,0)
 el('calm').onclick=()=>move(0,1.4)
 el('swell').onclick=()=>move(breeze,1.4)
 el('gale').onclick=()=>move(1,1.4)
 el('light').onclick=()=>{state.light=!state.light;paint()}
 el('ramp').onclick=()=>state.length===30?move(state.k,0):move(state.k>.5?0:1,30)
 state.advance=dt=>{
  if(!state.length)return state.k
  state.elapsed+=dt
  const u=Math.min(1,state.elapsed/state.length)
  state.k=state.from+(state.to-state.from)*u*u*(3-2*u)
  if(u>=1)state.length=0
  paint();return state.k
 }
 paint()
 return state
}
