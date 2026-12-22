import numpy as np,json,math
from math import cos,sin,pi,sqrt
from scipy.interpolate import PchipInterpolator as P
from shapely.geometry import Polygon,box as rect
from shapely.geometry.polygon import orient
import trimesh as tr
M=[]; col='01   Hull'
def obj(name,v,f,smooth=False,origin=None):
 v=np.array(v,dtype=float)
 if origin is None:origin=(v.min(axis=0)+v.max(axis=0))/2
 M.append([col,name,v.tolist(),[list(i) for i in f],smooth,list(origin)])
def loft(name,r,s=False,org=None):
 k=len(r[0]);n=len(r);assert k>=3 and all(len(q)==k for q in r),name
 f=[list(reversed(range(k))),list(range((n-1)*k,n*k))]
 for j in range(n-1):
  for i in range(k):
   a=j*k+i;b=j*k+(i+1)%k
   f.append((a,b,b+k,a+k))
 obj(name,[v for q in r for v in q],f,s,org)
def slab(n,p,z,t,origin=None):
 q=orient(Polygon(p),1)
 assert q.is_valid and q.area>0,n
 p=list(q.exterior.coords)[:-1]
 loft(n,[[(x,y,h) for x,y in p] for h in (z,t)],False,origin)
def block(n,x,y,z,a,b,h,ch=0):
 slab(n,ring(x,y,a,b,ch),z,z+h)
def ring(x,y,a,b,ch=0):
 A=a/2;B=b/2
 p=[(-A,-B),(A,-B),(A,B),(-A,B)] if not ch else [(-A+ch,-B),(A-ch,-B),(A,-B+ch),(A,B-ch),(A-ch,B),(-A+ch,B),(-A,B-ch),(-A,-B+ch)]
 return [(x+u,y+v) for u,v in p]
def taper(n,l):
 loft(n,[[(a,b,z) for a,b in ring(x,y,w,d,c)] for z,x,y,w,d,c in l])
def beam(n,p,q,r,k=12):
 p=np.array(p);q=np.array(q);d=(q-p)/np.linalg.norm(q-p)
 a=np.cross(d,[1,0,0] if abs(d[0])<.8 else [0,1,0]);a=a/np.linalg.norm(a);b=np.cross(d,a)
 loft(n,[[t+r*(a*cos(i*2*pi/k)+b*sin(i*2*pi/k)) for i in range(k)] for t in [p,q]],k>=12)
def dome(n,x,y,z,r,h):
 R=[(0,.86),(.35,1)]
 for i in range(1,9):R.append((.35+.65*sin(i*pi/17),cos(i*pi/17)))
 loft(n,[[(x+r*a*cos(j*pi/12),y+r*a*sin(j*pi/12),z+h*b) for j in range(24)] for b,a in R],True)
# Transverse profiles lofted between station offsets. normalized longitudinal spacing closes at stem
# Each table row defines a vertical level and longitudinal half-breadths.
f=np.array([0,.025,.07,.13,.22,.35,.5,.6,.7,.8,.86,.905,.94,.965,.982,.992,.998,1])
WL=[0,6,322.992,13.9,15.86,17.55,19,20.1,20.4216,20.4216,20.34,19.3,15.95,12.42,9,5.9,3.45,1.85,.92,.36,.16]
data=[
[-11.8872,77,319.2,1.5,4.8,8,10.9,12.8,13.7,13.6,12.5,10,5.3,2.65,1.27,.62,.54,.42,.3,.22,.12],
[-11.65,63,328,2,6,9.4,12,14.4,15.6,15.63,14,11.8,7.35,3.8,1.9,1.46,1.34,1.13,.83,.42,.11],
[-11,51,331.7,2.55,6.5,10,13.5,15.9,17.24,17.2,15.9,13.3,8.6,5,3.2,2.62,2.22,1.86,1.44,.75,.1],
[-9.8,36,333.6,3.2,7,10.8,14.43,17,18.6,18.65,17.8,15.2,10,6.8,4.68,3.66,3.18,2.7,2,1.16,.09],
[-7.4,21,334.72,5,8.4,12.45,15.34,18.37,19.68,19.7,19.02,16.4,11.7,8.25,5.68,4.56,4.1,3.64,2.84,1.59,.09],
[-5.5,13,334.61,7.9,10.3,13.32,16.6,19.23,20.19,20.2,19.56,17.24,12.3,8.54,5.83,4.73,4.15,3.71,2.93,1.62,.11],
[-3,7.5,332.53,10.79,13.15,15.44,17.81,19.87,20.38,20.38,20,18,13.38,9.3,6.31,4.36,3.51,3,2.32,1.17,.09],
[-1.3,6.3,328.75,12.78,14.85,16.68,18.58,20,20.42,20.42,20.25,18.78,14.51,10.5,7.2,4.48,2.94,2.15,1.63,.74,.1],
WL,
[2.6,5.45,323.04,15.62,16.92,18.15,19.38,20.25,20.51,20.52,20.47,19.67,16.38,12.9,9.51,6.23,3.75,2.12,1.17,.52,.19],
[5.7,5.3,323.73,16.44,17.6,18.6,19.68,20.43,20.72,20.72,20.6,20.06,17.45,14.02,10.65,7.21,4.62,2.86,1.66,.74,.27],
[8.4,5.3,325.54,16.44,17.6,18.72,19.68,20.43,20.72,20.72,20.6,20.16,18.06,15.62,12.27,8.84,5.92,3.87,2.24,.95,.34],
[11.8,5.3,329.48,16.44,17.6,18.72,19.68,20.43,20.72,20.72,20.6,20.23,18.83,16.86,14.61,11.81,9.16,7.36,6.1,5.13,4.84],
[16.95,5.3,335.45,16.44,17.6,18.72,19.68,20.43,20.72,20.72,20.6,20.32,19.54,18.02,16.48,14.67,13.49,12.74,12.23,11.97,11.87],
[18.82,5.3,335.45,16.44,17.6,18.72,19.68,20.43,20.72,20.72,20.6,20.32,19.54,18.02,16.48,14.67,13.49,12.74,12.23,11.97,11.87]]
t=np.unique(np.r_[np.linspace(0,1,121),f,np.linspace(.965,1,32),1-np.geomspace(.00003,.002,12),np.linspace(0,.1,17)].round(7))
def hull(d,n):
 d=np.array(d);z=d[:,0];v=P(z,d[:,1:],axis=0)
 rings=[]
 for i in range(len(d)-1):
  for h in np.linspace(z[i],z[i+1],6 if z[i]<8.4 else 3,endpoint=False):
   a,b,*w=v(h);x=a+t*(b-a);y=P(f,w)(t)
   if h<-.1:
    k=t>.992
    r=(1-t[k])/.008
    y[k]=w[-1]+(w[-3]-w[-1])*(r**.54)
   rings.append([(u,-r,h) for u,r in zip(x,y)]+[(u,r,h) for u,r in zip(x[::-1],y[::-1])])
 a,b,*w=d[-1,1:];x=a+t*(b-a);y=P(f,w)(t)
 rings.append([(u,-r,z[-1]) for u,r in zip(x,y)]+[(u,r,z[-1]) for u,r in zip(x[::-1],y[::-1])])
 # denser, ordered transverse bands for hangar recesses
 if d[0,0]==0:
  loc=np.array([q for q in t])
  for x0,sign in [(62.7,1),(106.8,-1),(183.9,-1)]:
   for edge in [x0-10.65,x0+10.65]:
    loc=np.r_[loc,(edge-5.3)/324.18]
  # apply dedicated door jambs in local face groups instead of cutting low stations
  rs=[]
  for ring in rings:
   h=ring[0][2];r=ring[:len(t)]
   orig=np.array(r);x=orig[:,0];u=orig[:,1]
   tx=x.copy()
   ta=[0];tb=[tx[0]]
   for c,sign in [(62.7,1),(106.8,-1),(183.9,-1)]:
    for x0 in (c-10.72,c+10.72):
     j=np.searchsorted(t,(x0-5.3)/324.18)
     tx[j-1:j+1]=x[j-1:j+1]*(1-min(h/7,1))+np.array([x0-.085,x0+.085])*min(h/7,1)
     ta.extend([j-1,j]);tb.extend(tx[j-1:j+1])
   ta.append(len(t)-1);tb.append(x[-1]);tx=np.interp(t,t[ta],tb) if h>=7 else (x*(1-h/7)+np.interp(t,t[ta],tb)*(h/7))
   assert min(np.diff(tx))>0,(h,tx[np.diff(tx,append=1e6)<0]);side=np.interp(tx,x,u)
   a=np.c_[tx,side,np.full(len(tx),h)];b=a.copy();b[:,1]*=-1
   for c,sign in [(62.7,1),(106.8,-1),(183.9,-1)]:
    mask=abs(tx-c)<10.72
    if h>=8.4:
     (a if sign<0 else b)[mask,1]=sign*17.8
   rs.append(list(a)+list(b[::-1]))
  rings=rs
 loft(n,rings,True,(0,0,0))
hull(data[8:],'Hull • topsides and flared bow')
col='02   Underwater  |  approximate'
hull(data[:9],'Hull • keel and bulb')
# deck plan, z 20. X forward Y port
col='03   Flight deck'
Pmax=41.60;Smax=36.4288
outline=[(2,6.3),(3.76,-20.55),(18,-20.55),(18,-34.8),(22,-Smax),(238.7,-Smax),(258.6,-18.94),(309,-15.35),(335.45,-12.05),(335.45,12.05),(312,14.86),(258.85,19.8),(226.12,Pmax),(201.2,Pmax),(179.8,36.95),(112.4,36.95),(105.1,40.14),(89,40.14),(89,38.45),(38.21,38.45),(31.3,34.7),(31.3,18.32),(4,18.32)]
deck=Polygon(outline);assert deck.is_valid
lifts=[(106.8,-1,Smax),(183.9,-1,Smax),(62.7,1,38.45)]
for i,(x,d,y) in enumerate(lifts):
 hw=25.908/2;dy=15.8496
 def L(g):return [(x-hw-g,d*(y+g)),(x+hw+g,d*(y+g)),(x+hw-2.28+g,d*(y-dy-g)),(x-hw+2.28-g,d*(y-dy-g))]
 deck=deck.difference(Polygon(L(.075)))
 col='04   Aircraft lifts'
 slab(['Starboard aft','Starboard forward','Port aft'][i],L(0),18.82,20,(x,d*(y-dy/2),20))
col='03   Flight deck'
slab('Deck • asymmetric perimeter',deck.exterior.coords,18.82,20,(0,0,20))
# perimeter catwalks and edge structure fitted between elevator bays
def strip(n,p,q,w,z,h):
 x,y=p;a,b=q;dx=a-x;dy=b-y;m=math.hypot(dx,dy);u=dy*w/m;v=-dx*w/m
 slab(n,[(x,y),(a,b),(a+u,b+v),(x+u,y+v)],z,z+h)
for j in [0,1,2,5,6,7,9,10,11,13,14,15,19,20,21,22]:
 a,b=outline[j],outline[(j+1)%len(outline)]
 strip('Recessed gallery %02d'%j,a,b,-1.02,18.07,.75)
strip('Stem gallery',(335.45,-12.05),(335.45,12.05),1.6588,19.55,.16)
for a,b,d,y in [(19,93,-1,Smax),(120,170,-1,Smax),(197.2,238,-1,Smax),(39,49,1,38.45),(76,88,1,38.45),(202,225,1,Pmax)]:
 block('Gallery | %s'%a,(a+b)/2,d*(y-.66),18.03,b-a,1.32,.79)
# major sponsons with varying overhang, flared undersides
col='05   Sponsons'
def wing(n,d,stations):
 # x at foot aft / fwd, outer half breadth at aft and fwd, z
 rs=[]
 for h,a,b,u,v in stations:
  inner=14 if b<251 else 12
  rs.append([(a,d*inner,h),(b,d*inner,h),(b,d*v,h),(a,d*u,h)])
 loft(n,rs)
wing('Island shoulder',-1,[(5.6,24,91,18.65,20.55),(8,19,92,22,20.55),(16.6,18,93.45,34.1,34.5),(18.82,18,93.45,34.1,34.5)])
wing('Between lifts',-1,[(6.1,121.4,169.2,20.6,20.6),(16.7,120.1,170.6,33.8,33.8),(18.82,120.1,170.6,33.8,33.8)])
wing('Forward quarter',-1,[(5.8,198,225,20.5,19.55),(10,197.2,234,25.6,24.5),(16.6,197.2,238.6,34.25,34.25),(18.82,197.2,238.6,34.25,34.25)])
wing('Starboard knuckle',-1,[(10,234,244,24.5,19.1),(16.6,238.6,256.4,34.25,19.2),(18.82,238.6,256.4,34.25,19.2)])
wing('Port after bay',1,[(6,18,48,18.3,19.6),(11.8,23,49.42,26.5,28.7),(17.2,32,49.42,33,36.7),(18.82,32,49.42,33,36.7)])
wing('Angled deck | after',1,[(5.45,79,105,20.4,20.6),(16.7,76,105,36.7,37.7),(18.82,76,105,36.7,37.7)])
wing('Angled deck | middle',1,[(5.45,105,185,20.6,20.56),(16.7,105,181,35.07,35.07),(18.82,105,181,35.07,35.07)])
wing('Angled deck | flare',1,[(5.45,185,199,20.56,20.46),(16.7,181,201.4,35.07,39.55),(18.82,181,201.4,35.07,39.55)])
wing('Angled deck | tip',1,[(5.45,199,219,20.46,19.6),(16.7,201.4,225,39.55,39.55),(18.82,201.4,225,39.55,39.55)])
wing('Port bow taper',1,[(5.45,219,240,19.6,19.42),(16.7,225,256,39.55,19.8),(18.82,225,256,39.55,19.8)])
for d in (-1,1):
 wing('Bow blister',d,[(10.8,262,275,18.4,17.5),(13.7,258.8,273,26.7,26.7),(15.83,258.8,273,26.7,26.7)])
 block('Forward platform',265.9,d*22.4,15.83,14.65,9.52,.31,1.1)
# keep lift wells visually open, recessed panels on hull
for x,d,y in lifts:
 u=20.72 if d<0 else 20.52
 block('Lift sill',x,d*(u-.6),6.5,25,3.4,1.8,.26)
 block('Hangar aperture | back',x,d*17.94,8.3,21.9,.55,9.9)
 for a in [-1,1]:
  block('Lift guide',x+a*11.45,d*(u+.52),6.95,.76,1.02,11.86)
 block('Hangar header',x,d*(u+.38),17.62,22.3,1.25,.98)
col='06   Transom'
# rectangular aft quarter extensions and projecting stern galleries
for d in [-1,1]:
 wing('Aft cantilever',d,[(7.4,5.3,21,17.1,19),(10.25,5.3,24,21,25),(13.7,5.3,29,29.85,30.45),(16.38,5.3,29,29.85,30.45)])
 block('Quarter gallery',17.35,d*23.8,16.38,24.1,13.4,.23,.14)
 block('Transom jamb',4.5,d*14.1,8.7,1.6,5.55,10.12)
 block('Transom lower shelf',3.65,d*10.55,6.45,4.8,11,.7,.34)
 block('Transom inner shelf',4.35,d*8.65,10,2.4,5,.4)
 for j in [7.2,13.95]:
  beam('Stern bracket',(1.74,d*j,6.5),(5.45,d*j,3.8),.29,6)
block('Stern canopy',4.78,0,15.58,2.12,23,3.24)
block('Center transom',3.06,0,5.76,4.88,9.9,1.03)
block('Stern service lip',.37,0,6.38,.74,9,.28,.11)
for y in [-4.6,-2.3,0,2.3,4.6]:
 block('Transom rib',3.91,y,.34,3.06,.43,5.42)
for y in [-5.2,5.2]:block('Transom upright',4.7,y,7.14,1.24,.43,8.44)
col='07   Island  |  structure'
X=77.2;Y=-26.25
def T(n,x,y,z,a,b,h,c=0):block(n,x+X,y+Y,20+z,a,b,h,c)
def TR(n,l):taper(n,[(20+z,X+x,Y+y,a,b,ch) for z,x,y,a,b,ch in l])
def R(n,x,y,z,r,h):beam(n,(X+x,Y+y,20+z),(X+x,Y+y,20+z+h),r,24)
# base and cantilevered forward/aft faceted casings
T('Island | 60 x 30 ft base',0,0,0,18.288,9.144,10.2,.58)
T('Inboard casing',-.6,5.6,1,13.4,2.1,9.2,.46)
TR('Forward array housing',[(6.85,8.4,-.65,6.36,9.5,.76),(12.45,7.6,-.65,6.25,9.1,.62)])
TR('Aft array housing',[(7.42,-8.65,.9,5.55,9.16,.7),(12.45,-7.95,.9,5.44,8.96,.61)])
T('Navigation floor',.02,.5,10.2,17.8,11.9,2.25,.65)
T('Navigation wing',.4,.45,12.45,22.8,16.4,.42,2)
def bridge(n,x,y,z,a,b,h):
 T(n+' • coaming',x,y,z,a,b,.64,1.25)
 TR(n+' • recessed glazing',[(z+.64,x,y,a-.52,b-.52,1.18),(z+h-.4,x,y,a+.3,b+.3,1.35)])
 T(n+' • roof',x,y,z+h-.4,a+1.34,b+1.34,.4,1.64)
 for d in [-1,1]:
  for u in np.linspace(-a/2+1.42,a/2-1.42,int(a/1.45)):
   beam(n+' • frame',(X+x+u,Y+y+d*(b/2-.22),20+z+.64),(X+x+u,Y+y+d*(b/2+.2),20+z+h-.4),.077,6)
  for v in np.linspace(-b/2+1.42,b/2-1.42,int(b/1.44)):
   beam(n+' • frame',(X+x+d*(a/2-.22),Y+y+v,20+z+.64),(X+x+d*(a/2+.2),Y+y+v,20+z+h-.4),.077,6)
bridge('Bridge',.35,.46,12.87,21.45,14.68,2.62)
TR('Upper tower',[(15.49,-1.26,-1.48,13.5,8.68,.75),(21.9456,-1.26,-1.48,10.5,6.9,.51)])
bridge('Flight control',3.95,4.58,15.49,11.7,5.85,2.69)
T('Roof service deck',-1.26,-1.48,21.9456,11.17,7.49,.22,.7)
T('Aft balcony',-9,.4,7.1,5.65,12.5,.32,.57)
T('Inboard wing',-1,6.3,9.7,18.42,4.56,.33,.68)
col='08   Mast and major domes'
T('Mast footing',-2.65,-1.35,22.1656,3.7,3.35,.75,.27)
R('Lower mast',-2.65,-1.35,22.91,1.24,5.75)
R('Upper mast',-2.65,-1.35,28.66,.9,6.6)
for i,(z,w,b) in enumerate([(26.94,17.5,17.46),(34.27,15.9,15.35)]):
 T('Cross platform',-2.65,-1.35,z,w,2.72,.28,.55)
 T('Cross platform',-2.65,-1.35,z+.28,3.5,b,.28,.6)
 for d in [-1,1]:
  for a,c in [(d*w*.39,0),(0,d*b*.39)]:
   beam('Mast support',(X-2.65,Y-1.35,20+z-2.9),(X-2.65+a,Y-1.35+c,20+z+.21),.14,8)
for z in [29.1,30.85,32.4]:R('Mast collar',-2.65,-1.35,z,1.64,.24)
T('Upper pod',-2.65,-1.35,34.83,5.72,5.6,1.84,.82)
for x,y,z,r,h in [(-2.65,-1.35,36.67,1.64,1.98),(2.05,-1.48,22.1656,1.61,2.68),(7.1,4.43,18.18,1.13,1.82),(-8.48,-4.87,15.49,.92,1.74),(-9.08,4.8,15.49,.93,1.75),(-2.65,4.5,34.83,.52,.85),(-2.65,-7.23,34.83,.52,.85),(-8.8,-1.35,34.55,.52,.85),(3.45,-1.35,34.55,.52,.85)]:
 dome('Dome',x+X,Y+y,z+20,r,h)
R('Head pole',-5,-1.36,36.67,.16,4.43)
for j in [37.25,38.1,39.2]:R('Cap',-5,-1.36,j,.52,.13)
col='09   Peripheral forms'
block('Aft auxiliary tower',46.5,-33.65,19.96,4.85,4.95,5.96,.52)
block('Auxiliary tower wing',44.5,-33.65,25.92,8.99,5.15,.4,.5)
dome('Aft radome',42.6,-33.6,26.32,1.3,2.4)
beam('Aft wing brace',(40.6,-34,25.89),(45.6,-34,21),.16,8)
# basic support ribs, kept off the flight surface
for a,b,d,y in [(19,92,-1,Smax),(121,170,-1,Smax),(198,237,-1,Smax),(39,49,1,38.45),(77,88,1,38.45),(202,225,1,Pmax)]:
 for p in np.arange(a+1,b,4.2):
  beam('Gallery brace',(p,d*(y-3.1),15.72),(p,d*(y-.36),18.08),.155,6)
# Preserve the master layout as editable components
# Perimeter framing on sponsons; no systems, decals or finish
col='05   Sponsons'
for i,(x,d,y) in enumerate(lifts):
 for sign in (-1,1):
  xx=x+sign*11.63
  block('Lift slide',xx,d*(y-12.6),17.73,1.52,7.98,1.09)
  block('Slide shoe',xx,d*(y-15.62),14.94,1.36,2.04,2.79)
  beam('Slide bracket',(xx,d*(y-9.8),17.84),(xx,d*(y-15.5),15.22),.25,6)
  block('Guide channel',xx,d*21.14,6.7,.35,.43,11.12)
 block('Lift well • upper lip',x,d*(y-16.65),17.92,22.18,1.43,.9)
 block('Lift well • lower step',x,d*20.98,8.28,22,.87,.26)
 for u in [-7,-3.5,0,3.5,7]:
  block('Hangar shutter rib',x+u,d*18.24,8.55,.12,.16,8.49)
for d in [-1,1]:
 for i in [0,1,2,3,4,5]:
  yy=d*(i*2+.88)
  beam('Prow bracket',(335.32,yy,17.45),(336.78,yy,19.61),.076,8)
 # narrow deck-edge ledges
 for a,b in [(275,288),(290,301),(303,316),(318,330)]:
  def off(x):return np.interp(x,[258.85,310,335.45],[19.2,15.1,12.05])
  slab('Bow ledge',[(a,d*(off(a)-.8)),(b,d*(off(b)-.8)),(b,d*(off(b)+.95)),(a,d*(off(a)+.95))],17.86,18.22)
  for xx in (a+1,b-1):
   beam('Bow ledge support',(xx,d*(off(xx)-2.25),16.18),(xx,d*(off(xx)+.46),17.89),.135,6)
 # Quarter sills
 block('Transom wrap',15.7,d*30.3,12.96,20.8,.5,.81)
 for u in (7,12,17,22):
  beam('Quarter knee',(u,d*22.1,10.86),(u,d*30.16,13.51),.16,6)
# sheltered transverse decks in stern
for d in [-1,1]:
 block('Upper service deck',3.28,d*12.86,13.57,1.86,8.72,.46)
 block('Shelf | inner return',3.55,d*15.4,7.15,2.68,.52,.77)
for x,d,w,z in [(157,1,37.3,15.22),(233,-1,34.4,15.5),(123,1,37,15.6),(33,-1,34.4,15.5),(208,-1,34.6,15.5),(142,-1,34.1,15.5)]:
 taper('Edge platform',[(z-1.86,x,d*(w-4.7),7.7,4,.6),(z,x,d*(w-2.55),10,6.7,.7),(z+.35,x,d*(w-2.55),10,6.7,.7)])
 for u in [-4,4]:block('Edge platform pillar',x+u,d*(w-1.6),z+.35,.42,.6,18.52-z)

json.dump(M,open('geom.json','w'))
print(len(M),sum(len(o[2]) for o in M))
