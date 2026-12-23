"""cmp.py MODEL tag  name;cam;x0,x1,y0,y1,z0,z1;outw;sun ...  -> renders + side by side /tmp/v/cmp_<tag>.jpg. MODEL '-' = photo only"""
import sys,json,numpy as np,subprocess
from PIL import Image,ImageDraw
C=json.load(open('/home/claude/work/D/Scripts/cameras.json'));mod,tag=sys.argv[1:3];SP=[];J=[]
def proj(c,p):
 q=(np.array(p,float)-c['C'])@np.array(c['R']).T;return np.column_stack((c['w']/2+c['f']*q[:,0]/q[:,2],c['h']/2+c['f']*q[:,1]/q[:,2]))
for a in sys.argv[3:]:
 n,cn,b,ow,sun=(a.split(';')+['.3,-.7,.6'])[:5];c=C[cn];b=list(map(float,b.split(',')));P=[(x,y,z) for x in b[:2] for y in b[2:4] for z in b[4:]];q=proj(c,P);x0,y0=np.floor(q.min(0));x1,y1=np.ceil(q.max(0));x0,y0=max(0,x0),max(0,y0);x1,y1=min(c['w'],x1),min(c['h'],y1);s=float(ow)/(x1-x0);SP.append(f'{n};{cn};{x0},{y0},{x1},{y1};{s};{sun}');J.append((n,c,(int(x0),int(y0),int(x1),int(y1)),s))
if mod!='-':
 r=subprocess.run(['/home/claude/work/v43/bin/python','/home/claude/work/run43.py',f'/home/claude/work/D/Models/Ford-{mod}.blend','/home/claude/work/photoview.py',tag]+SP,stdin=subprocess.DEVNULL,capture_output=True,text=True);print(r.stdout.count('SHOT'),r.stderr[-300:] if 'SHOT' not in r.stdout else '')
R=[]
for n,c,b,s in J:
 im=Image.open('/home/claude/work/D/References/'+c['photo']).convert('RGB').crop(b);im=im.resize((round(im.width*s),round(im.height*s)),3);L=[im]
 if mod!='-':L.append(Image.open(f'/home/claude/work/wear/pv_{tag}_{n}.png').convert('RGB').resize(im.size))
 W=Image.new('RGB',(sum(i.width for i in L)+6*(len(L)-1),im.height),'red');x=0
 for i in L:W.paste(i,(x,0));x+=i.width+6
 ImageDraw.Draw(W).text((4,4),n,fill='red');R.append(W)
S=Image.new('RGB',(max(r.width for r in R),sum(r.height+6 for r in R)),'white');y=0
for r in R:S.paste(r,(0,y));y+=r.height+6
S.save(f'/tmp/v/cmp_{tag}.jpg',quality=92);print(S.size)
