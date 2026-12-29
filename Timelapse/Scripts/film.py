"""Render a deterministic, parent-ordered review cut from the shared frame archive."""
from record import *
from PIL import ImageDraw,ImageFont,ImageChops,ImageOps
from functools import lru_cache
@lru_cache(None)
def font(size,bold=False):
 return ImageFont.truetype('DejaVuSans-Bold.ttf' if bold else 'DejaVuSansMono.ttf',size)
def timeline():
 catalog={p.stem:json.loads(p.read_text()) for p in Path('Manifests').glob('*.json')}
 order=[]
 for track in ('model','sea','integration'):
  entries={k:r for k,r in catalog.items() if r['track']==track}
  p=None
  while entries:
   kids=[k for k,r in entries.items() if r['parent']==p]
   if len(kids)!=1:raise ValueError(f'Broken or forked {track} chain after {p}: {kids}. Rebase on the latest snapshot.')
   p=kids[0];r=entries.pop(p)
   if p!=r['id'] or sha(Path(r['image']))!=r['frame_sha256']:raise ValueError(p)
   src=Path(r['source'])
   if src.exists() and sha(src)!=r['sha256']:raise ValueError(str(src))
   stored=Path('Assets',p+'.json')
   if stored.exists() and json.loads(stored.read_text())['sha256']!=r['sha256']:raise ValueError(f'{stored} differs from manifest {p}')
   order.append(r)
 if len(order)!=len(catalog) or not order:raise ValueError('Invalid tracks')
 return order
def film():
 rows=timeline()
 shots=[dict(id='STUDY',summary=t,image=f'Frames/intro{i}.jpg',camera='wide',track='assembly') for i,t in enumerate(['Hull','Flight deck','Galleries'])]+rows
 dest=Path('Animation');dest.mkdir(exist_ok=True)
 tmp=dest/'draft.mp4'
 cmd='ffmpeg -loglevel error -y -f rawvideo -pix_fmt rgb24 -s 1280x720 -r 30 -i - -an -c:v libx264 -threads 4 -preset veryfast -crf 16 -pix_fmt yuv420p -movflags +faststart'.split()
 proc=subprocess.Popen(cmd+[str(tmp)],stdin=subprocess.PIPE)
 previous=None;prevView=None;elapsed=0;cue=[]
 for i,r in enumerate(shots):
  sea=r['track'] in ('sea','integration');k=r['id'];view=r['camera']
  n=18 if sea else 33
  if i in (0,len(shots)-1) or k in ('C08','B05','A10','S01','Base'):n=52
  cue.append(dict(id=k,start=elapsed,frames=n,view=view));elapsed+=n
  current=ImageOps.fit(Image.open(r['image']).convert('RGB'),(1280,720),method=Image.Resampling.LANCZOS)
  def overlay(im):
   im=im.copy();d=ImageDraw.Draw(im,'RGBA')
   d.rectangle((0,0,1280,60),(8,20,32,222));d.rectangle((0,654,1280,720),(8,20,32,238))
   tint='#71e1d1';white='#f4f6f6'
   d.text((38,17),'CVN 78    /    GERALD R. FORD',font=font(19,True),fill=white)
   label={'model':'MODEL','sea':'OCEAN','integration':'INTEGRATION','assembly':'RECONSTRUCTION'}[r['track']]
   d.text((1242,18),label+'   /   '+k.upper(),font=font(20),fill=tint,anchor='ra')
   d.text((38,667),r['summary'][:49],font=font(24,True),fill=white)
   stat=f"{r['objects']:,} MESHES   /   {r['polygons']:,} FACES" if 'objects' in r else ('THREE.JS   /   '+view.upper() if sea else 'BASE MODEL   /   LAYER STUDY')
   d.text((1242,673),stat,font=font(17),anchor='ra',fill=tint)
   d.rectangle((0,715,int(1280*(i+1)/len(shots)),720),tint)
   return im.tobytes()
  if previous and prevView==view and not sea:
   mask=ImageChops.difference(current,previous).convert('L').point(lambda p:min(255,max(0,p-10)*6))
   pulse=Image.composite(Image.new('RGB',current.size,'#59ebdf'),current,mask)
   for j in range(7):proc.stdin.write(overlay(Image.blend(current,pulse,.72*(1-j/7))))
   n-=7
  frame=overlay(current)
  for j in range(n):proc.stdin.write(frame)
  previous=current;prevView=view
 proc.stdin.close()
 if proc.wait():raise RuntimeError('Encoder failed')
 tmp.replace(dest/'Ford-Timelapse.mp4')
 (dest/'timeline.json').write_text(json.dumps(dict(fps=30,frames=elapsed,shots=cue),indent=2))
 print(len(rows),'checkpoints,',elapsed,'frames')
if __name__=='__main__':film()
