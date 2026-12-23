import subprocess,json
from PIL import Image,ImageDraw,ImageFont
H='/home/claude/work/D/';cams=json.load(open(H+'Scripts/cameras.json'));Image.MAX_IMAGE_PIXELS=None
import sys as _s;_s.path.insert(0,'/home/claude/work')
from mm import proj,CAM
import numpy as np
def bx(c,q):
 P=np.array([[x,y,z] for x in q[:2] for y in q[2:4] for z in q[4:]],float)+[76,-28.55,20];u=proj(c,P);a=np.maximum(u.min(0).astype(int),0);e=np.minimum(u.max(0).astype(int),[CAM[c]['w'],CAM[c]['h']]);return tuple(int(v) for v in(*a,*e))
V=[('iPort','55-Port','I_55',bx('I_55',(-10,10,-6,3,1,46))),('iAft','7694413','I_413',bx('I_413',(-13,12,-13,12,3,46))),('iFwd','17','I_17',bx('I_17',(0,13,-13,12,8,46)))]
import sys
W=900
if '--render' in sys.argv:
 for m in('C08','D07'):subprocess.run(['/home/claude/work/go.sh',m,'view.py',m]+['%s;%s;%d,%d,%d,%d;%.5f;samples=28'%(n,c,*b,W/(b[2]-b[0])) for n,_,c,b in V],stdout=subprocess.DEVNULL,check=True)
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
rows=[]
for n,t,c,b in V:
 h=int(W*(b[3]-b[1])/(b[2]-b[0]));R=Image.new('RGB',(W*3+16,h),(255,255,255))
 for i,(l,im) in enumerate([('PHOTO  '+t.split(' / ')[0],Image.open(H+'References/'+cams[c]['photo']).convert('RGB').crop(b)),('C08',Image.open(H+'Views/C08_%s.png'%n).convert('RGB')),('D07',Image.open(H+'Views/D07_%s.png'%n).convert('RGB'))]):
  im=im.resize((W,h),3);d=ImageDraw.Draw(im);w=d.textlength(l,font=F);d.rectangle((0,0,w+18,32),fill=(14,30,46));d.text((9,4),l,font=F,fill=(255,255,255));R.paste(im,(i*(W+8),0))
 R.save('row_%s.jpg'%n,quality=88);rows.append(R)
Z=Image.new('RGB',(rows[0].width,sum(r.height+8 for r in rows)),(255,255,255));y=0
for r in rows:Z.paste(r,(0,y));y+=r.height+8
Z.save('CVN78_island_C08_vs_D07.jpg',quality=88);print(Z.size)
