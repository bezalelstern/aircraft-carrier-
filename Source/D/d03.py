"""D03. Flight deck plan. H-04..H-06, H-16, H-17, H-23, H-24, H-26."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
OFF=Vector((0,0,0));C='42'
arch=hidden('99C  D03 | superseded deck markings and gear');group('42   D03 | round-down marking')
before={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
# ---- H-24 bow deck half width 12.8 m at x 335; aft starboard notch 2 m further outboard
def bow(v):
 v=v.copy();y=np.abs(v[:,1]);k=np.clip((v[:,0]-300)/35.4,0,1.06)*np.clip((y-7.5)/3.5,0,1)*np.clip((v[:,2]-13.5)/2.5,0,1);v[:,1]+=np.sign(v[:,1])*.75*k;return v
def notch(v):
 v=v.copy();y=np.interp(v[:,1],[-36.4,-24,-20.5,-16.5],[-36.4,-25.2,-22.5,-16.5]);k=np.clip((19.6-v[:,0])/1.0,0,1)*np.clip((v[:,2]-16.55)/.05,0,1);v[:,1]+=(y-v[:,1])*k*(v[:,1]<-16.5)*(v[:,1]>-36.4);return v
n=[0,0]
for o in visible():
 if o.parent:continue
 c=col(o).name[:2];w=verts(o)
 if c in('01','03','05','15','16','18','19','20','21','34') and w[:,0].max()>300 and w[:,2].max()>13.5:
  q=bow(w)
  if np.abs(q-w).max()>.002:solo(o);setverts(o,q);w=q;n[0]+=1
 if (c in('03','15','16','19') or o.name=='Deck | round-down') and w[:,0].min()<19.5 and w[:,1].min()<-16.5 and not (c=='19' and w[:,2].min()<16.5):
  q=notch(w)
  if np.abs(q-w).max()>.002:solo(o);setverts(o,q);n[1]+=1
print('bow parts',n[0],'notch parts',n[1])
bpy.context.view_layer.update()
exec((HERE/'deckgen.py').read_text())
deck_build([(106.8,-1,36.4288),(183.9,-1,36.4288),(62.7,1,38.45)],[127.3,159,200.3],arch,True)
# ---- white round-down bar with yellow centre, painted on the slope
rd=bpy.data.objects['Deck | round-down'];w=verts(rd);top=w[np.argsort(-w[:,2])][:2];lipz=1
a_,b_=[p for p in w if abs(p[2]-20)<.01];lo=[p for p in w if abs(p[2]-(20-1.35))<.01];a_,b_=sorted((a_,b_),key=lambda p:-p[1]);c_,d_=sorted(lo,key=lambda p:-p[1])
def slope(s,t):return (a_*(1-s)+b_*s)*(1-t)+(c_*(1-s)+d_*s)*t
nrm=np.cross(b_-a_,c_-a_);nrm/=np.linalg.norm(nrm);nrm*=np.sign(nrm[2])
def s_of(offset):
 # parameter where the landing-frame offset line crosses mid slope
 u=np.array((240,38.4))/math.hypot(240,38.4);v=np.array((-u[1],u[0]));f=lambda s:(slope(s,.5)[:2]-np.array((0,-7.9)))@v-offset
 lo_,hi=0.,1.
 if f(0)<0:return 0.
 if f(1)>0:return 1.
 for _ in range(50):
  m=(lo_+hi)/2;lo_,hi=(m,hi) if f(m)>0 else (lo_,m)
 return lo_
def strip(n_,o0,o1,color):
 s0,s1=max(.012,s_of(o0)),min(.988,s_of(o1));q=[slope(s0,.04),slope(s1,.04),slope(s1,.95),slope(s0,.95)];o=hull(n_,[p-nrm*.02 for p in q]+[p+nrm*.016 for p in q],[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],'I');o.color=color;return o
W_,Y_=(.91,.9,.83,1),(.98,.52,.054,1)
strip('Round-down | white',12.05,.42,W_);strip('Round-down | centre',.41,-.41,Y_);strip('Round-down | white',-.42,-12.05,W_)
bpy.context.view_layer.update();print('turned',repair());m,l=reseat({'10','11','12','13','15','16','17','19','03','05','21','34','42'},.5);print('Reseated',len(m),'left',l[:12])
bpy.context.view_layer.update();after={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
from collections import Counter
print('Changed',dict(Counter(col(bpy.data.objects[n]).name[:3] for n,s in before.items() if after.get(n)!=s)))
save('D03','Landing area, arresting gear, catapults, deflectors and markings to the rectified photo')
