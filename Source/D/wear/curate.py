"""Keep detections that lie on one plain painted surface, merge the two photos of a face, drop splash and structure."""
import json,numpy as np
S=json.load(open('streaks_raw.json'));G={k:np.load(f'g_{k}.npz') for k in {s['face'] for s in S}}
HULL={1,5,6,34,41};ISL={24,25,26,27,36,37,40,45};out=[]
lim=dict(stbd=(20,317,2.6,16.5),port=(8,330,2.6,16.5),stern=(-41,45,2,17),isl_a=(-45,-12,22,49),isl_p=(58,96,22,49),isl_f=(-45,-12,22,49),isl_s=(58,96,22,49))
for s in S:
 g=G[s['face']];a0,a1,z0,z1=lim[s['face']]
 if not(a0<s['a']<a1 and s['bottom']>z0-.7 and s['top']<z1+.6):continue
 if s['photo']=='S_stern413' and s['face']=='port' and s['a']>165:continue
 if s['photo']=='H_port' and (s['a']<232 or s['a']>316):continue
 j=np.abs(g['A']-s['a']).argmin();i0,i1=np.abs(g['Z']-s['top']).argmin(),np.abs(g['Z']-s['bottom']).argmin();q=max(1,int(.45/(g['A'][1]-g['A'][0])));K=g['K'][i0:i1+1,max(0,j-q):j+q+1];P=g['P'][i0:i1+1,max(0,j-q):j+q+1,1 if s['face'] in('stbd','port','isl_s','isl_p') else 0]
 al=HULL if s['face'] in('stbd','port','stern') else ISL
 if not K.size or not np.isin(K,list(al)).mean()>.93 or np.nanmax(P)-np.nanmin(P)>(.9 if s['face'] in('stbd','port') else .5)+.35*(s['top']-s['bottom']):continue
 if any(o['face']==s['face'] and o['kind']==s['kind'] and abs(o['a']-s['a'])<.7 and min(o['top'],s['top'])>max(o['bottom'],s['bottom']) for o in out):continue
 s=dict(s);s['basis']='measured 2023'
 if s['photo']=='H_port':s['basis']='2017 position';s['strength']*=.6
 out.append(s)
json.dump(out,open('streaks.json','w'),indent=0)
from collections import Counter
print(len(S),'->',len(out),Counter((s['face'],s['kind'],s['photo']) for s in out))
for f in('stbd','port','stern','isl_a','isl_p','isl_f','isl_s'):print(f,[(s['kind'][0],s['a'],s['top'],round(s['top']-s['bottom'],1),s['width'],s['strength']) for s in sorted(out,key=lambda s:-s['strength']) if s['face']==f][:14])
