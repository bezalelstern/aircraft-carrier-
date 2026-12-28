// Inline before the viewer bundle so the first picture can paint while
// Three.js and the embedded assets are still loading. No network requests.
import { readFileSync } from 'node:fs'
const files = ['waterline','aerial','reveal','pilots','Hawkeye','tracking','telephoto','gear-crew','Officer','Seahawk','silhouette','exhaust-detail','rail','jet-profile','cockpit']
const cycleSeconds = 36
const shotSeconds = cycleSeconds / files.length
const fadeSeconds = .55
export function loadingScreen() {
  const score = readFileSync(new URL('./loading/Ford-First-Light.mp3',import.meta.url)).toString('base64')
  const pct = seconds => 100 * seconds / cycleSeconds
  const pictures = files.map((name,i) => {
    const url = new URL('./loading/'+name+'.webp',import.meta.url)
    return `<img alt="" style="animation-delay:${(shotSeconds*i-fadeSeconds).toFixed(2)}s" src="data:image/webp;base64,${readFileSync(url).toString('base64')}">`
  })
  return `<style>
#arrival{display:none}
.arriving body> :not(canvas):not(#arrival):not(script):not(style){visibility:hidden!important}
.arriving #arrival{display:block;position:fixed;inset:0;z-index:2147483646;color:#fff;font:500 13px system-ui;touch-action:none}
#arrival .stills{position:absolute;inset:0;overflow:hidden;background:#101820;transition:opacity .85s}
#arrival .stills img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;opacity:0;animation:arrivalShot ${cycleSeconds}s linear infinite}
#arrival .stills:after{content:'';position:absolute;inset:0;background:linear-gradient(transparent 47%,#060e17ee)}
#arrival .caption{position:absolute;bottom:calc(9% + env(safe-area-inset-bottom));left:6%;letter-spacing:.22em;transition:opacity .5s}
#arrival .caption strong{display:block;font-size:clamp(24px,4vw,54px);font-weight:550;letter-spacing:.035em;margin:.18em 0 .6em}
#arrival .caption small{display:flex;align-items:center;gap:12px;font-size:10px;color:#ffdaa2}
#arrival .caption small:before{content:'';width:42px;height:2px;background:currentColor;animation:arrivalPulse 1.5s ease-in-out infinite alternate}
#arrival button{position:absolute;top:calc(5% + env(safe-area-inset-top));right:max(5%,env(safe-area-inset-right));color:white;background:#09111999;border:1px solid #ffffff66;border-radius:22px;font:inherit;padding:11px 18px;cursor:pointer}
#arrival #arrivalMusic{left:max(5%,env(safe-area-inset-left));right:auto}
#arrival.reveal .stills,#arrival.reveal .caption{opacity:0}
@keyframes arrivalPulse{to{opacity:.28;transform:scaleX(.55)}}
@keyframes arrivalShot{0%{opacity:0;transform:scale(1)}${pct(fadeSeconds)}%,${pct(shotSeconds)}%{opacity:1}${pct(shotSeconds+fadeSeconds)}%,100%{opacity:0;transform:scale(1.075)}}
@media(max-aspect-ratio:1/1){#arrival .stills img{object-fit:contain}#arrival .stills:after{background:linear-gradient(transparent 60%,#060e17)}}
@media(prefers-reduced-motion:reduce){#arrival .stills img,#arrival .caption small:before{animation:none}#arrival .stills img:first-child{opacity:1}}
</style>
<div id="arrival"><div class="stills">${pictures.join('')}</div>
<div class="caption">CVN 78<strong>USS Gerald R. Ford</strong><small role="status">LOADING FLIGHT DECK</small></div>
<button id="arrivalSkip" type="button">Skip intro</button>
<button id="arrivalMusic" type="button" aria-pressed="false">Music off</button>
<audio loop preload="none" src="data:audio/mpeg;base64,${score}"></audio></div>
<script>(() => {
 const q=new URLSearchParams(location.search), box=document.getElementById('arrival')
 if(['qa','bench','view'].some(k=>q.has(k))||q.get('intro')==='0'||q.get('live')==='0'){box.remove();return}
 const root=document.documentElement, status=document.getElementById('load')
 root.classList.add('arriving')
 box.dataset.start=performance.now()
 const song=box.querySelector('audio'), music=document.getElementById('arrivalMusic')
 const skip=document.getElementById('arrivalSkip')
 function sync(){
   music.textContent=song.paused?'Music off':'Music on'
   music.setAttribute('aria-pressed',String(!song.paused))
 }
 song.onplay=song.onpause=sync
 function play(){song.play().catch(sync)}
 music.onclick=()=>song.paused?play():song.pause()
 function stop(){
   song.pause()
   music.hidden=true
   observer.disconnect()
 }
 const observer=new MutationObserver(()=>{
   if(!box.isConnected || box.classList.contains('reveal')) stop()
 })
 observer.observe(box,{attributes:true,attributeFilter:['class']})
 observer.observe(box.parentNode,{childList:true})
 skip.onclick=()=>{box.dataset.skip='yes';skip.hidden=true;stop()}
 play()
 const fail=()=>{if(box.isConnected){root.classList.remove('arriving');box.remove()}}
 new MutationObserver(fail).observe(status,{childList:true,characterData:true,subtree:true})
 window.addEventListener('error',fail,{once:true})
 window.addEventListener('unhandledrejection',fail,{once:true})
})()</script>`
}
