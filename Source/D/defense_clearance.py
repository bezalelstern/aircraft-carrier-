"""Turn and raise every weapon through its range and find the angles that touch the ship. Writes the free elevation range per train angle to
Motion.json (row field 'free': train angle, lowest, highest elevation). argv: write | check"""
from pathlib import Path
HERE_=Path(__file__).resolve().parent;exec(open(HERE_/'lib.py').read())
WR='write' in sys.argv;MP=HERE_/'Motion.json';MP=MP if MP.exists() else next(q/'Ford/Data/Motion.json' for q in HERE_.parents if (q/'Ford/Data/Motion.json').exists());MO=json.loads(MP.read_text());row={m['id']:m for m in MO['motions']}
def tris(o):o.data.calc_loop_triangles();return np.array([x.vertices[:] for x in o.data.loop_triangles])
def rot(a,t):
 a=np.array(a,float);a/=np.linalg.norm(a);K=np.array([[0,-a[2],a[1]],[a[2],0,-a[0]],[-a[1],a[0],0]]);return np.eye(3)+math.sin(t)*K+(1-math.cos(t))*K@K
E={o['rig_id']:o for o in sc.objects if o.name.startswith('RIG | ')};own={};fx=[]
for o in visible():
 if o.name=='Web | deck sheet':continue
 r=o.get('rig_id') or '';d=(verts(o).astype(float),tris(o),o.name)
 if re.match(r'(CIWS|RAM|ESSM|Gun)_|Whip_|Radar_|Searchlight',r):own.setdefault(r,[]).append(d)
 elif not r.startswith('Lift_'):fx.append(d)
def tree(L):
 V=[];F=[];N=[]
 for w,t,n in L:k=len(V);V+=w.tolist();F+=(t+k).tolist();N+=[n]*len(t)
 return BVHTree.FromPolygons(V,F,all_triangles=True),N
def near(c,r,skip):
 out=[]
 for w,t,n in fx:
  if n.startswith(skip) or (w.max(0)<c-r).any() or (w.min(0)>c+r).any():continue
  q=w[t];m=(q.max(1)>c-r).all(1)&(q.min(1)<c+r).all(1)
  if m.any():out.append((w,t[m],n))
 return tree(out)
total=0
for node in sorted({k.rsplit('_',1)[0] for k in own if re.match(r'(CIWS|RAM|ESSM|Gun)_',k)}):
 tr,el=row[node.lower()+'_train'],row[node.lower()+'_elev'];P=np.array(E[node+'_Train'].matrix_world.translation);Q=np.array(E[node+'_Elev'].matrix_world.translation);ax=(el['axis'][0],-el['axis'][2],el['axis'][1])
 A=own[node+'_Train'];B=own[node+'_Elev']+own.get(node+'_Barrels',[]);label=tr['mount'];S,N=near(P+[0,0,1.5],5.2,label+' | base');base_=[f for f in fx if f[2].startswith(label+' | base')]
 mv=lambda L,R,c:[((w-c)@R.T+c,t,n) for w,t,n in L]
 TA,_=tree(A);inner=[]          # raising against the mount itself
 for e in range(int(el['min']),int(el['max'])+1,5):
  T_,Nm=tree(mv(B,rot(ax,math.radians(e)),Q)+[]);bt,_=tree(base_);k=len(T_.overlap(TA)) if e else 0
  if T_.overlap(bt):inner.append(e)
 lim=[e for e in range(int(el['min']),int(el['max'])+1,5) if e not in inner];lo=max([e for e in inner if e<0],default=el['min']-5)+5;hi=min([e for e in inner if e>=0],default=el['max']+5)-5
 free=[];touch={};blocked=[]
 for t in range(int(tr['min']),int(tr['max'])+1,10):
  RZ=rot((0,0,1),math.radians(t));TT,_n=tree(mv(A,RZ,P));h=TT.overlap(S)
  if h:blocked.append(t);[touch.setdefault(N[j],set()).add(t) for _,j in h];continue
  ok=[]
  for e in range(int(lo),int(hi)+1,5):
   X=mv(mv(B,rot(ax,math.radians(e)),Q),RZ,P);h=tree(X)[0].overlap(S)
   if h:[touch.setdefault(N[j],set()).add(t) for _,j in h]
   else:ok.append(e)
  runs=[];
  for e in ok:
   if runs and e-runs[-1][-1]==5:runs[-1].append(e)
   else:runs.append([e])
  r=max(runs,key=len,default=None);free.append([t,r[0],r[-1]] if r else [t,None,None])
 good=[f for f in free if f[1] is not None];lv=[f[0] for f in good if f[1]<=0<=f[2]];total+=1
 print('%s: base allows %d to %d. Train steps free %d of %d, level at %d, blocked %s'%(node,lo,hi,len(good),len(free)+len(blocked),len(lv),blocked))
 print('   free elevation:',' '.join('%d:%d..%d'%tuple(f) for f in good if (f[1],f[2])!=(lo,hi))[:900])
 print('   touches:',', '.join('%s (%d)'%(k,len(v)) for k,v in sorted(touch.items(),key=lambda q:-len(q[1]))[:8]))
 if WR:tr['free']=[[t,a,b] for t,a,b in good];el['min'],el['max']=int(lo),int(hi)
for r in('Whip_Aft','Whip_Forward','Searchlight','Radar_Port','Radar_Starboard'):
 m=row[r.lower()];ax=(m['axis'][0],-m['axis'][2],m['axis'][1]);P=np.array(E[r].matrix_world.translation);S,N=near(P,12 if 'Whip' in r else 3,('Whip aft','Whip forward') if 'Whip' in r else 'zz');c={}
 for t in np.linspace(m['min'],m['max'],25):
  for w,tt,n in own[r]:
   for _,j in tree([((w-P)@rot(ax,math.radians(t)).T+P,tt,n)])[0].overlap(S):c.setdefault(N[j],[]).append(round(float(t)))
 print(r,'touches',{k:(min(v),max(v)) for k,v in c.items()})
if WR:MP.write_text(json.dumps(MO,indent=1));print('written',total)
