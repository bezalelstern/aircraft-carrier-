"""python3 pair.py out tagA,tagB name;cam;box;scale ... -> photo | A | B side by side"""
import sys,json
from PIL import Image,ImageDraw,ImageFont
H='/home/claude/work/D/';cams=json.load(open(H+'Scripts/cameras.json'));Image.MAX_IMAGE_PIXELS=None
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',22)
out,tags=sys.argv[1:3];rows=[]
for sp in sys.argv[3:]:
 n,c,b,sc=sp.split(';')[:4];b=tuple(int(float(x)) for x in b.split(','));A=[]
 for t in ['PHOTO']+tags.split(','):
  im=Image.open(H+'References/'+cams[c]['photo']).convert('RGB').crop(b) if t=='PHOTO' else Image.open(H+'Views/%s_%s.png'%(t,n)).convert('RGB')
  im=im.resize((int((b[2]-b[0])*float(sc)),int((b[3]-b[1])*float(sc))),Image.LANCZOS);d=ImageDraw.Draw(im);d.rectangle((0,0,14*len(t)+22,32),fill=(14,30,46));d.text((8,4),t,font=F,fill=(255,255,255));A.append(im)
 r=Image.new('RGB',(sum(i.width for i in A)+6*(len(A)-1),A[0].height));x=0
 for i in A:r.paste(i,(x,0));x+=i.width+6
 rows.append(r)
R=Image.new('RGB',(max(r.width for r in rows),sum(r.height+6 for r in rows)));y=0
for r in rows:R.paste(r,(0,y));y+=r.height+6
R.save(H+'Views/'+out);print(R.size)
