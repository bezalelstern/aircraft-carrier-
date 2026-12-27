// What the lights of every model are set to. mode: 'auto' follows the evening and bad
// weather, 'on' and 'off' do not. Each model also has circuits that can be left out.
export const MODELS={
 ship:['navigation','edge','landing','aid','status','amber','blue','searchlight'],
 F18F:['position','formation','strobe','taxi','approach'],
 E2D:['position','formation','strobe','taxi','approach'],
 MH60R:['position','formation','strobe','taxi'],
 MH60S:['position','formation','strobe','taxi'],
 tractors:['head','tail'],
 crew:['wands']
}
export const AIRCRAFT=['F18F','E2D','MH60R','MH60S']
const KEY='ford-lights-v1',SPARE=new Set(['searchlight']) // off until someone asks for it
export function lightset(){
 const state={},heard=new Set()
 // The rule of a working flight deck: between sunset and sunrise an aircraft on deck is
 // dark. It shows its lights for the launch and the landing.
 let dark=false
 // each: the living deck decides for every single F/A-18F which one shows its lights.
 let each=false
 // Is a landing on? The landing area is dark without one. A viewer without landings leaves it lit.
 let recovery=true,open=1
 let store=null
 for(const m in MODELS)state[m]={mode:'auto',level:0,circuits:Object.fromEntries(MODELS[m].map(c=>[c,!SPARE.has(c)]))}
 // Read the saved settings and keep later changes. A private page may refuse storage,
 // and an old entry may hold other names.
 function keep(where){
  store=where
  try{const saved=JSON.parse(store?.getItem(KEY))||{};for(const m in MODELS){if(['auto','on','off'].includes(saved[m]?.mode))state[m].mode=saved[m].mode;for(const c of MODELS[m])if(typeof saved[m]?.circuits?.[c]==='boolean')state[m].circuits[c]=saved[m].circuits[c]}}catch{}
 }
 function tell(){
  try{store?.setItem(KEY,JSON.stringify(Object.fromEntries(Object.entries(state).map(([m,{mode,circuits}])=>[m,{mode,circuits}]))))}catch{}
  for(const f of heard)f()
 }
 return {
  state,keep,
  set dark(on){dark=on},
  set each(on){each=on},
  set recovery(on){recovery=on},
  // Landing area and landing aid, 0 to 1.
  landing:()=>open,
  // Does the rule keep an aircraft of this type dark on deck? 'on' and 'off' overrule it.
  hidden(type){return dark&&AIRCRAFT.includes(type)&&state[type].mode==='auto'},
  mode(model,value){for(const m of model==='all'?Object.keys(MODELS):[model].flat())state[m].mode=value;tell()},
  circuit(model,name,on){state[model].circuits[name]=on;tell()},
  onchange(f){heard.add(f)},
  // Move every model towards its level. auto: 0 to 1, how much the hour asks for light.
  step(auto,k){for(const m in state){const s=state[m],want=s.mode==='auto'?auto:+(s.mode==='on');s.level+=(want-s.level)*k}open+=(+(recovery||state.ship.mode==='on')-open)*k},
  // For the lamps of one aircraft type. every: strobes flash without running engines.
  aircraft(type){const {mode,level,circuits:c}=state[type];return {on:level,parked:dark&&mode==='auto'&&!(each&&type==='F18F')?0:level,groups:[+c.position,+c.formation,+c.strobe],every:mode==='on',// Nobody blinds the deck crew: the taxi light of an aircraft with wheels waits for 'on'.
  taxi:c.taxi&&(mode==='on'||mode==='auto'&&/^MH60/.test(type)),approach:c.approach&&mode!=='off'}}
 }
}
