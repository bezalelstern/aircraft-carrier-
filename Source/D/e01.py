"""E01. Aircraft lifts. Lift bays rebuilt so the platforms can travel 10.52 m, rail carriages, pivot nodes and rig_id tags.
Photos: 7694412 and 1-Starboard (starboard bays), z37 and 7694413 (port bay)."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
GRP='51   E01 | aircraft lift bays';C='51';group(GRP);arch=hidden('95   E01 | replaced parts');n0=0
LIFTS=json.loads(next(p for p in (HERE_/'Motion.json',*(q/'Ford/Data/Motion.json' for q in HERE_.parents)) if p.exists()).read_text())['lifts'];TR=10.52
def rt(rx,cx=None,s=0):
 global n0
 for o in visible():
  if re.match(rx,o.name):
   w=verts(o);m=(w.min(0)+w.max(0))/2
   if cx is None or abs(m[0]-cx)<16 and m[1]*s>10:retire(o,arch);n0+=1
# old bay trim and the parts that rode with the platforms
for L in LIFTS:
 cx,s=L['centre'][0],1 if L['centre'][1]>0 else -1
 rt(r'(Hangar header|Lift sill|Lift guide|Guide channel|Lift well|Lift •  ?(column|jamb|threshold)|Lift • (column|jamb|threshold)|Cheek plate|Lift slide|Slide shoe|Slide bracket|Bay \d  \|  (guides|guide ribs|corner marks)|Lift ledge)',cx,s)
# hull side stays inboard of the platforms
h=bpy.data.objects['Hull • topsides and flared bow'];w=verts(h);k=0
for L in LIFTS:
 cx=L['centre'][0];s=1 if L['centre'][1]>0 else -1;m=(abs(w[:,0]-cx)<14.2)&(w[:,1]*s>20.42)&(w[:,2]>6.9);k+=int(m.sum());w[m,1]=s*20.42
solo(h);iv=np.linalg.inv(np.array(h.matrix_world));q=w@iv[:3,:3].T+iv[:3,3];h.data.vertices.foreach_set('co',q.astype('f').ravel());h.data.update();print('hull vertices moved',k)
for o in visible():
 if o.name.startswith('Gallery hull | plating seams'):
  w=verts(o)
  for L in LIFTS:
   cx=L['centre'][0];s=1 if L['centre'][1]>0 else -1;m=(abs(w[:,0]-cx)<14.2)&(w[:,1]*s>20.3)&(w[:,2]>6.9);w[m,1]=s*20.36
  setverts(o,w)
bm=bmesh.new();bm.from_mesh(h.data);bm.transform(h.matrix_world);HB=BVHTree.FromBMesh(bm);bm.free()
half=lambda x,s,z:abs(HB.ray_cast(Vector((x,s*60,z)),Vector((0,-s,0)))[0].y)
# gallery struts must not cross a lift opening
for o in visible():
 if re.match(r'Gallery .*\| struts',o.name):
  bm=bmesh.new();bm.from_mesh(o.data);bm.transform(o.matrix_world);seen=set();bad=[]
  for v in bm.verts:
   if v in seen:continue
   st=[v];isl=[];seen.add(v)
   while st:
    a=st.pop();isl.append(a)
    for e in a.link_edges:
     b=e.other_vert(a)
     if b not in seen:seen.add(b);st.append(b)
   if max(q.co.y for q in isl)-min(q.co.y for q in isl)>9:bad+=isl
  if bad:bmesh.ops.delete(bm,geom=bad,context='VERTS');solo(o);bm.transform(o.matrix_world.inverted());bm.to_mesh(o.data);paint(o,mat(o));print('struts removed',o.name,len(bad)//8)
  bm.free()
class Part:
 def __init__(s,n):s.n=n;s.m={}
 def __call__(s,p,m):return s.m.setdefault((p,m),MB())
 def done(s,rig=None):
  r=[]
  for (p,m),b in s.m.items():
   o=b.make('%s | %s'%(s.n,p),m);r.append(o)
   if rig:o['rig_id']=rig
   if p=='ledge':o.data.shade_smooth();o.data.set_sharp_from_angle(angle=math.radians(30))   # warped quads on the tapered ends
  return r
Z0,Z1,Z2=7.05,5.3,4.55
for L in LIFTS:
 cx,cy=L['centre'];s=1 if cy>0 else -1;D0=20.50 if s<0 else 22.52;nm=L['name'];B=Part('Lift bay %s'%nm);Y=lambda d:s*d;bx=lambda p,m,u0,u1,d0,d1,z0,z1:B(p,m).box((cx+(u0+u1)/2,s*(d0+d1)/2,(z0+z1)/2),(u1-u0,d1-d0,z1-z0))
 RM='Rusted Steel' if s<0 else 'Gear Gray'   # port rails are dark, not rusted, in 7694413 (March 2023)
 hb=20.35   # inboard end, buried in the hull side
 # wall below the opening, hangar threshold, header, side jambs
 bx('sill wall','Haze Gray Hull',-10.85,10.85,17.9,D0,6.9,9.32);bx('threshold','Non-Skid',-9.4,9.4,11.9,18.3,9.32,9.48);bx('threshold','Non-Skid',-10.85,10.85,18.3,D0-.02,9.32,9.48)
 bx('header','Haze Gray Hull',-10.85,10.85,18.6,D0-.04,17.6,18.76)
 for e in(-1,1):bx('jambs','Haze Gray Hull',*sorted((e*10.45,e*10.90)),17.9,D0-.02,9.4,17.7)
 for j in range(24):bx('fringe','Haze Gray Hull',-10.2+j*.86,-9.94+j*.86,D0-.2,D0+.035,8.95,9.24)
 bx('ledge gutter','Rusted Steel',-10.5,10.5,D0-.1,D0+.30,7.0,7.16)
 if s>0:   # the port bay stands about 2 m outboard of the hull side
  for e in(-1,1):bx('frame','Haze Gray Hull',*sorted((e*10.85,e*13.1)),hb-.3,D0-.02,6.9,18.76)
 else:
  for e in(-1,1):bx('frame','Haze Gray Hull',*sorted((e*10.85,e*12.3)),hb-.3,D0-.02,6.9,18.76)
 # double rails: channel between two flanges, down into the ledge slots
 for e in(-1,1):
  c=e*11.45;bx('rail beds',RM,c-.36,c+.36,D0-.05,D0+.16,5.36,18.6)
  for q in(-.30,.30):bx('rails','Haze Gray',c+q-.07,c+q+.07,D0+.10,D0+.62,5.36,18.6)
  for z in np.arange(6.4,18.4,1.5):bx('rail ties',RM,c-.24,c+.24,D0+.10,D0+.20,z,z+.10)
 # ledge with tapered ends and a slot at each rail
 out=D0+1.2
 def sec(u,o0,o1):
  a=half(cx+u,s,Z0);b=half(cx+u,s,Z2);return [(cx+u,s*min(a-.5,hb),Z0),(cx+u,s*o0,Z0),(cx+u,s*o1,Z1),(cx+u,s*(b+.015),Z2),(cx+u,s*(b-.5),Z2)]
 def taper(u):
  f=math.sin(max(0,min(1,(u+17.4)/5 if u<0 else (18.6-u)/6.2))*math.pi/2)**.8;a,b=half(cx+u,s,Z0),half(cx+u,s,Z1);return sec(u,a+.02+(out-a)*f,b+.02+(out-b)*f)
 sl=(10.95,12.05)
 B('ledge','Haze Gray Hull').loops([taper(u) for u in np.linspace(-17.4,-sl[1],10)]);B('ledge','Haze Gray Hull').loops([taper(u) for u in np.linspace(sl[1],18.6,12)]);B('ledge','Haze Gray Hull').loops([sec(u,out,out) for u in np.linspace(-sl[0],sl[0],7)])
 for e in(-1,1):
  u0,u1=sorted((e*sl[0],e*sl[1]));b0=half(cx+u0,s,Z2)
  B('ledge','Haze Gray Hull').loops([[(cx+u,s*(hb-.4),Z1+.06),(cx+u,s*(out-.01),Z1+.06),(cx+u,s*(out-.01),Z1-.02),(cx+u,s*(b0+.015),Z2),(cx+u,s*(b0-.5),Z2)] for u in(u0,u1)])
  bx('ledge','Haze Gray Hull',u0,u1,hb-.4,D0-.02,Z1,Z0)
  # slot lining in the rail colour
  for q in(u0,u1-.03):bx('slot lining',RM,q,q+.03,D0-.02,out-.03,Z1+.05,Z0-.03)
  bx('slot lining',RM,u0+.02,u1-.02,D0-.02,out-.03,Z1+.05,Z1+.09)
 if s>0:   # thin vertical plate seams, visible in 7694413 and z37
  for u in np.arange(-14.3,15.7,1.3):
   if min(abs(abs(u)-q) for q in sl)<.12 or sl[0]<abs(u)<sl[1]:continue
   f=taper(u) if abs(u)>sl[1] else sec(u,out,out);a,b,c_=[np.array(q[1:]) for q in f[1:4]];P2=[a+(0,-.05),b,c_+(b-c_)*.04]
   for i in(0,1):
    d=P2[i+1]-P2[i];n=np.array([-d[1],d[0]]);n=n/np.linalg.norm(n);n=n if n[0]*s>0 else -n
    B('ledge seams','Gear Gray').loops([[(cx+u+q,*(P2[i]-n*.02)),(cx+u+q,*(P2[i]+n*.006)),(cx+u+q,*(P2[i+1]+n*.006)),(cx+u+q,*(P2[i+1]-n*.02))] for q in(-.02,.02)])
 if s>0:B('ledge','Haze Gray Hull').box((cx,s*(hb-.4+D0)/2,6.0),(21.9,D0-hb+.38,1.9))
 fixed=B.done()
 # carriages move with the platform
 M=Part('Lift carriage %s'%nm);mx=lambda p,m,u0,u1,d0,d1,z0,z1:M(p,m).box((cx+(u0+u1)/2,s*(d0+d1)/2,(z0+z1)/2),(u1-u0,d1-d0,z1-z0))
 for e in(-1,1):
  c=e*11.45;mx('arms','Haze Gray',*sorted((e*10.0,e*10.75)),D0+.95,D0+3.6,17.95,18.82);mx('arms','Haze Gray',*sorted((e*10.7,e*11.72)),D0+.95,D0+3.4,17.95,18.66);mx('plates','Haze Gray',c-.26,c+.26,D0+.72,D0+1.0,16.2,18.66)
  M('plates','Haze Gray').loops([[(cx+c+q,s*(D0+.98),17.97),(cx+c+q,s*(D0+3.2),17.97),(cx+c+q,s*(D0+.98),16.3)] for q in(-.09,.09)])
  for z in(16.5,18.35):mx('rollers','Gear Gray',c-.10,c+.10,D0+.24,D0+.76,z-.05,z+.05);M('rollers','Gear Gray').lathe((cx+c-.20,s*(D0+.42),z),(cx+c+.20,s*(D0+.42),z),[(0,.17),(.4,.17)],12,False)
 M.done(L['node'])
print('retired',n0)
# ---- pivots and tags
rig=group('60   Rig | pivots');RX={'Starboard aft':'Lift_StarboardAft','Starboard forward':'Lift_StarboardForward','Port aft':'Lift_PortAft'}
bpy.context.view_layer.update();cnt={}
def owner(o,w):
 if o.get('rig_id'):return o['rig_id']
 c=col(o).name[:2];e=re.match(r'(Net|Rakers|Rim) • (Starboard aft|Starboard forward|Port aft)$',o.name);q=(w.min(0)+w.max(0))/2;L=min(LIFTS,key=lambda l:math.dist(l['centre'],q[:2]))
 if e:return RX[e[2]]
 if o.name.startswith('Deck edge') and ' lift ' in o.name:return L['node']
 if (c in('04','14') or c in('17','47') and np.ptp(w[:,0])<27) and math.dist(L['centre'],q[:2])<16:return L['node']
P={}
for L in LIFTS:
 e=bpy.data.objects.new('RIG | '+L['node'],None);rig.objects.link(e);e.empty_display_type='SINGLE_ARROW';e.empty_display_size=4;e.location=(*L['centre'],20);e['travel_m']=0.;e.id_properties_ui('travel_m').update(min=0.,max=TR,soft_min=0.,soft_max=TR,description='Metres below the flight deck. 10.52 is the hangar deck');e['rig_id']=L['node']
 d=e.driver_add('location',2).driver;d.type='SCRIPTED';v=d.variables.new();v.name='t';v.targets[0].id=e;v.targets[0].data_path='["travel_m"]';d.expression='20-t';P[L['node']]=e
bpy.context.view_layer.update()
for o in visible():
 if o.name=='Web | deck sheet':continue
 r=owner(o,verts(o))
 if r:
  o['rig_id']=r;m=o.matrix_world.copy();o.parent=P[r];o.matrix_parent_inverse=Matrix.Translation(-Vector((*[L for L in LIFTS if L['node']==r][0]['centre'],20)));o.matrix_world=m;cnt[r]=cnt.get(r,0)+1
print('tagged',cnt)
bad=health();print('open or inverted',len(bad),bad[:8])
save('E01','Aircraft lifts: clear bays, rail carriages, pivots')
