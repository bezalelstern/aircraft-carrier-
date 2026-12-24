// Film the offline landing page with its real sound. Needs puppeteer-core, Chrome and ffmpeg.
// node film.mjs OUT.mp4 [part numbers to film again, e.g. 1,3]. Frames stay in /tmp/landing-film.
import p from 'puppeteer-core';import fs from 'fs';import path from 'path';import {execFileSync as x} from 'child_process'
const [,,OUT,redo]=process.argv,FPS=24,dir='/tmp/landing-film/';fs.mkdirSync(dir,{recursive:true})
// parts: start, end, speed, camera, time of a wave-off signal, and for a fixed camera its position, target and field of view on the ship
const PARTS=[{a:3,b:23,view:'film'},{a:-.12,b:.42,speed:1/8,fix:[[52,46,-16],[80,20,-3],34],note:'Same catch, 1/8 speed'},{a:7.4,b:15,view:'film',wave:9.6,note:'Wave off signal at 9.6 s'}]
const page='file://'+path.resolve(import.meta.dirname,'../Ford-F18F-Landing.html')+'#capture'
const br=await p.launch({executablePath:process.env.CHROME||'/usr/bin/google-chrome',headless:'new',protocolTimeout:900000,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']}),g=await br.newPage()
g.on('pageerror',e=>console.log('ERR',e.message));await g.setViewport({width:1280,height:720});await g.goto(page);await g.waitForFunction('self.sim&&!document.getElementById("load")',{timeout:300000})
await g.addStyleTag({content:'#top,#bar2{display:none!important}#lens{top:16px}#dock{max-width:760px}#note{position:fixed;right:16px;top:16px;background:#0d2230;color:#fff;padding:9px 14px 6px;border-radius:4px;font:600 18px Overpass,sans-serif}'})
const pcm=[];let n=0
for(const[i,q]of PARTS.entries()){
 const sp=q.speed||1,len=(q.b-q.a)/sp,frames=Math.round(len*FPS)
 const base=await g.evaluate(q=>{sim.waveAt=q.wave??null;sim.solve();document.getElementById('note')?.remove();if(q.note){const d=document.createElement('div');d.id='note';d.textContent=q.note;document.body.append(d)}return q.fix?sim.run.sum.hit:0},q)
 if(sp===1){const s=await g.evaluate(async(t0,t1)=>{const R=44100,o=new OfflineAudioContext(2,Math.round((t1-t0)*R),R);await sim.build(o);sim.eng.setVolume(.7,0);sim.view='film';for(let t=t0,k=0;t<t1;k++,t=t0+k/60){sim.t=t;sim.aim();sim.hear(k/60,true)}
  const b=await o.startRendering(),L=b.getChannelData(0),M=b.getChannelData(1),z=new Float32Array(L.length*2),F=R*.25;for(let k=0;k<L.length;k++){const f=Math.min(1,k/F,(L.length-k)/F);z[2*k]=L[k]*f;z[2*k+1]=M[k]*f}const u=new Uint8Array(z.buffer);let s='';for(let k=0;k<u.length;k+=32768)s+=String.fromCharCode(...u.subarray(k,k+32768));return btoa(s)},q.a,q.b);pcm.push(Buffer.from(s,'base64'))}
 else pcm.push(Buffer.alloc(Math.round(len*44100)*8))
 for(let k=0;k<frames;k++,n++){const f=dir+String(n).padStart(4,'0')+'.jpg';if(redo&&!redo.split(',').includes(String(i+1))&&fs.existsSync(f))continue
  await g.evaluate((t,q)=>{sim.view=q.fix?'free':q.view;sim.t=t;sim.draw();if(q.fix){document.getElementById('lens').hidden=true;const c=sim.cam,V=a=>sim.hull.localToWorld(new sim.THREE.Vector3(...a)),r=sim.renderer;c.position.copy(V(q.fix[0]));c.up.set(0,1,0);c.lookAt(V(q.fix[1]));c.fov=q.fix[2];c.updateProjectionMatrix();r.setScissorTest(false);r.setViewport(0,0,innerWidth,innerHeight);r.render(sim.scene,c)}},base+q.a+k/FPS*sp,q)
  await g.screenshot({path:f,type:'jpeg',quality:92})}
 console.log('part',i+1,frames,'frames')}
await br.close();fs.writeFileSync(dir+'sound.f32',Buffer.concat(pcm))
x('ffmpeg',['-y','-v','error','-framerate',''+FPS,'-i',dir+'%04d.jpg','-f','f32le','-ar','44100','-ac','2','-i',dir+'sound.f32','-frames:v',''+n,'-c:v','libx264','-crf','20','-preset','slow','-pix_fmt','yuv420p','-c:a','aac','-b:a','160k','-shortest','-movflags','+faststart',OUT]);console.log('done',OUT,n)
