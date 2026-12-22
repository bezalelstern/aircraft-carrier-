from shapely.geometry import Polygon,LineString,Point,box
from shapely.ops import unary_union
from shapely import contains_xy
import math,json,numpy as np
exec(open('ship.py').read().split("col='03   Flight deck'")[1].split("for i,(x,d,y)")[0])
decks=[deck]
for x,d,y in lifts:
 def L(g):return Polygon([(x-12.954-g,d*(y+g)),(x+12.954+g,d*(y+g)),(x+10.674+g,d*(y-15.8496-g)),(x-10.674-g,d*(y-15.8496-g))])
 decks.append(L(0));decks[0]=decks[0].difference(L(.076))
tracks=[[(228,-17.22),(333,-8.2)],[(227.5,3.21),(333,6.15)],[(131,17.2),(237,25.55)],[(113.7,30.72),(219.7,30.1)]]
def basis(a,b):
 u=np.subtract(b,a);u=u/np.linalg.norm(u);return u,np.array([-u[1],u[0]])
def frame(a,b):
 u,v=basis(a,b)
 return lambda x,y:np.array(a)+x*u+y*v
mark={};exclude=[box(65,-34,91,-18.9),box(41,-36.43,51,-30.4)]
def line(name,pts,w,clr='ivory',lvl=0,lift=0):
 p=LineString(pts).buffer(w*.5,cap_style=2,join_style=2)
 mark.setdefault((name,clr,lvl,lift),[]).append(p)
def dash(name,a,b,w,L,g,clr='ivory',lvl=0,lift=0):
 M=frame(a,b);D=math.dist(a,b)
 for x in np.arange(0,D,L+g):
  if D-x>.03:line(name,[M(x,0),M(min(D,x+L),0)],w,clr,lvl,lift)
def octo(p,w,h,r):
 x,y=p;v=[(x+i,y+j) for i,j in [(-w+r,h),(w-r,h),(w,h-r),(w,-h+r),(w-r,-h),(-w+r,-h),(-w,-h+r),(-w,h-r)]]
 return v+[v[0]]
panels=[]
for idx,(a,b) in enumerate(tracks):
 M=frame(a,b);L=math.dist(a,b)
 exclude.append(LineString([a,b]).buffer(1.68,cap_style=3))
 x=[204.6,204,113.5,94.8][idx];p=M((x-a[0])/(M(1,0)[0]-a[0]),0)
 panels.append(list(p));exclude.append(Polygon([M(0,0)+p-a+dx*basis(a,b)[0]+dy*basis(a,b)[1] for dx,dy in [(-2.6,-5.75),(-2.6,5.75),(2.6,5.75),(2.6,-5.75)]]))
 for side in [-1,1]:
  line('Launch outlines',[M(-1,side*1.62),M(L+.15,side*1.62)],.09)
  for t in np.arange(0,L,2.9):line('Launch index',[M(t,side*.76),M(t,side*1.6)],.076)
 dash('Lead-in',M(-28,0),M(-1,0),.16,1.8,1.6)
F=frame((0,-7.63),(240,27.5))
for s in [-1,1]:
 for h,w in [(8.63,1.04),(11.74,.28)]:
  line('Landing borders',[F(-1,h*s),F(265,h*s)],w)
 for j in range(12):
  t=5.2+j*22.75
  line('Landing blocks',[F(t,s*8.56),F(t,s*11.78)],3.03)
 dash('Foul boundary',F(5,15*s),F(230,15*s),.119,1.75,1.8,'pale')
for j in range(18):
 line('Centreline',[F(j*14.06,0),F((j+1)*14.06,0)],.81,'ochre' if j%2==0 else 'ivory')
line('Round down',[F(4.6,-10.6),F(4.6,10.6)],2.45)
for p in [51.4,63.6,75.8]:
 exclude.append(LineString([F(p,-16),F(p,16)]).buffer(.37))
for s in [-1,1]:
 line('Angle cue',[F(91.5,8.32*s),F(94,12*s)],1.35,'ink',1)
for i in range(1,4):
 poly=decks[i].buffer(-.52,join_style=2)
 coords=list(poly.exterior.coords)
 for a,b in zip(coords,coords[1:]):
  line('Lift %s • hazard field'%i,[a,b],.62,'rust',0,i)
  dash('Lift %s • checks'%i,a,b,.42,.37,.37,'ochre',1,i)
 for x,d,y in [lifts[i-1]]:
  for t in [-1,1]:
   line('Lift %s • datum'%i,[(x+t*9.5,d*(y-2.7)),(x+t*9.5,d*(y-1.6)),(x+t*8.4,d*(y-1.6))],.12,'ivory',0,i)
for x in [127.3,159,200.3]:
 line('Service zones',octo((x,-23.3),1.64,3.28,.36),.18)
 line('Service centres',[(x,-20.1),(x,-26.5)],.1)
 for a,b in zip((pts:=octo((x,-23.3),2.7,4.3,.65)),pts[1:]):dash('Service zones dotted',a,b,.19,.34,.34,'ochre')
for h in [-9.7,-6.55]:
 dash('Bow guides',(207,h),(319,h+3.5),.13,1.73,1.95)
line('Bow datum',octo((237.5,-6.65),1.54,1.15,.82),.17,'ochre')
# Bow number reads looking forward
def num(n,p):line('CVN 78',[(320.5+y,3.55-.92*x) for x,y in p],.18)
num(7,[(0,11.3),(4.28,11.3),(4.28,9.68),(1,0),(0,0),(3.02,10.1),(0,10.1),(0,11.3)])
num(8,[(5.44,.81),(6.25,0),(8.94,0),(9.75,.81),(9.75,5.44),(9.23,6.03),(9.75,6.54),(9.75,10.48),(8.94,11.3),(6.25,11.3),(5.44,10.48),(5.44,6.54),(5.96,6.03),(5.44,5.44),(5.44,.81)])
for y1,y2 in [(1,5.52),(6.58,10.33)]:num(8,octo((7.595,(y1+y2)/2),1.22,(y2-y1)/2,.43))
for j in range(4):
 x=126+28.1*j
 line('Parking bays',[(x,21.1),(x,35.24)],.23,'pale')
 for s in [-1,1]:line('Parking crosses',[(x+s*.38,26.93),(x+s*9.7,26.93)],.14,'pale')
# outlined numerals and spot brackets on the port side
glyphs={
 4:[[(.22,0),(.22,1.67),(-.55,.51),(.57,.51)]],
 5:[[(.51,1.67),(-.46,1.67),(-.46,.88),(.32,.88),(.5,.7),(.5,.17),(.33,0),(-.46,0)]],
 6:[[(-.46,.77),(-.29,.94),(.31,.94),(.48,.77),(.48,.18),(.32,0),(-.3,0),(-.46,.18),(-.46,1.46),(-.29,1.67),(.38,1.67)]]}
for j,h in enumerate([6,5,4]):
 x=137+28.1*j
 for points in glyphs[h]:line('Parking index',[(x+v-.84,26.97-u) for u,v in points],.168)
 for d in [-1,1]:
  line('Spot brackets',[(x+2.5*d,26.66),(x+8*d,26.66),(x+8*d,27.28),(x+2.5*d,27.28),(x+2.5*d,26.66)],.122,'ivory')
for part in decks[0].buffer(-.63,join_style=2).exterior.coords,:line('Perimeter',list(part),.15,'pale')
out=[]
def emit(q):
 if q.is_empty or q.area<.0001:return
 if q.geom_type!='Polygon':
  for g in q.geoms:emit(g)
 elif q.interiors:
  x=q.interiors[0].coords[0][0]
  emit(q.intersection(box(-100,-100,x,100)));emit(q.intersection(box(x,-100,500,100)))
 else:polys.append(list(q.exterior.coords)[:-1])
blocked=unary_union(exclude[0:10])
# resolve coplanar crossings in order of priority
used={}
for (name,color,level,i),ps in mark.items():
 p=unary_union(ps).intersection(decks[i].buffer(-.027,join_style=2)).difference(blocked)
 key=(level,i);p=p.difference(used.get(key,Polygon()).buffer(.004,join_style=2)).simplify(.0008)
 used[key]=unary_union([used.get(key,Polygon()),p])
 exclude.append(p)
 polys=[];emit(p)
 if polys:out.append([name,color,level,i,polys])
seats=[]
blocked=unary_union(exclude).buffer(.16,quad_segs=2)
for D in decks:
 free=D.buffer(-.38).difference(blocked)
 xy=[(i*3.048+(j%2)*1.524,j*2.64) for i in range(111) for j in range(-14,16)]
 seats.append([pt for pt in xy if free.contains(Point(pt))])
print('sockets',list(map(len,seats)),panels)
json.dump([out,seats,tracks,panels,lifts,outline],open('bplan.json','w'))
