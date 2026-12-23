import subprocess,json
from PIL import Image,ImageDraw,ImageFont
H='/home/claude/work/D/';cams=json.load(open(H+'Scripts/cameras.json'));Image.MAX_IMAGE_PIXELS=None
V=[('aAft','18-Aft / S_stern18','S_stern18',(0,0,2000,1600)),('aStern','7694413 stern quarter','S_stern413',(700,150,1999,1130)),('aStbd','1-Starboard','H_starboard',(250,120,3500,1650)),('aDeck','7694421 overhead','H_deck',(180,420,1999,960)),('aPort','z37 port side','H_port',(300,820,4760,1420)),('aBow','0-Bow, island','I_0',(1950,230,3150,1250))]
import sys
W=900
if '--render' in sys.argv:
 for m in('C08','D07'):subprocess.run(['/home/claude/work/go.sh',m,'view.py',m]+['%s;%s;%d,%d,%d,%d;%.5f;samples=24'%(n,c,*b,W/(b[2]-b[0])) for n,_,c,b in V],stdout=subprocess.DEVNULL,check=True)
F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',20)
rows=[]
for n,t,c,b in V:
 h=int(W*(b[3]-b[1])/(b[2]-b[0]));R=Image.new('RGB',(W*3+16,h),(255,255,255))
 for i,(l,im) in enumerate([('PHOTO  '+t.split(' / ')[0],Image.open(H+'References/'+cams[c]['photo']).convert('RGB').crop(b)),('C08',Image.open(H+'Views/C08_%s.png'%n).convert('RGB')),('D07',Image.open(H+'Views/D07_%s.png'%n).convert('RGB'))]):
  im=im.resize((W,h),3);d=ImageDraw.Draw(im);w=d.textlength(l,font=F);d.rectangle((0,0,w+18,32),fill=(14,30,46));d.text((9,4),l,font=F,fill=(255,255,255));R.paste(im,(i*(W+8),0))
 R.save('row_%s.jpg'%n,quality=88);rows.append(R)
Z=Image.new('RGB',(rows[0].width,sum(r.height+8 for r in rows)),(255,255,255));y=0
for r in rows:Z.paste(r,(0,y));y+=r.height+8
Z.save('CVN78_C08_vs_D07_comparison.jpg',quality=88);print(Z.size)
