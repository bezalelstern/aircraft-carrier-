"""Render shots of Shots.json. python3 render.py OUT [--shots a,b] [--samples 12] [--size 1280x536] [--still T | --every K]"""
import argparse,base64,json,os,sys,time
from pathlib import Path
import numpy as np,cv2
from playwright.sync_api import sync_playwright
HERE=Path(__file__).resolve().parent
a=argparse.ArgumentParser();a.add_argument('out');a.add_argument('--shots');a.add_argument('--samples',type=int);a.add_argument('--size',default='1280x536');a.add_argument('--still',type=float);a.add_argument('--every',type=int,default=1);a.add_argument('--info',action='store_true');a=a.parse_args()
sys.path.insert(0,str(HERE));from grade import grade
W,H=map(int,a.size.split('x'));S=json.loads((HERE/'Shots.json').read_text());out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as play:
    b=play.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/google-chrome'),args=['--no-sandbox','--enable-unsafe-swiftshader','--use-angle=swiftshader','--disable-dev-shm-usage'])
    p=b.new_page(viewport={'width':W,'height':H});p.set_default_timeout(900000)
    p.on('pageerror',lambda e:print('ERROR',str(e)[:400]));p.on('console',lambda m:print('ERROR',m.text[:600]) if m.type=='error' and 'ERR_' not in m.text else None)
    p.goto((HERE.parents[1]/'Ocean/dist/Ford-Experience.html').as_uri()+'?qa&deck=flight&time=sunset');p.wait_for_function('!!window.flightQA');p.add_script_tag(path=str(HERE/'film.js'))
    for s in S['shots']:
        if a.shots and s['id'] not in a.shots.split(','):continue
        p.evaluate('([s,w,h])=>film.begin(s,w,h)',[s,W,H]);n=round((s['end']-s['start'])*24);ks=range(0,n,a.every) if a.still is None else [round((a.still-s['start'])*24)]
        for k in ks:
            f=out/f"{s['id']}-{k:04d}.png"
            if f.exists() and a.still is None:continue
            t0=time.time();r=p.evaluate('([s,t,n])=>film.frame(s,t,n)',[s,s['start']+k/24,a.samples or s.get('samples',12)])
            x=(np.frombuffer(base64.b64decode(r),'<u2').reshape(H,W,3)[::-1].astype('f')/65535)**2*16
            q=np.sqrt(np.clip(x/16,0,1));cv2.imwrite(str(f),(q[...,::-1]*65535).astype('u2'));cv2.imwrite(str(f).replace('.png','.jpg'),grade(x,s,k),[1,93]);print(s['id'],k,'%.1f s'%(time.time()-t0),flush=True)
        if a.info:print(json.dumps(p.evaluate('film.info()')))
    b.close()
