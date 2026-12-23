"""D17. Stern platform, port quarter plate, transom curve, lift ledges (R-10, R-11, R-12). Photos 7694413, 18-Aft, 7694412, 1-Starboard."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read())
from scipy.interpolate import PchipInterpolator as PC
C='49';arch=hidden('95   D17 | replaced parts')
def ringmesh(n,loops):
 k=len(loops[0]);v=[tuple(p) for l in loops for p in l];f=[tuple(range(k)),tuple(range(len(v)-k,len(v)))]
 for j in range(len(loops)-1):f+=[(j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i) for i in range(k)]
 return make(n,v,f,C)
def xprism(n,p0,x0,p1,x1):return ringmesh(n,[[(x0,y,z) for y,z in p0],[(x1,y,z) for y,z in p1]])
def zprism(n,p0,z0,p1=None,z1=None):return ringmesh(n,[[(x,y,z0) for x,y in p0],[(x,y,z1) for x,y in (p1 or p0)]])
def rt(rx,box=None,why=None):
 k=0
 for o in visible():
  if not re.match(rx,o.name):continue
  if box is not None:
   w=verts(o);c=(w.min(0)+w.max(0))/2
   if not all(a<=q<=b for q,(a,b) in zip(c,box)):continue
  retire(o,arch);k+=1
 return k
# 1. rounder stern section, as in the photos: 12.9 m half breadth one metre above the waterline
bn=PC([-6,-1,0,1,2,3,4,5,6,7,20],[14.6,10.9,11.8,12.9,13.9,14.8,15.5,16.05,16.4,16.6,16.6]);bo=PC([-6,-.5,.1,1,2.2,4,5,6,7,20],[14.6,13.5,14.0,14.8,15.6,16.3,16.5,16.6,16.6,16.6])
for o in visible():
 if o.name not in('Hull • topsides and flared bow','Hull • boot-top upper','Hull • keel and bulb','Hull • red bottom'):continue
 w=verts(o);t=np.clip((17-w[:,0])/11,0,1);t=t*t*(3-2*t);z=np.clip(w[:,2],-6,20);m=(t>0)&(z<7.2);r=1-t*(1-bn(z)/bo(z));w[m,1]*=r[m];solo(o);v=np.linalg.inv(np.array(o.matrix_world));q=w@v[:3,:3].T+v[:3,3];o.data.vertices.foreach_set('co',q.astype('f').ravel());o.data.update()
def half(x,z):   # warped hull half breadth
 h=HB.ray_cast(Vector((x,60,z)),Vector((0,-1,0)));return h[0].y if h[0] else None
bm=bmesh.new()
for n in('Hull • topsides and flared bow','Hull • boot-top upper','Hull • keel and bulb'):
 q=bpy.data.objects[n];k=bmesh.new();k.from_mesh(q.data);k.transform(q.matrix_world);me=bpy.data.meshes.new('t');k.to_mesh(me);bm.from_mesh(me);k.free()
HB=BVHTree.FromBMesh(bm);bm.free()
def outline(zz,x,d):
 y=[(half(x,min(max(z,-.8),18)) if x>6 else float(bn(z)))-d for z in zz];return [(a,z) for a,z in zip(y,zz)]+[(-a,z) for a,z in zip(y[::-1],zz[::-1])]
for n,za,zb,m in(('Transom | lower plate',2.3,7.35,'Haze Gray Hull'),('Transom | boot-top plate',-.85,2.3,'Boot-Top Hull')):
 zz=list(np.linspace(za,zb,9))
 with track(m):xprism(n,outline(zz,3.84,0),3.84,outline(zz,6.4,.03),6.4)
# 2. port quarter: one flush plate with the sloped skirt, no box pillar
k=rt(r'Shoulder jamb\.001$');P=[(15.6,16.55),(31.31,16.55),(31.31,10.82),(20.4,10.85),(20.1,10.45),(17.9,8.25),(15.6,8.25)]
with track('Haze Gray Hull'):
 xprism('Port quarter | end plate',P,3.84,P,5.42)
 xprism('Port quarter | skirt return',[(15.6,10.6),(20.0,10.6),(17.8,8.3),(15.6,8.3)],5.4,[(16.6,10.7),(18.2,10.7),(17.2,9.6),(16.6,9.6)],12.5)
 for z in(12.75,14.65):B('Port quarter | plate seam',(3.83,23.4,z),(.03,15.6,.05),C)
 for y in(17.9,22.4,26.9):B('Port quarter | plate seam',(3.83,y,13.7 if y>21 else 12.6),(.03,.05,5.6 if y>21 else 7.6),C)
# 3. stern platform: one deck, slanted port end, triangular support
k+=rt(r'(Apron riser|Wing balcony|Wing bracket|Apron edge|Apron return|Stern \| apron tab)',[(-1,8),(5,11.5),(4,9)])
with track('Haze Gray Hull'):
 zprism('Stern platform | port end',[(0,7.41),(0,7.6),(3.84,10.5),(6,10.5),(6,7.41)],6.0,None,6.9)
 T0=[(.12,7.42),(.12,7.6),(3.84,10.35),(5.2,10.35),(5.2,7.42)];zprism('Stern platform | support',[(3.7,7.42),(3.7,7.9),(3.86,9.4),(5.2,9.4),(5.2,7.42)],3.9,T0,6.02)
 ringmesh('Stern platform | underside',[[(.12,y,6.02),(3.9,y,6.02),(3.9,y,5.0)] for y in(-2.7,7.32)])
with track('Deck Gray'):zprism('Stern platform | deck',[(.1,-2.7),(.1,7.45),(3.9,10.4),(6.6,10.4),(6.6,-2.7)],6.88,None,6.94)
r_=lambda p:[tuple(np.array(q)-RN[:2]) for q in p]
with track('Haze Gray'):
 C='49';railings('Stern platform | rail',r_([(3.9,10.32),(.17,7.42),(.17,-2.6)]),6.94-20,closed=False)
 for y in(6.6,2.0,-1.4):tube('Stern platform | bitt',(.75,y,6.92),(.75,y,7.45),.16,C,12);tube('Stern platform | bitt',(.75,y-.55,6.92),(.75,y-.55,7.45),.16,C,12)
# 4. lift ledges: flat plate below the sill rail, lip with tapered ends, no ribs
k+=rt(r'Lift • lower stiffener')
Z0,Z1,Z2=7.05,5.3,4.55
for nm,cx,s in(('starboard aft',104,-1),('starboard forward',179.7,-1),('port aft',61,1)):
 X=np.r_[np.linspace(-17.4,-12.4,9),0,np.linspace(12.4,18.6,10)];Q=[]
 for x in X:
  f=min(1,(x+17.4)/5) if x<0 else min(1,(18.6-x)/6.2);f=math.sin(max(f,0)*math.pi/2)**.8;h0=half(cx+x,Z0);h1=half(cx+x,Z1);h2=half(cx+x,Z2);out=22.0
  a=h0+.02+(out-h0)*f;b=h1+.02+(out-h1)*f;Q.append([(cx+x,s*(h0-.5),Z0),(cx+x,s*a,Z0),(cx+x,s*b,Z1),(cx+x,s*(h2+.015),Z2),(cx+x,s*(h2-.5),Z2)])
 with track('Haze Gray Hull') as T_:ringmesh('Lift ledge | %s'%nm,Q)
 with track('Rusted Steel'):B('Lift ledge | %s rail'%nm,(cx+.3,s*21.86,7.08),(24.6,.34,.14),C)
 with track('Haze Gray Hull'):
  for j in range(26):B('Lift ledge | %s fringe'%nm,(cx-10.8+j*.86,s*(21.80 if s<0 else 21.61),8.24),(.26,.16,.30),C)
print('retired',k)
hull_=bpy.data.objects['Hull • topsides and flared bow']
bad=health();print('open or inverted',len(bad),bad[:8])
save('D17','Stern platform, port quarter plate, transom curve, lift ledges')
