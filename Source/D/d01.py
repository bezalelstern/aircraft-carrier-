"""D01. Island envelope: heights, bridge width, crown and radar faces. T-01, T-03..T-06."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
import bisect
ISL={'24','25','26','27','28','29','30','31','32','35','36','37','38'}
before={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
arch=hidden('99   D01 | superseded island shells')
group('40   D01 | island shells and radar faces')
C='40'
# ---- continuous vertical map (z above deck -> shift). Flat at floors, windows, roofs and rails.
K=[(0,0),(2.6,0),(6.4,.88),(7.05,.88),(7.7,.62),(10.0,.62),(10.55,1.05),(12.05,1.05),(12.72,1.33),(14.35,1.33),(14.95,1.42),(17.7,1.42),(19.9,1.75),(21.15,1.75),(24.3,2.55),(26.4,2.55),(28.2,2.98),(29.7,2.98),(31.95,3.5),(33.7,3.5),(34.55,3.05),(60,3.05)]
KT=[(0,0),(34.4,3.05),(38.8,3.8),(39.15,3.8),(40.55,3.55),(40.95,3.55),(41.24,4.0),(60,4)]
kz=np.array(K)
def dz(z,k=kz):return np.interp(z,k[:,0],k[:,1])
kt=np.array(KT)
RIGID=re.compile(r'post|rail|toe|stanchion|lifeline|guard|handrail|kick|dome|radome|cover|drum|yoke|face|foot$|Floodlight|Signal lamp|Gallery • light|nav light|optic|cabinet|louvre|instrument|service door|service pod|stiffener|lamp|hooded|louver|blade|wiper|spindle|clip|tread|rung|Attachment|anchor|vent|hatch|door|hinge|latch|Sign \||bottle|teeth|cap$|rib|strap|utility|step$|pad$|lens|rim$|body|recess$',re.I)
TALL=re.compile(r'Signal line|Vertical access|Service trunk • pipe|conduit|high access|cable bundle|vertical guide|Truck|Deck • conduit|78 relief')
# ---- horizontal maps for the bridge levels
def ymap(level,y):
 if level==3:return np.where(y<0,y*10.55/7.28,y*9.15/7.41)
 if level==4:return np.where(y<1,y,1.66+(y-1)*(8.70-1.66)/(6.82-1))
 if level==2:return np.where(y<4.6,y,4.6+(y-4.6)*(9.55-4.6)/(7.5-4.6))
 return np.where(y<4.6,y,4.6+(y-4.6)*(8.80-4.6)/(7.5-4.6))
XF={1:(11.1,11.1),2:(11.05,11.95),3:(11.35,11.95),4:(10.45,11.35)}
def xmap(level,x):
 a,b=XF[level];return np.where(x<6,x,6+(x-6)*(b-6)/(a-6))
def navmap(x,y):
 # The real starboard wing is short: outer edge runs only from x 7.0 to 11.9 (photos 1, 412, 0, 17)
 X=xmap(3,x);Y=ymap(3,y);wing=np.interp(x,[-7.3,-4.4,-2.68,8.88,10.2,10.6,11.35],[6.4,6.7,7.0,10.2,10.671,11.116,11.95])
 t=np.clip((y+4.6)/1.75,0,1);u=np.clip((y+2.85)/2.85,0,1);inner=5.0
 aft=(y<0)&(x<3)
 X2=np.where(y<=-4.6,wing,np.where(aft,np.where(y<-2.85,wing*(1-t)+inner*t,inner*(1-u)+X*u),X))
 Y2=np.where(aft&(y>-4.6),y*(1.449*(1-t)+t),Y)
 return X2,Y2
FWD_PORT=re.compile(r'^(Flight control|Lower watch|Navigation|Wing|Watch|PriFly|Bridge|Roof •|Floodlight|Gallery|Port • bridge|Port • rising|Return •|Control •|Upper control|Lower return|Soffit)')
def level_of(o,v):
 n=base(o);c=col(o).name[:2];lo,hi=v.min(0),v.max(0);z=(lo[2]+hi[2])/2
 if c=='31' and n.startswith('Return •'):return 0
 if n.startswith('Navigation • center'):return 0
 if n.startswith('Navigation'):return 3
 if n.startswith('Flight control'):return 4
 if n.startswith('Lower watch'):return 2
 if n.startswith('Watch'):return 1
 if c=='37':return 3 if n.startswith(('STB | bridge','STB | deck fascia','STB | knee')) else 0
 if c not in('25','27','28','30','31','32','35','36','26'):return 0
 if n.startswith(('Port | 78','Sign','Aft','Mast','Head','Yard','Truck','Access','Vertical','Attachment','Deck door','Face','Panel','STB','Light bank','Signal lamp','Lamp','Upper walk','Extension','Service','Base','Hatch','End hatch','Port • BEW','Port • PRO','Footing','Stage','Crown')):return 0
 if lo[0]<-6.6:return 0
 if n.startswith(('Roof dome','Cupola','Bridge • small dome','Roof • ')):
  if lo[2]>19:return 0
  return 4 if lo[2]>16 else 3
 if not n.startswith(('Wing','Port','Bridge','Floodlight','Gallery','Return','Control','Upper control','Lower return','Soffit','PriFly')):return 0
 return 1 if z<9.35 else 2 if z<11.55 else 3 if lo[2]<14.0 or n.startswith(('Floodlight','Bridge •')) and lo[1]<0 else 4
moved=0;log={}
bpy.context.view_layer.update()
DOMES={'crown fwd':(3.76,-1.12,20.2),'fc big':(7.86,4.67,16.55),'nav small':(-3.47,-5.27,14.07),'nav big':(7.53,-5.27,14.07),'fc small':(7.10,6.17,16.55),'crown small':(8.80,-3.24,14.07),'spare':(9.31,3.39,16.55)}
dg={k:[] for k in DOMES}
for o in visible():
 if col(o).name[:2] in ISL and base(o).startswith(('Roof dome','Cupola','Bridge • small dome')):
  v=verts(o)-RN;c=(v.min(0)+v.max(0))/2
  near_=[(math.hypot(c[0]-x,c[1]-y),k) for k,(x,y,z) in DOMES.items() if z-.6<v[:,2].min()<z+4.6]
  if near_ and min(near_)[0]<1.0:dg[min(near_)[1]].append(o)
print({k:len(v) for k,v in dg.items()})
for o in list(sc.objects):
 if o.type!='MESH' or col(o).name[:2] not in ISL or col(o).hide_render:continue
 solo(o);w=verts(o);v=w-RN;lo,hi=v.min(0),v.max(0);n=base(o);L=level_of(o,v)
 size=hi-lo;k=kt if n.startswith('Truck') else kz
 if n.startswith('Signal line • lower') :k=kz
 if RIGID.search(n) and not TALL.search(n) and size[2]<2.6 and not (n.startswith('Wing | ') and size[0]>1.5):
  v[:,2]+=dz(lo[2]+.045,k)
 else:v[:,2]+=dz(v[:,2],k)
 if L:
  c=v.mean(0);small=(hi-lo)[:2].max()<.62 or n.startswith(('Roof dome','Cupola','Bridge • small dome','Floodlight','Gallery • light','Gallery • signal'))
  if small:
   a,b=navmap(c[0],c[1]) if L==3 else (xmap(L,c[0]),ymap(L,c[1]));v[:,0]+=a-c[0];v[:,1]+=b-c[1]
  elif L==3:v[:,0],v[:,1]=navmap(v[:,0].copy(),v[:,1].copy())
  else:v[:,0]=xmap(L,v[:,0]);v[:,1]=ymap(L,v[:,1])
 setverts(o,v+RN);moved+=1;log[L]=log.get(L,0)+1
print('Mapped',moved,log)
# ---- shells rebuilt to the solved photo corners
def kill(*names):
 k=0
 for o in visible():
  if col(o).name[:2] in ISL and base(o).startswith(names):retire(o,arch);k+=1
 return k
print('Retired',kill('Tower • shoulder','Fwd •','Aft port •','Aft STB •','Aft • enclosed return','Aft • lower ledge','Aft • upper ledge','Crown •','Upper walk','Bow • angular support','Navigation • center','Aft | return','Aft | brow','Aft | upper drip','Starboard | tapered knee'))
slab('Tower | upper pedestal',[(9.14,-4.57),(9.14,4.57),(-9.14,4.57),(-9.14,-4.57)],6.75,3.70)
slab('Tower | bridge core',[(9.14,-4.57),(9.14,4.57),(-4.2,4.57),(-4.2,-4.57)],10.40,5.05)
f0=[(12.70,-4.67),(12.70,4.52),(8.9,4.52),(8.9,-4.67)];f1=[(11.36,-4.63),(11.36,4.45),(8.9,4.45),(8.9,-4.63)]
loft('Forward | lower radar face',[(f0,7.65),(f1,12.92)])
s=np.array((.64,-1.10))
def aft(sg,n):
 a=[(-9.32,3.13),(-4.80,5.80),(-3.05,4.40),(-3.05,.0),(-9.32,.0)]
 b=[(-9.32,1.65),(-3.40,5.15),(-3.05,4.40),(-3.05,.0),(-9.32,.0)]
 q=[[(x,y*sg) for x,y in p] for p in (a,b)]
 if sg<0:q=[p[::-1] for p in q]
 loft('Aft | %s radar shoulder'%n,[(q[0],10.35),(q[1],16.60)])
aft(1,'port');aft(-1,'starboard')
c0=[(10.70,-4.65),(10.70,1.60),(5.40,1.60),(5.40,2.42),(-4.20,3.75),(-7.40,2.02),(-7.40,-1.95),(-3.10,-3.90),(-2.40,-4.65)]
c1=[(9.32,-4.65),(9.32,1.60),(4.95,1.60),(4.95,2.40),(-.06,4.60),(-7.30,.82),(-7.30,-.98),(-1.30,-4.40),(-.90,-4.65)]
loft('Crown | stepped prism',[(c0,14.9),(c1,21.72)])
cr=[(x*1.004,y*1.012-.02) for x,y in c1];slab('Crown | roof edge',cr,21.70,.20,'B')
inset=[(9.05,-4.4),(9.05,1.35),(4.7,1.35),(4.7,2.15),(-.12,4.28),(-7.05,.66),(-7.05,-.85),(-1.25,-4.14),(-.95,-4.4)]
railings('Crown | roof guard',inset,21.90,.79)
# ---- radar arrays carried as rigid groups onto the solved faces
def frame(c,az,tilt):
 """tilt>0: face leans back and looks up"""
 a,t=math.radians(az),math.radians(tilt);N=np.array([math.cos(a)*math.cos(t),math.sin(a)*math.cos(t),math.sin(t)]);R=np.array([-math.sin(a),math.cos(a),0]);return np.array(c),R,np.cross(N,R),N
def onplane(pts):
 """centre, azimuth and tilt of solved corners a,b,c,d (a-b upper edge)"""
 q=np.array(pts);c=q.mean(0);r=(q[1]-q[0]+q[2]-q[3]);u=(q[0]+q[1]-q[2]-q[3]);N=np.cross(r,u);N/=np.linalg.norm(N)
 return c,N
lower=[(11.88,-1.98,12.29),(11.86,1.92,12.36),(12.76,1.84,8.50),(12.87,-1.97,8.49)]
new={}
new[0]=frame((12.35,0,10.40),0,14.27)
ang=math.degrees(math.atan2(5.41,-3.20));tl=math.degrees(math.atan2(math.hypot(.64,1.10),6.25))
def ctr(sg):
 # centre of the array on the shoulder face at z 13.07, 1.05 m aft of the face middle
 t=(13.07-10.35)/6.25;a=np.array((-9.36,3.10))*(1-t)+np.array((-8.72,2.00))*t;b=np.array((-3.95,6.30))*(1-t)+np.array((-3.31,5.20))*t
 p=a+(b-a)*.455;return (p[0],p[1]*sg,13.07)
new[1]=frame(ctr(1),ang,tl);new[2]=frame(ctr(-1),-ang,tl)
def cf(z):return 10.70-(z-14.9)*(1.38/6.82)
new[3]=frame((cf(19.92),-1.53,19.92),0,math.degrees(math.atan2(1.38,6.82)))
def uf(sg):
 z=19.90;t=(z-14.9)/6.82
 if sg>0:
  a=np.array((-7.40,2.02))*(1-t)+np.array((-7.30,.82))*t;b=np.array((-1.65,5.12))*(1-t)+np.array((-1.65,3.72))*t
 else:
  a=np.array((-7.40,-1.95))*(1-t)+np.array((-7.30,-.98))*t;b=np.array((-1.45,-4.65))*(1-t)+np.array((-1.30,-4.40))*t
 p=a+(b-a)*(.415 if sg>0 else .43);d=(b-a)/np.linalg.norm(b-a);N=np.array([-d[1],d[0]])*sg
 up=np.array((.05,-1.3 if sg>0 else .61));lean=-(up@N)
 return (p[0],p[1],z),math.degrees(math.atan2(N[1],N[0])),math.degrees(math.atan2(lean,6.82))
for i,sg in((4,1),(5,-1)):new[i]=frame(*uf(sg))
faces={}
for o in visible():
 m=re.match(r'Face (\d\d) • border',base(o))
 if m and col(o).name[:2]=='27':faces.setdefault(int(m[1]),[]).append(o)
old={}
for i,L in faces.items():
 L.sort(key=lambda o:-np.ptp(verts(o)[:,2]));q=np.concatenate([verts(o) for o in L])-RN;big=verts(L[0])[:4]-RN
 c=q.mean(0);e1=big[1]-big[0];e2=big[3]-big[0];N=np.cross(e1,e2);N/=np.linalg.norm(N)
 if N[:2]@c[:2]<0:N=-N
 
 # the C04 width change left these frames skewed: keep their own edge directions so the move squares them
 E=[e/np.linalg.norm(e) for e in (e1,e2)];h=min(E,key=lambda e:abs(e[2]));u=max(E,key=lambda e:abs(e[2]));R=np.cross([0,0,1.],N);h=h*np.sign(h@R);u=u*np.sign(u[2]);old[i]=(c,h,u,N)
ret=[o for o in visible() if base(o)=='Panel • retainer']
own={i:[] for i in faces}
for o in ret:
 c=verts(o).mean(0)-RN;own[min(old,key=lambda i:np.linalg.norm(old[i][0]-c))].append(o)
for i in faces:
 c,R,U,N=old[i];C2,R2,U2,N2=new[i];A=np.linalg.inv(np.array([R,U,N])).T;Bm=np.array([R2,U2,N2]);k=np.array([.80,.853,1]) if i>2 else np.array([.96,.985,1])
 # seat the backs 40 mm inside the new face
 d=((np.concatenate([verts(o) for o in faces[i]])-RN-c)@N).min()
 for o in faces[i]+own[i]:
  solo(o);q=(verts(o)-RN-c)@A.T;q*=k;q[:,2]-=d+.04;setverts(o,q@Bm+C2+RN)
# ---- roof fittings that stood where the crown now is, placed to the solved photo positions
# name: x, y, radius scale, top, floor. A plain cylinder carries each dome to its solved height.
T={'crown fwd':(5.55,-1.52,1.055,26.60,21.90),'fc big':(8.80,5.55,.95,21.89,17.97),'fc small':(8.12,7.55,1.36,20.74,17.97),'nav big':(9.55,-6.83,1.0,18.74,15.38),'nav small':(8.43,-8.76,.82,17.74,15.38),'crown small':(8.09,.45,1.0,23.66,21.90)}
for k,(x,y,f,top,floor) in T.items():
 q=np.concatenate([verts(o) for o in dg[k]])-RN;c=(q.min(0)+q.max(0))/2;c[2]=q[:,2].max()
 for o in dg[k]:setverts(o,((verts(o)-RN-c)*f+np.array((x,y,top)))+RN)
 low=((q-c)*f)[:,2].min()+top;r=((q-c)*f)[np.abs(((q-c)*f)[:,2]-(low-top))<.12];rad=np.hypot(r[:,0],r[:,1]).max()*.96
 if low-floor>.06:beam('Dome | pedestal',(x,y,floor-.03),(x,y,low+.05),rad,'A',28)
for o in dg['spare']:retire(o,arch)
k=0
for o in visible():
 if base(o) in('Navigation • upright','Navigation • window wiper','Navigation • wiper blade') and (c:=verts(o).mean(0)-RN)[1]<-9.0 and 6.9<c[0]<10.2:
  k+=1
  if k%3:retire(o,arch)
bpy.context.view_layer.update()
# ---- T-23: eleven roof points in the overhead photo put the island 1.2 m aft and 2.3 m outboard of C08
for o in visible():
 if col(o).name[:2] in ISL|{'40'}:setverts(o,verts(o)+np.array((-1.2,-2.3,0)))
print('Faces turned',repair(ISL|{'40'}));m,l=reseat(ISL|{'40'});print('Reseated',len(m),'left',l[:9])
bpy.context.view_layer.update()
after={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
ch=[n for n,s in before.items() if after.get(n)!=s]
from collections import Counter
print('Changed',len(ch),dict(Counter(col(bpy.data.objects[n]).name[:2] for n in ch)))
save('D01','Island height, bridge width, crown and radar faces to solved photographs')
