import {shipAir} from './marine-air.js'
import {assets,ready} from './assets.js'
import {panel,breeze} from "./panel.js"
import {rain,lightning} from "./weather.js"
import {spray} from "./spray.js"
import {experiments} from "./experiments.js"
import {sky} from "./sky.js"
import {ocean} from "./sea.js"
import {frontFirst} from './front.js'
import {shadowReads} from './shadowreads.js'
import {mark,listen} from './passes.js'
import {casting} from './caster.js'
import {carrier,mover,DECK} from './carrier.js'
import {jets,layouts} from './jets.js'
import {stores,shuttleWear} from './stores.js'
import {wing} from './wing.js'
import {daylightCover,daySun,dayFill} from './daylight-profile.js'
import {daylight} from './daylight.js'
import {setSun,light,sunWeight} from '../apps/film/golden.mjs'
import {cloudSampler} from './moonlight.js'
import {aircraftLight} from './aircraft-finish.js'
import {sunclock} from './sunclock.js'
import {contactLight,deckDetail} from './deck-shadow.js'
import {suncast} from './suncast.js'
import {still as resting} from './still.js'
import {prepare} from './prepare.js'
import {shipLights} from './shiplights.js'
import {lightset,AIRCRAFT} from './lightset.js'
import {meshView} from './meshview.js'
import {wetness} from './wet.js'
import {deckGrit} from './grit.js'
import {deflectorWear} from './deflectorwear.js'
import {sharpness} from './sharpness.js'
import {quality,models,scenes} from './quality.js'
import {cameras} from "./cameras.js"
import * as T from 'three'
shadowReads()
const params=new URLSearchParams(location.search)
const scene=new T.Scene(),cam=new T.PerspectiveCamera(36,1,.5,22000)
// The benchmark reloads the page once without antialiasing, which cannot change while it runs.
let noaa=false
try{noaa=sessionStorage.getItem('benchNoAA')==='1';sessionStorage.removeItem('benchNoAA')}catch{}
const renderer=new T.WebGLRenderer({antialias:!noaa,powerPreference:'high-performance',preserveDrawingBuffer:location.search.includes("qa")})
document.body.append(renderer.domElement)
// Only the ship uses tone mapping. Sky, sea and spray write final colors.
renderer.toneMapping=T.ACESFilmicToneMapping
cam.layers.enable(DECK)
// The benchmark holds the picture at its own size and watches each frame.
let held=null,watcher=null
const tall=()=>held?held[1]:innerHeight
const size=()=>{const [w,h]=held||[innerWidth,innerHeight];cam.aspect=w/h;cam.updateProjectionMatrix();renderer.setSize(w,h,!held)}
size()
scene.background=new T.Color(0x9cc9eb)
const sun=new T.DirectionalLight(0xfff4df,2.1)
renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFShadowMap;renderer.shadowMap.autoUpdate=false;casting(renderer)
let grit // the close detail of the deck, see grit.js
sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);sun.shadow.normalBias=.095
scene.add(sun,sun.target)
const relight=daylight(scene,renderer)
const mesh=meshView(renderer,scene)
let lit=null
let soak=()=>{},weapons,fleet,squad,deck=layouts[params.get('deck')]?params.get('deck'):'flight'
scene.fog=new T.FogExp2(0x85959f,0)
const ship=new T.Group()
scene.add(ship)
let storm={calm:0,storm:1}[params.get('weather')]??breeze
const still=matchMedia("(prefers-reduced-motion: reduce)").matches
// The loading screen draws lots for the light of this visit
const first={day:0,night:2}[params.get('time')||self.loadingScreen?.light]??1
const clock=sunclock(first,still)
const sunsetMenu=document.getElementById('sunsetStyle')
const sunsets=new Map([
 ['original',null],
 ['natural',{id:1,sun:new T.Color(0xffc37e),power:4.55,fill:1.72,fog:new T.Color(0xada697),density:.00050}],
 ['haze',{id:2,sun:new T.Color(0xffae54),power:5.25,fill:1.45,fog:new T.Color(0xf3b463),density:.00245}],
 ['after',{id:3,sun:new T.Color(0xffbd72),power:3.1,fill:2.86,fog:new T.Color(0x637685),density:.00091}]
])
let sunsetName=sunsets.has(params.get('sunset'))?params.get('sunset'):'original'
const golden={enabled:false,degrees:3.5,ev:0,
 set(on){
  if(on && !this.enabled){this.previous=clock.target;lighting(1,true)}
  if(!on && this.enabled)lighting(this.previous,true)
  this.enabled=on
  syncSunset()
  shadows?.redraw()
 }
}
function syncSunset(){
 sunsetMenu.value=clock.target===1&&!golden.enabled&&!golden.filmLight?.()?sunsetName:''
}
sunsetMenu.onchange=()=>{
 if(!sunsets.has(sunsetMenu.value))return
 sunsetName=sunsetMenu.value
 // Use the regular time button to leave film matching or Golden Hour.
 document.getElementById('sunset').click()
}
function lighting(value,snap=false){
 clock.set(value,snap)
 syncSunset()
 ;['day','sunset','night'].forEach((id,i)=>document.getElementById(id).setAttribute('aria-pressed',value===i))
}
lighting(first,true)
document.getElementById('day').onclick=()=>lighting(0)
document.getElementById('sunset').onclick=()=>lighting(1)
document.getElementById('night').onclick=()=>lighting(2)
// Mesh view. The shadow map is not drawn while it is on, so draw it again after.
function look(on,through=mesh.through){
 if(mesh.on&&!on)shadows?.redraw()
 mesh.on=on;mesh.through=through
 document.getElementById('solid').setAttribute('aria-pressed',!on)
 document.getElementById('mesh').setAttribute('aria-pressed',on)
 document.getElementById('through').setAttribute('aria-pressed',on&&through)
}
document.getElementById('solid').onclick=()=>look(false)
document.getElementById('mesh').onclick=()=>look(true)
document.getElementById('through').onclick=()=>look(true,!(mesh.on&&mesh.through))
let t=0,last=0,paused=params.has('qa'),speed=22
const {view:preset,ride,c,stand}=cameras(cam,renderer.domElement,ship)
// The chosen view, until somebody moves the camera or the director takes it.
let chosen=null
const view=key=>{preset(key);chosen=key}
c.addEventListener('start',()=>chosen=null)
const lensFor=shape=>36+27*T.MathUtils.clamp((1.45-shape)/.9,0,1) // as in cameras.js
onresize=()=>{
 if(held)return
 const usual=Math.abs(cam.fov-lensFor(cam.aspect))<.01
 size()
 if(chosen)view(chosen)
 // Turning a phone keeps the own view, with the lens for the new shape.
 else if(usual){cam.fov=lensFor(cam.aspect);cam.updateProjectionMatrix()}
}
// A line over the picture when it cannot go on.
function notice(text){
 let box=document.getElementById('notice')
 if(!box){
  box=document.createElement('div');box.id='notice';box.setAttribute('role','alert')
  box.style.cssText='position:fixed;left:50%;top:40%;transform:translateX(-50%);z-index:2147483647;max-width:min(420px,86vw);padding:16px 18px;border-radius:14px;background:#081c2cf2;color:#f6fbff;font:500 15px/1.4 system-ui;text-align:center'
  const button=document.createElement('button');button.textContent='Reload';button.style.cssText='display:block;margin:12px auto 0;min-height:44px;padding:0 20px'
  button.onclick=()=>location.reload();box.append(document.createElement('span'),button);document.documentElement.append(box)
 }
 box.firstChild.textContent=text
}
// three.js starts again after this, but the kept light and shadow maps are gone.
renderer.domElement.addEventListener('webglcontextlost',()=>notice('The device took back the graphics memory. Reload to go on.'))
let fps=0,sparkle=1,store=null,sheltered=false
try{store=params.has('qa')?null:localStorage}catch{}
// Lights come on by themselves in the evening and in bad weather, as navigation rules
// ask from sunset to sunrise and in poor visibility.
const lamps=lightset()
const sharp=sharpness(params.has('qa')?+params.get('ratio')||1:devicePixelRatio,r=>renderer.setPixelRatio(r))
let drawn=0
function frame(ms){
 drawn++
 watcher?.begin(ms)
 sharp.frame(ms-last)
 if(ms>last&&ms-last<1000)fps+=(1000/(ms-last)-fps)*(fps?.06:1)
 const elapsed=Math.max(0,(ms-last)*.001),dt=Math.min(.24,elapsed);last=ms
 const step=flight?.advance(dt,paused)
 if(step){t=step.time;update(t,step.dt,step.dt,step.jump)}
 else{if(!paused)t+=dt;update(t,dt,elapsed)}
 if(!flight?.locked()){ride();c.update()}else chosen=null
 flight?.tick(paused?0:(step?.dt??dt),paused,!!step)
 cam.position.y=Math.max(cam.position.y,1.3,sea.surface(cam.position.x,cam.position.z)+2.1*storm)
 const near=flight?.tracking()?flight.near():T.MathUtils.clamp((cam.position.length()-179)*.015,.28,9)
 if(Math.abs(cam.near-near)>.01){cam.near=near;cam.updateProjectionMatrix()}
 if(fittings.length){const far=cam.position.length()>models[grade.state.models].fittings;for(const o of fittings)o.visible=!far}
 fleet?.update(cam,tall()*sharp.ratio);squad?.update(cam,tall()*sharp.ratio);weapons?.update(cam,tall()*sharp.ratio)
 // A benchmark experiment that breaks the picture is reported, and the loop goes on.
 try{
 if(mesh.on)mesh.render(cam)
 else{
  mark('other')
  flight?.before(scene)
  // The close camera can resolve small gaps. Tighten the filter and
  // reduce the receiver offset without resizing or redrawing the map.
  const detail=contactLight.value*deckDetail(cam.position,sun.shadow.mapSize.x)
  sun.shadow.normalBias=.095-.041*detail
  sun.shadow.radius*=1-.29*detail
  shadows?.before(clock.direction)
  const restore=flight?.prepareInstances?.()
  mark('sunmap')
  try{renderer.render(scene,cam);tally=renderer.info.render.triangles}
  finally{restore?.();shadows?.after()}
 }
 // The mesh view leaves out the weather, so no rain drops on its lens either.
 mark('lens')
 flight?.finish(t,mesh.on?0:storm)
 }catch(e){if(!watcher)throw e;renderer.setRenderTarget(null);watcher.fail(e)}
 grade.tick(ms)
 watcher?.end(ms)
}
// One picture that fails must not stop the next ones. The same error is written once.
let told='',failed=0
function loop(ms){
 try{frame(ms);failed=0}
 catch(e){
  if(told!==(told=String(e)))console.error(e)
  renderer.setRenderTarget(null)
  if(++failed===90)notice('The picture cannot be drawn. Reload to try again.')
 }
 requestAnimationFrame(loop)
}
const front=frontFirst(renderer,scene)
const drops=rain(scene,cam),sea=ocean(scene,ship,renderer,params),air=sky(scene),spritz=spray(scene,sea.uniforms)
const {solar:sunThroughCloud,lunar:moonThroughCloud}=cloudSampler(sea.uniforms.detail.value)
let shadows,extension,flight,parts,fittings=[]
const grade=quality({params,store,info:()=>({fps:params.has('qa')?0:fps,triangles:tally}),apply(kind,name,user){
 if(kind==='models'){for(const f of [fleet,squad])f?.detail(models[name].near);return}
 const s=scenes[name]
 if(grit)grit.on=s.grit
 sea.refine(s);shadows?.resize(s.shadow);sharp.limits(...s.sharp);sparkle=s.spray
 if(user)lens(s.lens)
}})
// The flight deck viewer has a lens effect with the same three steps.
function lens(name){const el=document.getElementById('quality');if(el){el.value=name;el.dispatchEvent(new Event('change'))}}
let tally=0
export function registerExperience(factory){extension=factory}
const weather=panel(storm,!matchMedia("(prefers-reduced-motion: reduce)").matches)
const white=new T.Color(0xfff4df),amber=new T.Color(0xff8f45),pale=new T.Color(0xdfe8ee),haze=new T.Color(0x85959f),mist=new T.Color(0xb37d73),murk=new T.Color(0x806d80),moonlight=new T.Color(0x9db7ee),dark=new T.Color().setRGB(.010,.019,.038)
function update(t,dt,elapsed,jump=false){
 storm=weather.advance(dt)
 const hour=clock.advance(elapsed),d=Math.min(1,hour),n=Math.max(0,hour-1),veil=T.MathUtils.smoothstep(storm,.08,.96)
 const sunset=d>0&&n<1&&!golden.enabled&&!golden.filmLight?.()?sunsets.get(sunsetName):null
 const style=sunset?.id??0
 assets.sunsetStyle.value=style
 const evening=d*(1-n)
 const warmth=golden.enabled?sunWeight(storm):0
 if(style===3)clock.direction.setY(clock.direction.y-.046*evening).normalize()
 if(golden.enabled)setSun(clock.direction,golden.degrees)
 assets.dusk.value=d;assets.night.value=n;assets.solar.value.copy(clock.direction)
 const flash=weather.light?lightning(t,storm):0
 drops(t,storm,speed);spritz(t,speed,sharp.ratio,sparkle,tall(),sheltered);air(t,storm,flash)
 sea.uniforms.flash.value=flash
 const cover=daylightCover(storm)
 assets.skyCover.value=T.MathUtils.lerp(cover,storm,d)
 assets.airWeight.value=(1-d)*(1-T.MathUtils.smoothstep(cover,.22,.80))
 const clearDay=(1-d)*(1-T.MathUtils.smoothstep(cover,.16,.90))
 const moon=n>0?moonThroughCloud(clock.direction,t,storm):0
 sea.uniforms.moonStrength.value=moon
 aircraftLight.day.value=clearDay
 aircraftLight.night.value=n
 aircraftLight.moon.value.set(clock.direction.x,clock.direction.y,clock.direction.z,moon)
 // Even in diffuse light the wheels still shield the deck beneath them.
 const sunClear=sunset ? evening*(1-veil) : 0
 assets.eveningStrength.value=sunClear
 aircraftLight.evening.value=sunClear
 contactLight.value=.52+.48*clearDay+.27*n+.36*sunClear
 const transmission=sunset ? sunThroughCloud(clock.direction,t,style===3) : 1
 assets.solarThrough.value=1-sunClear*(1-transmission)
 const rim=sunClear*(style===2 ? .82 : .57)
 relight(storm,d,n,warmth+rim,golden.enabled?golden.degrees:0,style)
 soak(storm,paused?0:dt,params.has('qa'),style===3 ? .58*evening : 0)
 sun.intensity=T.MathUtils.lerp(daySun(cover),4.9*(1-veil)+.45*veil,d)+1.5*flash
 scene.environmentIntensity=T.MathUtils.lerp(dayFill(cover),1.95-.2*veil,d)+.35*flash
 sun.color.copy(white).lerp(amber,d).lerp(pale,T.MathUtils.lerp(cover,veil,d)).lerp(moonlight,n)
 sun.intensity=T.MathUtils.lerp(sun.intensity,.20+.55*moon+1.5*flash,n)
 scene.environmentIntensity=T.MathUtils.lerp(scene.environmentIntensity,2.2+.35*flash,n)
 scene.fog.color.copy(haze).lerp(mist,d).lerp(murk,d*veil)
 scene.fog.color.lerp(dark,n)
 scene.fog.density=(storm*.00090+d*(1-storm)*.00037*(1-.6*n))*Math.sqrt(1-assets.airWeight.value)
 if(sunset){
  const clear=sunClear
  sun.color.lerp(sunset.sun,clear)
  sun.intensity+=(sunset.power-4.9)*clear
  sun.intensity*=assets.solarThrough.value*(1+.14*clear)
  scene.environmentIntensity+=(sunset.fill-1.95)*clear
  scene.fog.color.lerp(sunset.fog,clear)
  scene.fog.density+=(sunset.density-.00037)*clear*(1-storm)
 }
 const auto=Math.max(T.MathUtils.smoothstep(d,.35,.9),T.MathUtils.smoothstep(storm,.45,.75)),scale=tall()*sharp.ratio/(2*Math.tan(cam.fov*Math.PI/360))
 lamps.step(auto,params.has('qa')?1:1-Math.exp(-elapsed/.45))
 light(scene,sun,warmth)
 sun.shadow.radius*=1+sunClear*(.58+1.6*(1-transmission))+.54*n*(1-moon)
 for(const type of AIRCRAFT){const {parked,groups,every}=lamps.aircraft(type);(type==='F18F'?fleet?.lights:squad?.lights[type])?.update(parked,Math.max(d,.75*storm),t,scale,storm,groups,every)}
 sea(t,paused?0:dt,speed,jump||params.has("qa"),storm)
 mark('floodmaps')
 lit?.({on:lamps.state.ship.level,circuits:lamps.state.ship.circuits,landing:lamps.landing(),dark:Math.max(n,.32*d,.3*storm),night:n,time:t,pixels:scale,storm})}
let arrange
async function start(){
 const model=await carrier(renderer)
 const sharpest=Math.min(8,renderer.capabilities.getMaxAnisotropy())
;[fleet,squad]=await Promise.all([jets(sharpest),wing(sharpest)])
 weapons=await stores(sea.uniforms.detail)
 fleet.onload(weapons.park)
 model.add(fleet.group,squad.group,weapons.group)
 const move=mover(model)
 arrange=(name,flying=false)=>{
  deck=name;fleet.show(name,flying);squad.show(name)
  // The aircraft waiting behind catapult 2 needs the raised deflector.
  move('deflector_2',name==='flight'?50:0)
  shadows.redraw()
  for(const b of document.querySelectorAll('[data-deck]'))b.setAttribute('aria-pressed',b.dataset.deck===name)
 }
 model.position.x=-168
 ship.add(model);front(model)
 const fixed=resting(model.getObjectByName('CVN78_Ford'),[fleet.group,squad.group,weapons.group,model.getObjectByName('Equipment')])
 shadows=suncast(renderer,sun,ship,sea.uniforms,fixed,()=>fleet.shadow.visible=squad.shadow.visible=true,()=>fleet.shadow.visible=squad.shadow.visible=false)
 fittings=['TieDowns','SafetyNets','Walkways'].map(n=>model.getObjectByName(n)).filter(Boolean)
 grade.begin()
 arrange(deck)
 // Close detail of the deck. It is left out on Light.
 grit=deckGrit(model,renderer,sea.uniforms);grit.on=scenes[grade.state.scene].grit
 shuttleWear(model,sea.uniforms.detail)
 const worn=deflectorWear(model) // the back of the raised blast deflectors
 soak=wetness(model,sea.uniforms);soak(storm,0,true)
 const shade=v=>()=>{fleet.shadow.visible=squad.shadow.visible=v}
 lit=shipLights({renderer,scene,ship,model,parts:fixed,before:shade(true),after:shade(false)})
 const again=shadows.redraw;shadows.redraw=()=>{again();lit.redraw()}
 if(extension)flight=await extension({golden,renderer,model,cam,c,move,arrange,view,shadows,deck:()=>deck,
  pause(value){paused=value;document.getElementById('pause').textContent=paused?'Play':'Pause'},
  play(){paused=false;document.getElementById('pause').textContent='Pause'},
  time:()=>t,paused:()=>paused,mesh:()=>mesh.on,
  fleet,squad,weapons,stand,lights:lit,lamps,store,drawn:()=>drawn,cameraTaken:()=>flight?.free(),
  gear:model.getObjectByName('Equipment').tractors,
  // The deck hides the water beside the hull: walk mode turns the spray off there.
  shelter:on=>{sheltered=on},
  env:()=>({dusk:Math.min(1,clock.value),night:Math.max(0,clock.value-1),storm,wet:soak.level(),flash:sea.uniforms.flash.value,lightning:weather.light,pixels:tall()*sharp.ratio}),
  bench:{noaa,hold(w,h,ratio){held=[w,h];sharp.pin(ratio);size()},release(ratio){held=null;sharp.free(ratio);size()},ratio:()=>sharp.ratio,watch(w){watcher=w;listen(w&&(name=>w.part(name)))},quality:name=>grade.choose('both',name,false),
   without:part=>(parts??=experiments({renderer,scene,ship,sun,sea,shadows,fleet,squad}))[part]?.()}})
 shipAir(ship,assets.airWeight,assets.solar,assets.skyCover)
 // A saved choice also sets the lens, once the flight deck viewer has started.
 if(grade.state.scene!=='medium')lens(scenes[grade.state.scene].lens)
 view(params.get('view')||'Golden')
 // Behind the loading screen, or for a measurement with ?prepare
 const screen=self.loadingScreen
 if(screen&&!screen.over||params.has('prepare')){
  await flight?.prepare?.()
  update(t,0,0,true)
  lit.adopt()
  scene.updateMatrixWorld(true)
  const draw=(rain=0)=>{
   shadows.redraw();flight?.before(scene);shadows.before(clock.direction)
   // One pixel is enough: the card gets every shader and shape, and fills no picture
   renderer.setScissor(0,0,1,1);renderer.setScissorTest(true)
   try{renderer.render(scene,cam)}finally{shadows.after()}
   flight?.finish(t,rain,true)
   renderer.setScissorTest(false)
  }
  // The other times of day light other lamps, and the golden hour has a lens of its own
  const seat=()=>flight?.seat?.(()=>{scene.updateMatrixWorld(true);draw()})
  const hour=value=>()=>{clock.set(value,true);update(t,0,10,true);draw(1)}
  self.prepared=await prepare({renderer,scene,cam,begin(){flight?.before(scene)},draw,report:screen?.prepared,
   more:[seat,...(golden.enabled?[]:[hour(0),hour(1),hour(2),()=>{clock.set(first,true);flight?.golden?.(()=>{update(t,0,10,true);draw()})}])]})
  if(!golden.enabled){clock.set(first,true);update(t,0,10,true)}
  shadows.redraw()
 }
 document.querySelector('#load').remove()
 if(params.has('qa'))window.lightQA=(x,dt=0)=>{lighting(x,dt===0);clock.advance(dt);return clock.value}
 if(params.has('qa'))window.wornQA=on=>worn.on=on
 if(params.has('qa'))window.gritQA=on=>on===undefined?grit.on:grit.on=on
 if(params.has('qa'))window.place=p=>{cam.position.set(p[0],p[1],p[2]);c.target.set(p[3],p[4],p[5]);c.update()}
 if(params.has("qa"))window.lampQA=lit
 if(params.has('qa'))window.shot=(v,time)=>{if(v)view(v);t=time;frame(0);return {storm,dusk:clock.value,mesh:mesh.on,gpu:sea.gpu,jets:fleet.state(),wing:squad.state(),...renderer.info.render,pose:[ship.position.y,ship.rotation.x,ship.rotation.z],heap:performance.memory?.usedJSHeapSize}}
 if(params.has('qa'))frame(0);else loop(0)
}
ready.then(start).catch(e=>{document.querySelector('#load').textContent=e.message;console.error(e)})
import {views} from './cameras.js'
const $=s=>document.querySelector(s)
function compare(stage){
 assets.newMaps.value.setScalar(Number(stage!==26))
 sea.uniforms.contactMode.value=Number(stage>31)
 for(const key of ['old','maps','new'])$('#'+key).setAttribute('aria-pressed',key===(stage===26?'old':stage===31?'maps':'new'))
}
$('#home').onclick=()=>{flight?.stop();look(false);sunsetName='original';lighting(1);$('#swell').click();$('#camera').value='Golden';flight?.free();view('Golden')}
$('#more').onclick=()=>{const open=$('#extras').hidden;$('#extras').hidden=!open;$('#more').setAttribute('aria-expanded',open);$('#more').textContent=open?'Less −':'More +'}
// Short controls of the sea viewer. The flight deck viewer has a panel with every circuit.
const cycle=(id,values,text,set)=>{let i=0;$(id).onclick=()=>{i=(i+1)%values.length;set(values[i]);$(id).textContent=text[i];$(id).setAttribute('aria-pressed',i>0)}}
cycle('#beacons',['auto','on','off'],['Jet lights auto','Jet lights on','Jet lights off'],v=>lamps.mode(AIRCRAFT,v))
cycle('#lamps',['auto','on','off'],['Ship lights auto','Ship lights on','Ship lights off'],v=>lamps.mode('ship',v))
cycle('#floods',['both','amber','blue','off'],['Floods amber + blue','Floods amber','Floods blue','Floods off'],v=>{for(const c of ['amber','blue'])lamps.circuit('ship',c,v==='both'||v===c)})
cycle('#runway',[true,false],['Landing lights on','Landing lights off'],v=>{for(const c of ['landing','aid'])lamps.circuit('ship',c,v)})
$('#old').onclick=()=>compare(26)
$('#maps').onclick=()=>compare(31)
$('#new').onclick=()=>compare(35)
compare(params.get('assets')==='off'?26:params.get('contact')==='off'?31:35)
for(const v of Object.keys(views))$('#camera').add(new Option(v,v))
$('#camera').value=params.get('view')||'Golden'
$('#camera').onchange=e=>{flight?.free();view(e.target.value)}
$('#speed').oninput=e=>{speed=+e.target.value;$('#speedOut').value=speed+' kn'}
for(const b of document.querySelectorAll('[data-deck]'))b.onclick=()=>{flight?.stop();arrange?.(b.dataset.deck)}
$('#pause').onclick=()=>{paused=!paused;$('#pause').textContent=paused?'Play':'Pause'}
$('#toggle').onclick=()=>{$("#weather").hidden=$("nav").hidden=!$('nav').hidden;$('#toggle').textContent=$('nav').hidden?'Show':'Hide'}
onkeydown=e=>{
 // Ctrl+F searches the page, and a letter in a field is typing.
 if(e.ctrlKey||e.metaKey||e.altKey||e.target.matches?.('input,select,textarea'))return
 if(e.key==='h')$('#toggle').click()
 if(e.key==='f'){$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=!$('#toggle').hidden;$('#toggle').textContent='Hide'}
}
if(params.has('qa'))$("#weather").hidden=$("nav").hidden=$('#toggle').hidden=true
