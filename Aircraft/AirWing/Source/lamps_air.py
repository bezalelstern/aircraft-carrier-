"""Lamps of the parked E-2D and MH-60 in aircraft axes, folded and spread, from the rig files. usage: lamps_air.py WEB_DIR ROUND  -> WEB_DIR/AirWing-Lamps.json, in the format of F18F-Lamps.json"""
import sys,json,numpy as np;from pathlib import Path
W=Path(sys.argv[1]);out={}
def Q(q):x,y,z,w=q;return np.array([[1-2*(y*y+z*z),2*(x*y-z*w),2*(x*z+y*w)],[2*(x*y+z*w),1-2*(x*x+z*z),2*(y*z-x*w)],[2*(x*z-y*w),2*(y*z+x*w),1-2*(x*x+y*y)]])
for k in('E2D','MH60R','MH60S'):
 J=json.load(open(W/f'{k}-{sys.argv[2]}-rig.json'));f='wing_fold' if k=='E2D' else 'rotor_fold'
 for pose,v in(('spread',0),('folded',-1)):
  M={}
  def mat(n):
   if n not in M:
    d=J['nodes'][n];r,t=Q(d['q']),np.array(d['t']);p=J['props'][f]['nodes'].get(n)
    if p and v:
     if 'q' in p:r=r@Q(p['q'][-4:])
     if 't' in p:t=t+np.array(p['t'][-3:])
    if d['p']:R,T=mat(d['p']);r,t=R@r,R@t+T
    M[n]=(r,t)
   return M[n]
  L=[]
  for l in J['lamps']:
   if l['group']=='taxi':continue
   r,t=mat(l['node']);rd=lambda a:[round(float(x),4) for x in a];L.append(dict(group=l['group'],color=l['color'],p=rd(r@np.array(l['p'])+t),n=rd(r@np.array(l['n'])),a=rd(r@np.array(l['a'])),w=l['w'],k=l['k']))
  out[f'{k}_{pose}']=L;print(k,pose,len(L),[(q['color'],q['p']) for q in L if q['group']=='position'])
json.dump(out,open(W/'AirWing-Lamps.json','w'),separators=(',',':'))
