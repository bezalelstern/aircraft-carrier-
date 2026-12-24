"""F01. The ship below the flight deck: hull plating relief, a finer wear map, and the small hull fittings seen in the photos.
Runs after hullplate.py and wear_hull.py. Positions come from hull_details.json, read in photos z37 (port, 2017), 1-Starboard (2017),
17 (starboard bow, 2026: only for shapes that do not change), 7694412 and 7694418 (March 2023)."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
GRP='55   F01 | hull fittings';group(GRP);arch=hidden('95   F01 | replaced parts');exec("\n".join(l for l in open(HERE_/'rigkit.py').read().split('\n') if not l.startswith('rig=')).replace('EM={}','EM={}'))
HH,HG,DI,GG='Haze Gray Hull','Haze Gray','Dark Interior','Gear Gray';D=json.load(open(HERE_/'hull_details.json'))
# ---- new maps into the file, hull materials rebuilt on the plating tile
old=[bpy.data.materials.get(n) for n in(HH,'Boot-Top Hull')]
for m in old:m.name=m.name+' D14'
im=bpy.data.images.get('Wear_Hull.jpg');im.name='Wear_Hull_D14.jpg'
n=low=0
for o in visible():
 k=o.data.materials[0].name if o.data.materials else ''
 if not k.endswith(' D14'):continue
 k=k[:-4]
 if k==HH and verts(o)[:,2].min()<2.2:k=HG;low+=1        # the map holds the black band there
 paint(o,k);n+=1
for m in old:
 m.user_remap(bpy.data.materials[m.name[:-4]]);m.use_fake_user=False;bpy.data.materials.remove(m)   # retired parts take the new material too
bpy.data.images.remove(im)
print('hull parts repainted',n,'plain paint near the water',low)
# ---- parts that this round replaces
gone=[o for o in visible() if re.match(r'Gallery hull \| (plating seams|discharge)|Port quarter \| plate seam',base(o))]
for o in gone:retire(o,arch)
print('retired',len(gone))
V=[];Fc=[];k=0
for o in visible():
 if col(o).name[:2] in('01','05','06') and o.data.materials[0].name in(HH,'Boot-Top Hull'):
  m=o.data;m.calc_loop_triangles();w=verts(o);t=np.empty(len(m.loop_triangles)*3,'i');m.loop_triangles.foreach_get('vertices',t);V.append(w);Fc.append(t.reshape(-1,3)+k);k+=len(w)
BT=BVHTree.FromPolygons(np.concatenate(V).tolist(),np.concatenate(Fc).tolist(),all_triangles=True);miss=[]
class At:
 """local frame on the shell: s along, h up, d outward"""
 def __init__(s,face,a,z):
  if face=='stern':p,q=Vector((-60,a,z)),Vector((1,0,0));al=Vector((0,-1,0))
  else:sg=1 if face=='port' else -1;p,q=Vector((a,80*sg,z)),Vector((0,-sg,0));al=Vector((1,0,0))
  c,n,_,_=BT.ray_cast(p,q);s.ok=c is not None
  if not s.ok:miss.append((face,a,z));return
  if n.dot(q)>0:n=-n
  s.c=c;s.n=n;s.t=(al-n*al.dot(n)).normalized();s.u=n.cross(s.t);s.u=s.u if s.u.z>0 else -s.u
 def __call__(s,a,h,d):return s.c+s.t*a+s.u*h+s.n*d
 def slab(s,mb,a0,a1,h0,h1,d0,d1):mb.loops([[s(a,h,d) for a,h in((a0,h0),(a1,h0),(a1,h1),(a0,h1))] for d in(d0,d1)])
for face in('port','stbd'):
 F=Part('Hull fittings %s'%face)
 for x,z,w,h in D['openings'][face]:                                         # ventilation and window openings: dark field in a raised rim
  q=At(face,x,z)
  if not q.ok:continue
  a,b=w/2,h/2;r=.055;q.slab(F('openings',DI),-a,a,-b,b,-.12,.012)
  for a0,a1,h0,h1 in((-a-r,a+r,b,b+r),(-a-r,a+r,-b-r,-b),(-a-r,-a,-b,b),(a,a+r,-b,b)):q.slab(F('opening rims',HH),a0,a1,h0,h1,-.12,.05)
  if w>.95:q.slab(F('opening rims',HH),-.025,.025,-b,b,-.10,.03)
  q.slab(F('drip strips',HH),-a-.10,a+.10,b+r+.02,b+r+.045,-.10,.09)
 for x,z,w in D['hoods'][face]:                                             # ribbed covers over the large overboard discharges
  q=At(face,x,z)
  if not q.ok:continue
  A=w/2;Bz=min(.34,w*.27);Dp=min(.36,w*.27);N=9;ss=np.sin(np.linspace(-1.42,1.42,N))
  F('discharge hoods',HH).loops([[q(A*s_,0+Bz*math.sqrt(1-s_*s_)*math.cos(t)*1.0,Dp*math.sqrt(1-s_*s_)*math.sin(t)-(.10 if t in(0,math.pi) else 0)) for t in np.linspace(0,math.pi,9)] for s_ in ss],True)
  for c in((-.52,0,.52) if w>1 else (0,)):
   L=[]
   for s_ in np.linspace(c-(.13 if w>1 else .3),c+(.13 if w>1 else .3),4):
    e=math.sqrt(1-s_*s_);ang=np.linspace(math.radians(62),math.radians(150),6);L.append([q(A*s_,(Bz*e+.012)*math.cos(t),(Dp*e+.012)*math.sin(t)) for t in ang]+[q(A*s_,(Bz*e-.05)*math.cos(t),(Dp*e-.05)*math.sin(t)) for t in ang[::-1]])
   F('discharge slots',DI).loops(L)
 for x,z in D['holes'][face]:                                               # small round outlets
  q=At(face,x,z)
  if not q.ok:continue
  F('outlet rings',HH).lathe(q(0,0,-.08),q(0,0,1),[(0,.17),(.12,.17),(.125,.155)],14);F('outlets',DI).lathe(q(0,0,-.07),q(0,0,1),[(0,.115),(.125,.115)],14)
 for x,a,b,w in D['pipes'][face]:                                           # vertical pipe down the port side
  z=np.linspace(a,b,8);P=[At(face,x,v) for v in z];P=[p for p in P if p.ok]
  L=[[p(math.cos(t)*w/2,0,.05+math.sin(t)*w/2) for t in np.arange(12)*2*math.pi/12] for p in P];F('side pipe',HH).loops(L,True)
  for p in P[1:-1:2]:p.slab(F('side pipe clamps',GG),-w*.62,w*.62,-.05,.05,-.05,.05+w*.56)
 F.done()
S=Part('Hull fittings stern')
def torus(mb,q,R,r,n=20,k=6):
 v=[q(math.cos(a)*(R+r*math.cos(b)),math.sin(a)*(R+r*math.cos(b)),.01+r*math.sin(b)) for a in np.arange(n)*2*math.pi/n for b in np.arange(k)*2*math.pi/k];mb.add(v,[(i*k+j,((i+1)%n)*k+j,((i+1)%n)*k+(j+1)%k,i*k+(j+1)%k) for i in range(n) for j in range(k)],True)
for y,z,R in D['stern']['rings']:
 q=At('stern',y,z)
 if q.ok:torus(S('ring marks',HH),q,R,.028)
for y,a,b,w in D['stern']['pipes']:
 A_,B_=At('stern',y,a),At('stern',y,b);S('drain pipe',HH).tube(A_(0,0,w*.5),B_(0,0,w*.5),w/2,10)
 for z in np.arange(a+.5,b,1.6):q=At('stern',y,float(z));q.slab(S('drain pipe clamps',GG),-w,w,-.03,.03,-.03,w*1.05)
for y,z,w in D['stern']['hoods']:
 q=At('stern',y,z)
 if not q.ok:continue
 A=w/2;Bz=w*.24;Dp=w*.24;S('discharge hoods',HH).loops([[q(A*s_,Bz*math.sqrt(1-s_*s_)*math.cos(t),Dp*math.sqrt(1-s_*s_)*math.sin(t)-(.10 if t in(0,math.pi) else 0)) for t in np.linspace(0,math.pi,9)] for s_ in np.sin(np.linspace(-1.42,1.42,9))],True)
 L=[]
 for s_ in np.linspace(-.35,.35,5):
  e=math.sqrt(1-s_*s_);ang=np.linspace(math.radians(62),math.radians(150),6);L.append([q(A*s_,(Bz*e+.012)*math.cos(t),(Dp*e+.012)*math.sin(t)) for t in ang]+[q(A*s_,(Bz*e-.05)*math.cos(t),(Dp*e-.05)*math.sin(t)) for t in ang[::-1]])
 S('discharge slots',DI).loops(L)
S.done();exec(open(HERE_/'f01_bay.py').read());print('no hull found at',miss)
exec(open(HERE_/'f01_spots.py').read()) if (HERE_/'f01_spots.py').exists() else None
bad=health();print('open or inverted',len(bad),bad[:8]);save('F01','Hull plating, wear and fittings below the flight deck')
