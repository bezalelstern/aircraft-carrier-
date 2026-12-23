"""D08. Merge the stacked deck markings into one non-overlapping sheet per colour. H-26.
Also stores the flush deck sheet used by the web export. Tie-downs and relief stay in the model."""
from pathlib import Path
import sys as _y;_y.path.insert(0,str(Path(__file__).resolve().parent))
exec(open(Path(__file__).resolve().parent/'lib.py').read())
import sheet_cdt as S,collections
arch=hidden('99H  D08 | superseded marking layers');CO='47   D08 | merged deck markings';group(CO);web=hidden('48   D08 | web export surfaces')
D=bpy.data.objects['Deck • asymmetric perimeter'];LF=['Starboard aft','Starboard forward','Port aft']
def top(o):
 w=verts(o);p=max((p for p in o.data.polygons if p.normal.z>.99),key=lambda p:w[list(p.vertices)][:,2].mean());return w[list(p.vertices)][:,:2]
bases=[(n,top(bpy.data.objects[n])) for n in [D.name]+LF]
isp=lambda o:col(o).name[:2]=='10' or col(o).name[:2]=='14' and re.match(r'Lift \d • (hazard|checks|datum)',o.name)
flat=lambda o:col(o).name[:2] in('11','12') and not re.search(r'shuttle|hinges|studs',o.name)
P=[o for o in visible() if isp(o)];F=[o for o in visible() if flat(o)]
cols=[];paint=[]
def lab(kind,o):
 k=(kind,tuple(round(x,4) for x in o.color[:3]))
 if k not in cols:cols.append(k)
 return cols.index(k)
def tone(o):r,g,b=o.color[:3];return 0 if max(r,g,b)<.1 else 2 if r-b>.3 and g>.3 else 1.5 if r-b>.3 else 1 if min(r,g,b)>.75 else .5   # orange, red, white, grey, black
for o in P+F:
 l=lab('paint' if o in P else 'relief',o)
 for z,q in S.tops(o,verts(o)):paint.append((z*100+(tone(o)*.01 if o in P else 5),l,q))
print('inputs',len(P),len(F),'polygons',len(paint),'colours',len(cols))
v,t,base_,lb=S.partition(bases,paint);print('sheet',len(v),'verts',len(t),'tris, bare',int((lb<0).sum()))
# one closed thin solid per colour and base for the model
A=v[t];ar=.5*abs((A[:,1,0]-A[:,0,0])*(A[:,2,1]-A[:,0,1])-(A[:,1,1]-A[:,0,1])*(A[:,2,0]-A[:,0,0]))
names={(.91,.9,.83):'white',(.98,.52,.05):'orange',(.58,.65,.69):'grey',(.61,.077,.031):'red',(.024,.034,.042):'black'}
def nm(c):return names[min(names,key=lambda k:sum((a-b)**2 for a,b in zip(k,c)))]
made=[];Z0,Z1=19.985,20.016
for l,(kind,c) in enumerate(cols):
 if kind!='paint':continue
 for b in range(-1,len(bases)):
  T=t[(lb==l)&(base_==b)]
  if not len(T):continue
  # split at pinch points: every corner fan gets its own vertex
  em=collections.defaultdict(list)
  for i,q in enumerate(T):
   for a,d in((0,1),(1,2),(2,0)):em[frozenset((q[a],q[d]))].append(i)
  par=list(range(3*len(T)))
  def find(x):
   while par[x]!=x:par[x]=par[par[x]];x=par[x]
   return x
  for e,ii in em.items():
   if len(ii)==2:
    for u in e:
     x,y=[3*i+list(T[i]).index(u) for i in ii];par[find(x)]=find(y)
  ro={};X=[]
  for i in range(3*len(T)):
   r=find(i)
   if r not in ro:ro[r]=len(X);X.append(v[T[i//3][i%3]])
  T2=np.array([ro[find(i)] for i in range(3*len(T))]).reshape(-1,3);n=len(X);cnt=collections.Counter()
  for q in T2:
   for a,d in((0,1),(1,2),(2,0)):cnt[(q[a],q[d])]+=1
  f=[tuple(map(int,q)) for q in T2]+[tuple(int(x)+n for x in q[::-1]) for q in T2]+[(int(d),int(a),int(a)+n,int(d)+n) for a,d in cnt if (d,a) not in cnt]
  label='Deck paint | %s | %s'%(nm(c),{-1:'edge',0:'deck'}.get(b,LF[b-1] if b>0 else ''))
  me=bpy.data.meshes.new(label);me.from_pydata([(x,y,Z1) for x,y in X]+[(x,y,Z0) for x,y in X],[],f);me.update()
  o=bpy.data.objects.new(label,me);group(CO).objects.link(o);o.color=(*c,1);o['Deck marking']=1;setverts(o,verts(o));made.append(o)
for o in P:retire(o,arch)
bm=bmesh.new()
for o in made:
 bm.clear();bm.from_mesh(o.data);bad=sum(len(e.link_faces)!=2 for e in bm.edges);print(o.name,len(o.data.polygons),'open edges',bad,'vol',round(bm.calc_volume(),4));assert not bad and bm.calc_volume()>0
# flush sheet for the web build: colour and base index per face, kept hidden
me=bpy.data.meshes.new('Web | deck sheet');keep=base_>=0
use=t[keep|(lb>=0)];bb=base_[keep|(lb>=0)];ll=lb[keep|(lb>=0)]
me.from_pydata([(x,y,20) for x,y in v],[],use.tolist());me.update()
for k,a in(('base',bb),('label',ll)):
 at=me.attributes.new(k,'INT','FACE');at.data.foreach_set('value',a.astype('i'))
o=bpy.data.objects.new('Web | deck sheet',me);web.objects.link(o);o['colours']=json.dumps(cols);o['bases']=json.dumps([n for n,_ in bases]);o['flattened']=json.dumps([x.name for x in F])
print('off-deck paint tris',int((bb<0).sum()),'area by colour',{str(cols[i]):round(float(ar[lb==i].sum()),1) for i in range(len(cols))})
save('D08','Merged deck markings, web export surfaces')
