"""Render any film reel as pictures. Build the viewer first: node Ocean/experience.mjs
python3 apps/film/render.py OUT [--angles | --first-light | --recovery | --full-film | --reference-cut | --deck-traffic] [--shots a,b] [--size 1280x536] [--samples N] [--still SHOT:FRAME] [--every K]
A finished picture is kept and skipped next time, unless its shot, size, number of samples or the viewer changed."""
import argparse,base64,hashlib,json,os,subprocess,sys,time
from pathlib import Path
import numpy as np,cv2
from playwright.sync_api import sync_playwright
HERE=Path(__file__).resolve().parent;REPO=HERE.parents[1];sys.path.insert(0,str(HERE));from grade import grade
args=argparse.ArgumentParser();args.add_argument('out');args.add_argument('--shots');args.add_argument('--samples',type=int);args.add_argument('--size',default='1280x536');args.add_argument('--still',action='append');args.add_argument('--every',type=int,default=1)
args.add_argument('--golden-hour', action='store_true', help='Use the Cinematic Golden Hour lighting and grade')
args.add_argument('--elevation', type=float, default=3.5)
args.add_argument('--ev', type=float, default=0.)
reels=args.add_mutually_exclusive_group()
reels.add_argument('--angles',action='store_true')
reels.add_argument('--first-light',action='store_true',help='Render the First Light edit in Golden Hour')
reels.add_argument('--recovery',action='store_true',help='Deck life through final reveal')
reels.add_argument('--full-film',action='store_true',help='Launch plus recovery, 116.5 seconds')
reels.add_argument('--reference-cut',action='store_true',help='Deck Cycle, 83 cuts at 24 fps')
reels.add_argument('--deck-traffic',action='store_true',help='Deck Cycle with lift, taxi and crew inserts')
a=args.parse_args()
reel='first-light' if a.first_light else 'angles' if a.angles else 'original'
source={'first-light':'FirstLight.json','angles':'Angles.json','original':'Shots.json'}[reel]
if a.first_light: a.golden_hour=True
extended=a.deck_traffic or a.recovery or a.full_film or a.reference_cut
if extended:
    if a.golden_hour: args.error('The extended edits use the sunset film grade')
    source='Reference.json' if a.reference_cut or a.deck_traffic else 'Recovery.json'
    reel='reference-cut' if a.reference_cut else 'full-film' if a.full_film else 'recovery'
if not 2 <= a.elevation <= 6 or not -1 <= a.ev <= 1:
    args.error('Elevation must be 2–6 degrees and EV must be between -1 and 1')
if not a.golden_hour and (a.elevation != 3.5 or a.ev != 0):
    args.error('Specify --golden-hour when overriding elevation or EV')
W,H=map(int,a.size.split('x'));LIST=json.loads((HERE/source).read_text())
if a.deck_traffic:
    reel='deck-traffic'
    LIST['shots'][29:29]=json.loads((HERE/'Traffic.json').read_text())['shots']
    LIST['title']='Deck Cycle • Traffic'
if a.full_film:
    launch=json.loads((HERE/'FirstLight.json').read_text())['shots']
    LIST['shots']=[dict(s,shake=0,id='full_'+s['id']) for s in launch]+LIST['shots']
    LIST['title']='First Light • Full film'
out=Path(a.out);out.mkdir(parents=True,exist_ok=True)
page=REPO/'Ocean/dist/Ford-Experience.html';build=hashlib.sha256(page.read_bytes()).hexdigest()[:16];git=lambda *x:subprocess.run(['git','-C',str(REPO),*x],capture_output=True,text=True).stdout.strip()
book=out/'Manifest.json';M=json.loads(book.read_text()) if book.exists() else {'frames':{}}
if 'shots' in M and {s['id'] for s in M['shots']} != {s['id'] for s in LIST['shots']}:
    args.error('select a separate output folder for each reel')
if a.shots:
    missing=set(a.shots.split(','))-{s['id'] for s in LIST['shots']}
    if missing:args.error('unknown shot for selected reel: '+', '.join(sorted(missing)))
M.update(reel=reel,title=LIST['title'],fps=LIST['fps'],size=[W,H],versions=json.loads((REPO/'config/versions.json').read_text()),commit=git('rev-parse','HEAD'),changed=bool(git('status','--porcelain','apps','Ocean','Crew')),viewer=build,shots=LIST['shots'])
lighting=dict(preset='golden',degrees=a.elevation,ev=a.ev) if a.golden_hour else dict(preset='sunset')
if extended: lighting.update(preset='film',roughness=0,knots=22,lightning=True)
if M['frames'] and M.get('lighting',dict(preset='sunset')) != lighting:
    args.error('Choose a different output directory for each lighting setup')
M['lighting']=lighting
work=[(s,k) for s in LIST['shots'] if not a.shots or s['id'] in a.shots.split(',') for k in range(0,s['frames'],a.every)]
if a.still:
    work=[]
    for q in a.still:
        ident,_,index=q.partition(':')
        s=next((row for row in LIST['shots'] if row['id']==ident),None)
        if not s or not index.isdigit() or int(index)>=s['frames']:args.error('invalid still for selected reel: '+q)
        work.append((s,int(index)))
# The same seed for every frame, so that a frame does not depend on the ones before it
SEED="(()=>{let s=1;window.__seed=n=>{s=n>>>0||1};Math.random=()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}})()"
with sync_playwright() as play:
    b=p=None
    def boot():
        global b,p
        b=play.chromium.launch(executable_path=os.getenv('CHROMIUM','/usr/bin/google-chrome'),args=['--no-sandbox','--disable-dev-shm-usage',*(os.getenv('FILM_GPU') and ['--headless=new','--enable-gpu','--ignore-gpu-blocklist'] or ['--enable-unsafe-swiftshader','--use-angle=swiftshader'])])
        p=b.new_page(viewport={'width':min(W,1280),'height':min(H,720)});p.set_default_timeout(900000)
        p.on('pageerror',lambda e:print('ERROR',str(e)[:400]));p.on('console',lambda m:print('ERROR',m.text[:600]) if m.type=='error' and 'ERR_' not in m.text else None)
        p.add_init_script(SEED);p.goto(page.as_uri()+'?qa&live=0&deck=flight&time=sunset');p.wait_for_function('!!window.flightQA')
        M['graphics']=p.evaluate("(()=>{window.film=flightQA.film();const g=flightQA.app.api.renderer.getContext(),e=g.getExtension('WEBGL_debug_renderer_info');return e?g.getParameter(e.UNMASKED_RENDERER_WEBGL):''})()")
        if extended:
            p.evaluate('''() => {
              const el=id=>document.getElementById(id)
              el('sunset').click()
              for(const [id,value] of [['mix',0],['speed',22]]){
                el(id).value=value
                el(id).dispatchEvent(new Event('input',{bubbles:true}))
              }
              if(el('light').getAttribute('aria-pressed')==='false') el('light').click()
              flightQA.crowd(60)
            }''')
        if a.golden_hour:
            M['shots']=p.evaluate('([degrees,ev,reel])=>film.golden(degrees,ev,reel)',[a.elevation,a.ev,reel])
            if [s['id'] for s in M['shots']] != [s['id'] for s in LIST['shots']]:
                args.error('Rebuild the viewer with node Ocean/experience.mjs before rendering this reel')
    if a.golden_hour:
        boot()
    last=None
    for s,k in work:
        n=a.samples or s.get('samples',12);name=f"{s['id']}-{k:04d}";f=out/(name+'.png');key=hashlib.sha256(json.dumps([s,W,H,n,build,lighting],sort_keys=True).encode()).hexdigest()[:16]
        if f.exists() and M['frames'].get(name,{}).get('key')==key:continue
        if not p:boot()
        t0=time.time()
        if last!=s['id']:p.evaluate('([i,w,h])=>{film.begin(i,w,h)}',[s['id'],W,H]);last=s['id']
        r=p.evaluate('([i,k,n])=>{__seed(k+1);return film.frame(i,k,n)}',[s['id'],k,n]);u=np.frombuffer(base64.b64decode(r),'<u2').reshape(H,W,3)[::-1]
        if a.golden_hour:
            s=next(row for row in M['shots'] if row['id']==s['id'])
        cv2.imwrite(str(f),u[...,::-1]);cv2.imwrite(str(f.with_suffix('.jpg')),grade((u.astype('f')/65535)**2*16,s,k),[1,94])
        M['frames'][name]=dict(key=key,samples=n,seconds=round(time.time()-t0,1),sha=hashlib.sha256(u.tobytes()).hexdigest()[:16]);book.write_text(json.dumps(M,indent=1));print(name,'%.1f s'%(time.time()-t0),flush=True)
    book.write_text(json.dumps(M,indent=1))
    if b:b.close()
total=sum(s['frames'] for s in LIST['shots']);have=sum((out/f"{s['id']}-{k:04d}.png").exists() for s in LIST['shots'] for k in range(s['frames']));print(have,'of',total,'frames')
