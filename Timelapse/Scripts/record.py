"""Append one immutable, parent-linked checkpoint, store its snapshot file and rebuild the preview.

The full file goes to the snapshot repository (Scripts/assets.py). Timelapse/Snapshots is a
local copy that Git ignores."""
import json,hashlib,sys,subprocess,shutil,gzip,re,datetime,os,csv
from pathlib import Path
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
CALLER=Path.cwd();os.chdir(ROOT)
for d in ['Frames','Manifests','Snapshots','Preview_Renders','Animation','Index']: Path(d).mkdir(exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def get(k):return json.loads(Path('Manifests',k+'.json').read_text())
def load(k):
 if not k:return {}
 return json.loads(gzip.decompress(Path('Index',k+'.json.gz').read_bytes()))['objects']
def archive(k,parent,title,source,view,date,sea=None,metrics=None):
 assert re.fullmatch(r'[A-Za-z0-9_-]{2,48}',k) and k!='None'
 assert title.strip() and source.is_file()
 if parent:
  assert get(parent)['track']==('sea' if sea else 'model')
  if any(json.loads(x.read_text())['parent']==parent for x in Path('Manifests').glob('*.json')):
   raise ValueError('Parent already has a child. Rebase on the latest snapshot.')
 dst=Path('Snapshots',('' if sea else 'Ford-')+k+('.html' if sea else '.blend'))
 assert source.suffix.lower()==dst.suffix
 meta=Path('Manifests',k+'.json')
 if meta.exists():raise FileExistsError(meta)
 if dst.resolve()!=source.resolve():
  if not dst.exists():
   with dst.open('xb') as f,source.open('rb') as src:shutil.copyfileobj(src,f)
  if sha(dst)!=sha(source):raise FileExistsError(dst)
 rec=dict(id=k,parent=parent,track='sea' if sea else 'model',summary=title,date=date,source=str(dst),sha256=sha(dst),camera=view)
 if sea:
  frame=Path('Frames',k+'Hero.jpg')
  if sea.resolve()!=frame.resolve():Image.open(sea).convert('RGB').save(frame,quality=96)
  rec.update(metrics=metrics or {},image=str(frame))
 else:
  scan=Path('Preview_Renders',k,'scan.json')
  if not scan.exists() or not historic:
   subprocess.run(['blender','-b','--disable-autoexec',str(dst.resolve()),'--python-exit-code','1','-P',str(ROOT/'Scripts/scan.py'),'--',k,view],check=True)
  raw=scan.read_bytes();d=json.loads(raw);a=load(parent);b=d['objects']
  Path('Index',k+'.json.gz').write_bytes(gzip.compress(raw,mtime=0))
  changes={x:[] for x in ['added','removed','moved','reshaped','appearance','regrouped','unchanged','replaced']}
  changes['added']=sorted(b.keys()-a.keys());changes['removed']=sorted(a.keys()-b.keys())
  for uid in changes['added']:
   old=b[uid]['replaces']
   if old and old in changes['removed']:changes['replaced'].append([old,uid])
  for uid in sorted(a.keys()&b.keys()):
   diff=False
   for field,category in [('mesh','reshaped'),('matrix','moved'),('color','appearance'),('group','regrouped')]:
    if a[uid][field]!=b[uid][field]:changes[category].append(uid);diff=True
   if not diff:changes['unchanged'].append(uid)
  for v in set(['wide',view]):
   flatten(scan.parent/(v+'.png'),Path('Frames',k+'-'+v+'.jpg'))
  rec.update(objects=len(b),hidden=len(d['hidden']),polygons=d['polygons'],counts={x:len(y) for x,y in changes.items()},changes=changes,image=f'Frames/{k}-{view}.jpg')
 rec['frame_sha256']=sha(Path(rec['image']))
 with meta.open('x') as f:json.dump(rec,f,indent=1,ensure_ascii=False)
def flatten(src,dst):
 im=Image.open(src).convert('RGBA');bg=Image.new('RGB',im.size,(19,34,48));bg.paste(im,mask=im.getchannel('A'));bg.save(dst,quality=94)
historic=False
if __name__=='__main__':
 import argparse
 p=argparse.ArgumentParser()
 p.add_argument('id');p.add_argument('parent');p.add_argument('file',type=Path);p.add_argument('summary')
 p.add_argument('--view',choices=['wide','edge','bow','island'],default='wide')
 p.add_argument('--hero',type=Path,help='Three.js Hero image for an HTML checkpoint')
 p.add_argument('--no-publish',action='store_true',help='do not store the snapshot yet; run assets.py publish ID later')
 args=p.parse_args()
 from film import timeline
 timeline()
 archive(args.id,args.parent,args.summary,CALLER/args.file,'Hero' if args.hero else args.view,datetime.datetime.now(datetime.timezone.utc).isoformat(),CALLER/args.hero if args.hero else None)
 if args.no_publish:print(f'Not stored yet. Before you commit: python3 Timelapse/Scripts/assets.py publish {args.id}')
 else:
  import assets
  try:assets.publish([args.id])
  except Exception as e:sys.exit(f'{e}\nThe round is recorded. Store its file with: python3 Timelapse/Scripts/assets.py publish {args.id}')
 subprocess.run([sys.executable,'Scripts/film.py'],check=True)
