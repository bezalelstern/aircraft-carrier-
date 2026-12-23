"""D18. Deck-edge galleries rebuilt from the March 2023 overhead photo 7694421 (plan positions) and photos z37, 7694412, 7694413 (heights). R-01, R-09, R-14."""
from pathlib import Path
HERE_=Path(__file__).resolve().parent
exec(open(HERE_/'lib.py').read());sys.path.insert(0,str(HERE_));exec(open(HERE_/'fin.py').read());exec(open(HERE_/'gal.py').read())
import random
GRP='50   D18 | deck-edge galleries';C='50';group(GRP);arch=hidden('95   D18 | replaced parts');gone=0
# ---- what goes
def drop_(o):
 global gone
 retire(o,arch);gone+=1
KEEP5=re.compile(r'(Gallery • (outer girder|crossbeam|underside knee|channel)|Web •)')
UNIT={'ciws':[],'dome':[]}
for o in visible():
 c=col(o).name[:2];n=o.name;w=verts(o);a,b=w.min(0),w.max(0);m=(a+b)/2
 if n.startswith('Port • recessed unit'):UNIT['ciws'].append(o);continue
 if n.startswith('Port • landing dome'):UNIT['dome'].append(o);continue
 if c=='16' and re.search(r'• (S00|S03|S04|S05|E11|E04|E05|E06)$',n):drop_(o);continue
 if m[0]>256 and (re.match(r'(Bow • (lip|radial frame|stepped shelf|return line)|Prow flank|Sheer •)',n) or c=='15'):drop_(o);continue
 if b[2]<11.5 or a[2]>21:continue
 port=a[1]>31.4 and 33<m[0]<181.5 and b[0]<206;stb=b[1]<-30.9 and 21<m[0]<253 and not 52.6<m[0]<68.6
 if n.startswith(('Quarter • stowage','Quarter • casing')) and m[1]>0:drop_(o);continue
 if not(port or stb):continue
 if c in('09','15','18','19','20','21') or c=='05' and re.match(r'(Gallery •|Edge platform)',n) and not KEEP5.match(n):drop_(o)
for o in visible():
 if re.match(r'(Edge platform)(\.00[2-5])?$',o.name) or 'Raised plinth' in o.name:drop_(o)
print('retired',gone)
# ---- surfaces behind the galleries
bm=bmesh.new()
for o in visible():
 if col(o).name[:2] in('01','05','06') and not KEEP5.match(o.name) or o.name.startswith('Port quarter | '):
  k=bmesh.new();k.from_mesh(o.data);k.transform(o.matrix_world);me=bpy.data.meshes.new('t');k.to_mesh(me);bm.from_mesh(me);k.free();bpy.data.meshes.remove(me)
WALL=BVHTree.FromBMesh(bm);bm.free()
def wall(x,s,z,dflt=30.):
 h=WALL.ray_cast(Vector((x,s*60,z)),Vector((0,-s,0)));return abs(h[0].y) if h[0] else dflt
ZF,ZR=17.86,18.98;W_=1.78   # catwalk floor, top rail, width
STAT={}
class Bay:
 """collects one stretch of gallery by material"""
 def __init__(s,name,path):s.n=name;s.p=path;s.m={}
 def __call__(s,part,mat):return s.m.setdefault((part,mat),MB())
 def done(s):
  for (p,m),b in s.m.items():b.make('Gallery %s | %s'%(s.n,p),m);STAT[p]=STAT.get(p,0)+len(b.f)
def raft(B,t,d=2.42,z=(18.55,17.42),L=1.5,r=.50):
 p=B.p;c0,ax,n=p.at(t);sh=B('raft canisters','Radome Gray');fr=B('raft cradles','Haze Gray');st=B('raft straps','Gear Gray')
 for q in z:
  c=np.array([*(c0+n*d),q]);a=np.array([*ax,0]);sh.lathe(c-a*L/2,c+a*L/2,[(0,r*.55),(.07,r*.86),(.16,r*.97),(L*.47,r),(L*.53,r),(L-.16,r*.97),(L-.07,r*.86),(L,r*.55)],12)
  for k in(.27,.73):
   e=c-a*L/2+a*L*k;st.lathe(e-a*.03,e+a*.03,[(0,r+.022),(.06,r+.022)],12,False)
  fr.box(c-np.array([0,0,r+.03]),(L*.85,.10,.07),a);fr.obox(c-np.array([*(n*.0),r+.03]),(*(c0+n*(d-.72)),q-r-.03),.09,.07)
 for k in(-.36,.36):
  e=c0+ax*L*k+n*(d-.60);fr.box((*e,(z[0]+z[-1])/2),(.08,.36,z[0]-z[-1]+1.05),ax)
def catwalk(B,t0,t1,rafts=(),gaps=(),ladders=(),seed=0,dense=1.,struts=True,bulwark=()):
 p=B.p;R=random.Random(seed);fl=B('floor','Deck Gray');gd=B('girder','Haze Gray Hull');rl=B('rails','Haze Gray');sc_=B('struts','Haze Gray Hull')
 cuts=[t0]+[l for l in p.l if t0+.05<l<t1-.05]+[t1];inn=lambda t,d,z:p.P(t,d,z)
 def corner(t,d):
  for l,q in zip(p.l,p.off(d)):
   if abs(l-t)<1e-6 and 0<l<p.L:return q
  return np.array(p.P(t,d,0)[:2])
 for a,b in zip(cuts,cuts[1:]):
  A0,A1,B0,B1=corner(a,-.28),corner(a,W_),corner(b,-.28),corner(b,W_);fl.prism([tuple(A0),tuple(A1),tuple(B1),tuple(B0)],ZF-.08,ZF)
  A2,B2=corner(a,W_+.10),corner(b,W_+.10);gd.prism([tuple(A1),tuple(A2),tuple(B2),tuple(B1)],17.12,18.02);A3,B3=corner(a,W_+.22),corner(b,W_+.22)
  for z in(17.12,17.98):gd.prism([tuple(A2),tuple(A3),tuple(B3),tuple(B2)],z-.04,z+.05)
  A4,B4=corner(a,-.38),corner(b,-.38);gd.prism([tuple(A4),tuple(A0),tuple(B0),tuple(B4)],ZF-.1,18.84)
  for z,r in((ZR,.035),(18.52,.024)):rl.tube((*A1,z),(*B1,z),r)
  # pipe runs along the inner wall
  pp=B('pipes','Haze Gray')
  for d,z,r in((-.20,18.70,.05),(-.21,18.56,.035),(-.18,17.40,.07),(.10,17.30,.05)):pp.tube((*corner(a,d),z),(*corner(b,d),z),r)
 n=max(1,round((t1-t0)/1.55))
 for i in range(n+1):
  t=t0+(t1-t0)*i/n;rl.box(p.P(t,W_,(ZR+17.9)/2),(.06,.06,ZR-17.9),(*p.at(t)[1],0),(*p.at(t)[2],0));gd.box(p.P(t,W_+.17,17.55),(.05,.15,.84),(*p.at(t)[1],0),(*p.at(t)[2],0))
 if struts:
  n=max(1,round((t1-t0)/3.8))
  for i in range(n+1):
   t=t0+.2+(t1-t0-.4)*i/n;x,y,_=p.P(t,W_,0);q=wall(x,p.s,15.0)
   if q<abs(y)-1:sc_.obox((x,y,17.15),(x,p.s*(q-.1),15.0),.14,.16)
 for g0,g1 in bulwark:
  a,b=corner(g0,W_+.02),corner(g1,W_+.02);a2,b2=corner(g0,W_+.08),corner(g1,W_+.08);gd.prism([tuple(a),tuple(a2),tuple(b2),tuple(b)],17.95,ZR-.02)
 for t in rafts:raft(B,t)
 for t in ladders:   # steps up to the flight deck
  st=B('ladders','Haze Gray')
  for e in(-.33,.33):st.obox(p.P(t-.9,.55+e,ZF),p.P(t+.7,.55+e,20.02),.05,.12)
  for i in range(7):st.box(p.P(t-.9+1.6*(i+.5)/7,.55,ZF+2.16*(i+.5)/7),(.20,.62,.04),(*p.at(t)[1],0),(*p.at(t)[2],0))
 # equipment against the inner wall
 t=t0+.7
 while t<t1-.6:
  if any(abs(t-l)<1.3 for l in ladders):t+=.7;continue
  k=R.random();ax=(*p.at(t)[1],0);nn=(*p.at(t)[2],0);w=.8;bx=lambda part,mat,dt,d,z,s:B(part,mat).box(p.P(t+dt,d,z),s,ax,nn)
  if k<.20:w=R.choice((.7,.95,1.2));h=R.choice((.55,.7,.95));bx('lockers','Haze Gray',0,.10,ZF+h/2,(w,.55,h));bx('lockers','Haze Gray',0,.12,ZF+h+.02,(w+.05,.62,.05))
  elif k<.34:w=.95;c=p.P(t,.28,ZF+.55);q=p.P(t,.66,ZF+.55);B('hose reels','Gear Gray').lathe(c,q,[(0,.46),(.05,.46),(.051,.24),(.33,.24),(.331,.46),(.38,.46)],12,False);bx('hose reels','Gear Gray',-.42,.47,ZF+.3,(.06,.4,.6));bx('hose reels','Gear Gray',.42,.47,ZF+.3,(.06,.4,.6))
  elif k<.42:w=.6;bx('fire stations','Marking Red',0,-.02,ZF+.55,(.55,.30,.62))
  elif k<.56:w=.6;bx('cabinets','Haze Gray',0,-.06,ZF+.5,(.55,.34,.86));bx('cabinets','Gear Gray',0,.12,ZF+.62,(.40,.03,.30))
  elif k<.66:
   w=.7
   for e in(-.2,0,.2):q=p.P(t+e,-.06,ZF);B('valves','Gear Gray').tube(q,(q[0],q[1],18.72),.035);
   bx('valves','Marking Red',0,-.02,ZF+.5,(.34,.12,.12))
  elif k<.76:w=.5;q=p.P(t,W_-.12,0);B('stanchions','Haze Gray').tube((q[0],q[1],ZF),(q[0],q[1],19.35),.04);bx('stanchions','Gear Gray',0,W_-.14,19.42,(.26,.20,.20))
  elif k<.86:w=1.3;bx('lockers','Haze Gray',0,1.35,ZF+.28,(1.15,.55,.5))
  elif k<.93:w=.9;bx('fascia boxes','Haze Gray',0,W_+.36,17.55,(.75,.30,.6))
  t+=(w+R.uniform(.12,.75))/dense
def bottles(B,t0,t1,d=1.35,rows=2):
 b=B('gas bottles','Bottle Blue');n=int((t1-t0)/.27)
 for i in range(n):
  for r in range(rows):q=B.p.P(t0+.135+i*.27,d-r*.27,0);b.lathe((q[0],q[1],ZF+.02),(q[0],q[1],ZF+1.38),[(0,.115),(1.12,.115),(1.27,.05),(1.36,.045)],8)
 for z in(.45,.95):B('bottle racks','Haze Gray').obox(B.p.P(t0,d+.12,ZF+z),B.p.P(t1,d+.12,ZF+z),.04,.06)
def platform(B,poly,z,s,t=.16,rail=True,knees=(),mat='Deck Gray',close=True,skip=()):
 """poly in ship x, |y|; outboard edges get rails"""
 Q=[(x,s*y) for x,y in poly];B('platform floors',mat).prism(Q,z-.04,z);B('platform plates','Haze Gray Hull').prism([(x+(np.mean([q[0] for q in Q])-x)*.004,y) for x,y in Q],z-t-.04,z-.04)
 rl=B('platform rails','Haze Gray')
 for i in range(len(Q)):
  if i in skip or not rail:continue
  a,b=np.array(Q[i]),np.array(Q[(i+1)%len(Q)]);m=np.mean(Q,0);a=a+(m-a)*.03;b=b+(m-b)*.03;L=np.linalg.norm(b-a);n=max(1,round(L/1.3))
  for k in range(n+1):q=a+(b-a)*k/n;rl.box((*q,z+.53),(.055,.055,1.06))
  for h,r in((1.06,.034),(.55,.024)):rl.tube((*a,z+h),(*b,z+h),r)
  d=(b-a)/L;rl.box((*((a+b)/2),z+.07),(L,.03,.14),(*d,0),(-d[1],d[0],0))
 for x,y0,dz in knees:
  q=wall(x,s,z-dz);B('platform knees','Haze Gray Hull').loops([[(x+e,s*y0,z-t-.04),(x+e,s*(q-.15),z-t-.04),(x+e,s*(q-.15),z-dz)] for e in(-.07,.07)])
def stair(B,a,b,w,side,n=9):
 a,b=np.array(a,float),np.array(b,float);h=np.array([*(b-a)[:2],0]);h/=np.linalg.norm(h);r=np.array([-h[1],h[0],0]);st=B('stairs','Haze Gray')
 for e in(-w/2,w/2):st.obox(a+r*e,b+r*e,.05,.20);st.tube(a+r*e+[0,0,.95],b+r*e+[0,0,.95],.025)
 for e in(-w/2,w/2):
  for k in(0,.5,1):q=a+(b-a)*k+r*e;st.tube(q,q+[0,0,.95],.022)
 for i in range(n):st.box(a+(b-a)*(i+.5)/n,(.24,w,.04),h,r)
exec(open(HERE_/'d18p.py').read())
exec(open(HERE_/'d18s.py').read())
exec(open(HERE_/'d18b.py').read())
print('faces per part',{k:v for k,v in sorted(STAT.items(),key=lambda q:-q[1])[:14]},'total',sum(STAT.values()))
mv,left=reseat({'18','19','20','50'},maxgap=.5);print('reseated',len(mv),'left',left)
for n in mv:paint(bpy.data.objects[n],mat(bpy.data.objects[n]))
bad=health();print('open or inverted',len(bad),bad[:8])
save('D18','Deck-edge galleries from the overhead photo, port platforms, hull fittings')
