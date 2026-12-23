"""Renders the real page's sound offline for the video or for measuring. Needs playwright and ffmpeg.
Run: python soundtrack.py OUT.wav launch 1 21 landing 2.5 25"""
import base64,pathlib,subprocess,sys,numpy as np
from playwright.sync_api import sync_playwright
OUT,a=sys.argv[1],sys.argv[2:]; VIEW='film'
if a[0].startswith('view='): VIEW=a.pop(0)[5:]
page=pathlib.Path(__file__).resolve().parent.parent/'Ford-F18F-Simulation.html'
JS='''async([mode,t0,t1,view])=>{const R=44100,o=new OfflineAudioContext(2,Math.round((t1-t0)*R),R);sim.setMode(mode);sim.view=view;await sim.build(o);sim.eng.setVolume(.7,0);for(let t=t0,k=0;t<t1;k++,t=t0+k/60){sim.t=t;sim.aim();sim.hear(k/60,true)}
 const b=await o.startRendering(),L=b.getChannelData(0),M=b.getChannelData(1),z=new Float32Array(L.length*2);for(let k=0;k<L.length;k++){z[2*k]=L[k];z[2*k+1]=M[k]}const u=new Uint8Array(z.buffer);let s='';for(let k=0;k<u.length;k+=32768)s+=String.fromCharCode(...u.subarray(k,k+32768));return[btoa(s),JSON.stringify(sim.events()),JSON.stringify(sim.run.sum)]}'''
X=[]
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']); g=b.new_page(viewport=dict(width=1280,height=720)); g.on('pageerror',lambda e:print('ERR',str(e)[:400])); g.goto(page.as_uri()+'#capture'); g.wait_for_function('self.sim&&document.getElementById("load")===null',timeout=300000)
    for i in range(0,len(a),3):
        d,e,s=g.evaluate(JS,[a[i],float(a[i+1]),float(a[i+2]),VIEW]); x=np.frombuffer(base64.b64decode(d),'f4').reshape(-1,2).copy(); n=int(44100*.05); r=np.linspace(0,1,n)[:,None]; x[:n]*=r; x[-n:]*=r[::-1]; X.append(x); print(a[i],e); print(s[:300])
x=np.concatenate(X); print('peak',np.abs(x).max(),'seconds',len(x)/44100); subprocess.run(['ffmpeg','-y','-v','error','-f','f32le','-ar','44100','-ac','2','-i','-',OUT],input=x.tobytes(),check=True)
