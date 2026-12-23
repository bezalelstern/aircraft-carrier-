"""Sweep every Lift_* rig group down its travel and list fixed parts it touches. argv: step"""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
C_={'Lift_StarboardAft':(104,-28.5),'Lift_StarboardForward':(179.7,-28.5),'Lift_PortAft':(61,30.5)}
def grp(o,w):
 r=o.get('rig_id')
 if r:return r
 c=col(o).name[:2];e=re.match(r'(Net|Rakers|Rim) • (Starboard aft|Starboard forward|Port aft)$',o.name);q=(w.min(0)+w.max(0))/2;k=min(C_,key=lambda k:math.dist(C_[k],q[:2]))
 if e:return 'Lift_'+e[2].title().replace(' ','')
 if ' lift ' in o.name and o.name.startswith('Deck edge') or c in('04','14') or c in('17','47') and np.ptp(w[:,0])<27 and math.dist(C_[k],q[:2])<16:return k
 if re.match('(Lift slide|Slide shoe|Slide bracket|Lift carriage)',o.name):return k
from collections import Counter,defaultdict
M=defaultdict(list);FX=[]
for o in visible():
 if o.name=='Web | deck sheet':continue
 w=verts(o);g=grp(o,w);o.data.calc_loop_triangles();t=np.array([x.vertices[:] for x in o.data.loop_triangles])
 if g and g in C_:M[g].append((o.name,w,t))
 else:FX.append((o.name,w,t))
for k,(cx,cy) in C_.items():
 V=[];F=[];N=[]
 for n,w,t in FX:
  a,b=w.min(0),w.max(0)
  if b[0]<cx-15 or a[0]>cx+15 or b[1]<cy-11 or a[1]>cy+13:continue
  q=w[t];m=(q[:,:,0].max(1)>cx-15)&(q[:,:,0].min(1)<cx+15);t2=t[m];i=len(V);V+=w.tolist();F+=(t2+i).tolist();N+=[n]*len(t2)
 S=BVHTree.FromPolygons(V,F,all_triangles=True);res={}
 Z=[*np.arange(0,10.52,float(sys.argv[2]) if len(sys.argv)>2 else .5),10.52]
 for z in Z:
  c=Counter()
  for n,w,t in M[k]:
   B=BVHTree.FromPolygons((w-[0,0,z]).tolist(),t.tolist(),all_triangles=True)
   for i in {N[j] for _,j in B.overlap(S)}:c[(re.sub(r'\.\d+$','',n)[:34],re.sub(r'\.\d+$','',i)[:40])]+=1
  for q in c:res.setdefault(q,[]).append(round(float(z),2))
 print(k,'positions',len(Z),'moving parts',len(M[k]),'contacts',len(res))
 for q,z in sorted(res.items(),key=lambda x:-len(x[1])):print('  ',q[0],'x',q[1],'z',z[0],'-',z[-1],len(z))
