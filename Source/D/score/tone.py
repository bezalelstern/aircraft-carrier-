import json,numpy as np,cv2,re
from collections import defaultdict
S=json.load(open('/tmp/samp.json'));C=json.load(open('cameras.json'));R='/home/claude/work/D/References/'
def lin(c):c=c/255.;return np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4)
def hexs(l):s=np.where(l<=.0031308,l*12.92,1.055*np.clip(l,0,1)**(1/2.4)-.055);return '#%02x%02x%02x'%tuple(int(round(v*255)) for v in s)
def cls(s):
 n,c,k=s[7],s[6],tuple(s[8])
 if s[5]>.95 and 19.9<s[2]<20.1:
  if n.startswith('Deck •'):return 'DECK bare'
  if 'paint | white' in n:return 'MARK white'
  if 'paint | orange' in n:return 'MARK orange'
  if 'steel channel' in n:return 'CAT channel'
  if 'six plates' in n:return 'JBD'
  if n in('Starboard aft','Starboard forward','Port aft'):return 'LIFT'
  return None
 if abs(s[4])>.85:
  if c=='01' and s[2]>3:return 'HULL side'
  if c in('24','40','37','36'):return 'ISLAND side'
  if c in('05','41') :return 'SPONSON side'
 if 'dome' in n.lower():return 'DOME'
for cam in ['H_deck','H_starboard','H_port','S_stern18','S_stern413','I_412','I_413','I_18','I_1','I_38']:
 c=C[cam];im=cv2.imread(R+c['photo'])[:,:,::-1];im=cv2.resize(im,(c['w'],c['h'])) if im.shape[1]!=c['w'] else im;im=cv2.GaussianBlur(im,(3,3),0)
 RR=np.array(c['R']);cc=np.array(c['C']);g=defaultdict(list)
 for s in S:
  k=cls(s)
  if not k:continue
  p=np.array(s[:3]);v=cc-p
  if np.dot(v/np.linalg.norm(v),s[3:6])<.12:continue
  if cam[0]=='I' and not (k in('ISLAND side','DOME') or 'DECK' in k and 60<p[0]<110):continue
  q=RR@(p-cc);
  if q[2]<=0:continue
  x,y=c['f']*q[0]/q[2]+c['w']/2,c['f']*q[1]/q[2]+c['h']/2
  if 2<x<c['w']-3 and 2<y<c['h']-3:g[k].append(lin(im[int(y),int(x)].astype(float)))
 print('==',cam)
 d=np.median(g['DECK bare'],0) if len(g['DECK bare'])>20 else None
 for k,a in sorted(g.items()):
  if len(a)<12:continue
  a=np.array(a);m=np.median(a,0);print('  %-13s n=%4d %s lum=%.3f p10-90 %.3f-%.3f'%(k,len(a),hexs(m),m@[.2126,.7152,.0722],*np.percentile(a@[.2126,.7152,.0722],[10,90])),'' if d is None else 'x deck %.2f'%((m@[.2126,.7152,.0722])/(d@[.2126,.7152,.0722])))
