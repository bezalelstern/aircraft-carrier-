"""Register an integrated viewer without checking its embedded GLBs into Git again.

The built HTML goes to the snapshot repository (Scripts/assets.py), unless --no-publish is given."""
from pathlib import Path
import datetime,hashlib,json,re,shutil,sys
publish='--no-publish' not in sys.argv
sys.argv=[a for a in sys.argv if a!='--no-publish']
root=Path(__file__).resolve().parents[1]
dist=root.parent/'Ocean/dist'
read=lambda p: json.loads(p.read_text())
digest=lambda p: hashlib.sha256(p.read_bytes()).hexdigest()
build=read(dist/'experience.json')
key=build['experience']
if not re.fullmatch(r'I[0-9]{2,4}',key):raise ValueError(key)
previous=[read(p) for p in (root/'Manifests').glob('I*.json') if read(p)['track']=='integration']
parents={r['parent'] for r in previous}
tips=[r['id'] for r in previous if r['id'] not in parents]
parent=None if sys.argv[1]=='-' else sys.argv[1]
if (previous and tips!=[parent]) or (not previous and parent):raise ValueError(f'Expected parent from {tips}')
source=dist/'Ford-Experience.html'
if digest(source)!=build['sha256']:raise ValueError('Build digest differs')
frame=root/'Frames'/f'{key}.jpg'
meta=root/'Manifests'/f'{key}.json'
if meta.exists() or frame.exists():raise FileExistsError(key)
shutil.copyfile(dist/frame.name,frame)
record=dict(id=key,parent=parent,track='integration',date=datetime.datetime.now(datetime.timezone.utc).isoformat(),
 summary=sys.argv[2],camera=sys.argv[3] if len(sys.argv)>3 else 'Follow',source=f'Snapshots/{key}.html',image=f'Frames/{frame.name}',
 frame_sha256=digest(frame),**build)
with meta.open('x') as f:json.dump(record,f,indent=2)
if publish:
 import assets
 assets.publish([key],source)
else:print(f'Not stored yet. Before you commit: python3 Timelapse/Scripts/assets.py publish {key} --file Ocean/dist/Ford-Experience.html')
