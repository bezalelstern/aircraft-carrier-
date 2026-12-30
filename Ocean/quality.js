// S51. Two choices: how detailed the models are, and how fine the sea, shadows
// and reflections are. Medium is what the viewer always did.
export const models={
 // near: pixels per metre on screen above which an aircraft uses its detailed mesh.
 // fittings: distance in metres at which tie-downs, nets and walkways are left out.
 light:{near:Infinity,fittings:120},
 medium:{near:32,fittings:900},
 high:{near:0,fittings:Infinity}
}
export const scenes={
 // mirror: reflection size. every: draw it once in so many frames.
 // simple: reflect only the hull, the island and the platforms. most: these with the stern, the deck edge
 // and the weapon mounts, which is all of the ship that shows in the water. grid: water mesh.
 // grit: the close detail of the flight deck.
 // sharp: lowest and highest pixels per screen pixel. Equal means fixed.
 light:{mirror:[320,180],every:3,simple:true,grid:[330,184],shadow:1024,grit:false,sharp:[.5,1],spray:.6,lens:'mobile'},
 medium:{mirror:[640,360],every:1,simple:'most',grid:[500,280],shadow:2048,grit:true,sharp:[.7,2],spray:1,lens:'high'},
 high:{mirror:[1280,720],every:1,simple:false,grid:[500,280],shadow:4096,grit:true,sharp:[2,2],spray:1,lens:'cinema'}
}
const names=['light','medium','high'],title={light:'Light',medium:'Medium',high:'High'}
const KEY='ford-quality'
const known=x=>names.includes(x)?x:null
export function start(params,store){
 let saved={}
 // A shared or private page may refuse storage.
 try{saved=JSON.parse(store?.getItem(KEY))||{}}catch{}
 return {models:known(params.get('models'))||known(saved.models)||'medium',scene:known(params.get('scene'))||known(saved.scene)||'medium'}
}
export function summary(s){return s.models===s.scene?title[s.models]:title[s.models]+' models, '+title[s.scene].toLowerCase()+' scene'}
// apply(kind, name) does the work. info() returns {fps, triangles}.
export function quality({params,store,apply,info}){
 const state=start(params,store),el=id=>document.getElementById(id)
 function paint(){
  el('quality-open').textContent='Quality: '+summary(state)
  for(const b of document.querySelectorAll('[data-quality]')){
   const [kind,name]=b.dataset.quality.split(' ')
   b.setAttribute('aria-pressed',kind==='both'?state.models===name&&state.scene===name:state[kind]===name)
  }
 }
 function choose(kind,name,user=true){
  for(const k of kind==='both'?['models','scene']:[kind]){state[k]=name;apply(k,name,user)}
  if(user)try{store?.setItem(KEY,JSON.stringify(state))}catch{}
  paint()
 }
 for(const b of document.querySelectorAll('[data-quality]'))b.onclick=()=>choose(...b.dataset.quality.split(' '))
 el('quality-open').onclick=()=>{const open=el('quality-rows').hidden;el('quality-rows').hidden=!open;el('quality-open').setAttribute('aria-expanded',open)}
 paint()
 let since=0
 return {
  state,choose,
  // Call after the models have loaded.
  begin(){for(const k of ['models','scene'])if(state[k]!=='medium'||k==='scene')apply(k,state[k],false)},
  // The line under the buttons, about twice a second and only while it is open.
  // Test mode draws at time 0 and gets it every frame.
  tick(ms){
   if(el('quality-rows').hidden||ms&&ms-since<500)return
   since=ms
   const {fps,triangles}=info(),slow=fps&&fps<24&&(state.models!=='light'||state.scene!=='light')
   el('quality-info').textContent=(fps?Math.round(fps)+' frames a second · ':'')+(triangles/1e6).toFixed(1)+' M triangles'+(slow?' · try Light':'')
  }
 }
}
