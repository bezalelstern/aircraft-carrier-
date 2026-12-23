"""Block letters as geometry, laid on a curved surface. Drawn here, none are traced."""
import numpy as np
from shapely.geometry import LineString,Polygon,box,Point;from shapely.ops import unary_union,triangulate
from shapely import affinity
from mathutils.bvhtree import BVHTree;from mathutils import Vector
from wing_lib import Mesh
W,T,K=.60,.165,.17;a,b=T/2,W-T/2;lo,hi,m=T/2,1-T/2,.5;k=K
G={'0':[[(a+k,lo),(b-k,lo),(b,lo+k),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,lo+k),(a+k,lo),(b-k,lo)]],
'1':[[(W/2+.05,0),(W/2+.05,1)],[(W/2+.05,hi),(W/2-.11,hi-.10)]],
'2':[[(a,hi-k-.06),(a,hi-k),(a+k,hi),(b-k,hi),(b,hi-k),(b,m+.10),(b-.04,m-.01),(a+.03,lo+.21),(a,lo+.12),(a,lo),(W,lo)]],
'3':[[(a,hi-k-.06),(a,hi-k),(a+k,hi),(b-k,hi),(b,hi-k),(b,m+k*.8),(b-k*.8,m),(b,m-k*.8),(b,lo+k),(b-k,lo),(a+k,lo),(a,lo+k),(a,lo+k+.06)],[(b-k*.8,m),(a+.12,m)]],
'4':[[(b-.05,0),(b-.05,1)],[(b-.05,1-T*.4),(a,.32),(W,.32)]],
'5':[[(W,hi),(a,hi),(a,m+.07),(b-k,m+.07),(b,m+.07-k),(b,lo+k),(b-k,lo),(a+k,lo),(a,lo+k),(a,lo+k+.05)]],
'6':[[(b,hi-k-.04),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,lo+k),(a+k,lo),(b-k,lo),(b,lo+k),(b,m+.05-k*.9),(b-k,m+.05),(a,m+.05)]],
'7':[[(0,hi),(b,hi),(b,hi-.10),(a+.14,0)]],
'9':[[(a,lo+k+.04),(a,lo+k),(a+k,lo),(b-k,lo),(b,lo+k),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,m-.05+k*.9),(a+k,m-.05),(b,m-.05)]],
'A':[[(a,0),(a,hi-k),(a+k,hi),(b-k,hi),(b,hi-k),(b,0)],[(a,.36),(b,.36)]],'V':[[(a,1),(a,.42),(W/2,T*.55),(b,.42),(b,1)]],
'F':[[(a,0),(a,hi),(W-.02,hi)],[(a,m+.02),(b-.02,m+.02)]],'J':[[(b,1),(b,lo+k),(b-k,lo),(a+k,lo),(a,lo+k),(a,lo+k+.10)]],'-':[[(a-.02,m),(b+.02,m)]],
'N':[[(a,0),(a,1)],[(b,0),(b,1)],[(a+.02,.93),(b-.02,.07)]],'Y':[[(a,1),(a,.66),(W/2,.44),(b,.66),(b,1)],[(W/2,.46),(W/2,0)]],
'U':[[(a,1),(a,lo+k),(a+k,lo),(b-k,lo),(b,lo+k),(b,1)]],'S':[[(b,hi-k-.03),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,m+.12),(a+.12,m),(b-.12,m),(b,m-.12),(b,lo+k),(b-k,lo),(a+k,lo),(a,lo+k),(a,lo+k+.03)]],
'G':[[(b,hi-k-.03),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,lo+k),(a+k,lo),(b-k,lo),(b,lo+k),(b,m-.03),(W/2,m-.03)]],
'E':[[(W-.02,hi),(a,hi),(a,lo),(W-.02,lo)],[(a,m),(b-.02,m)]],'R':[[(a,0),(a,hi),(b-k,hi),(b,hi-k),(b,m+.12),(b-.12,m),(a,m)],[(W/2,m),(b,0)]],
'L':[[(a,1),(a,lo),(W,lo)]],'D':[[(a,0),(a,hi),(b-k,hi),(b,hi-k),(b,lo+k),(b-k,lo),(a,lo)]],'H':[[(a,0),(a,1)],[(b,0),(b,1)],[(a,m),(b,m)]],
'C':[[(b,hi-k-.05),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,lo+k),(a+k,lo),(b-k,lo),(b,lo+k),(b,lo+k+.05)]],'M':[[(a,0),(a,1)],[(b,0),(b,1)],[(a+.02,.95),(W/2,.45),(b-.02,.95)]],
'O':None,'.':[[(W/2-.01,lo),(W/2+.01,lo)]],' ':[]}
G['O']=G['0'];G['W']=[[(a,1),(a+.05,.03),(W/2,.6),(b-.05,.03),(b,1)]];G['T']=[[(0,hi),(W,hi)],[(W/2,hi),(W/2,0)]];G['8']=[[(a+k,lo),(b-k,lo),(b,lo+k),(b,m-.08),(b-.08,m),(b,m+.08),(b,hi-k),(b-k,hi),(a+k,hi),(a,hi-k),(a,m+.08),(a+.08,m),(a,m-.08),(a,lo+k),(a+k,lo),(b-k,lo)],[(a+.08,m),(b-.08,m)]]
def outline(s,gap=.17):
 L=[];x=0
 for c in s:
  for q in G[c]:L.append(affinity.translate(LineString(q).buffer(T/2,cap_style=2,join_style=2,mitre_limit=2),x,0).intersection(box(x-.01,0,x+W+.01,1)))
  x+=(W if c not in ' .' else .30)+gap
 return unary_union(L),x-gap
def star(r=1.):
 """national insignia in low contrast: star in a disc with bars, as three shapes"""
 pt=lambda q,d:(q*np.sin(np.radians(d)),q*np.cos(np.radians(d)));S=Polygon([pt(r if i%2==0 else r*.382,36*i) for i in range(10)]);D=Point(0,0).buffer(r,16);B=box(-2*r,-r*.02-.0,2*r,r*.5);return S,D,B
def tri(poly,cell):
 """triangles of a polygon, cut into cells so that they can follow a curved surface"""
 x0,y0,x1,y1=poly.bounds;V=[]
 for i in range(int(np.floor(x0/cell)),int(np.ceil(x1/cell))):
  for j in range(int(np.floor(y0/cell)),int(np.ceil(y1/cell))):
   q=poly.intersection(box(i*cell,j*cell,(i+1)*cell,(j+1)*cell))
   for g in getattr(q,'geoms',[q]):
    if g.geom_type!='Polygon' or g.area<1e-7:continue
    g=g.simplify(1e-5)
    if g.convex_hull.area-g.area<1e-9:c=list(g.exterior.coords)[:-1];V+=[(c[0],c[n],c[n+1]) for n in range(1,len(c)-1)]
    else:V+=[list(t.exterior.coords)[:3] for t in triangulate(g) if g.buffer(1e-9).contains(t.representative_point()) and t.intersection(g).area>.98*t.area] if False else _ear(g)
 return np.array(V)
def _ear(g):
 from mathutils.geometry import tessellate_polygon
 R=[[Vector((*p,0)) for p in list(r.coords)[:-1]] for r in [g.exterior,*g.interiors]];P=[p for r in R for p in r];return [tuple((P[i].x,P[i].y) for i in t) for t in tessellate_polygon(R)]
def tree(ms):return BVHTree.FromPolygons(ms.v.tolist(),ms.t.tolist())
def lay(poly,c,right,up,h,bvh,uv,mat,cell=.16,off=.006,reach=.9):
 """poly in units of the letter height, centred on c. Rays run against the outward normal right x up"""
 r=np.array(right,float);u=np.array(up,float);n=np.cross(r,u);V=tri(poly,cell/h).reshape(-1,2)*h;P=np.array(c)+V[:,:1]*r+V[:,1:]*u;bad=0
 for i,p in enumerate(P):
  q=bvh.ray_cast(Vector(p+n*reach),Vector(-n),2.2*reach)[0]
  if q is None:bad+=1;q=p
  P[i]=np.array(q)+n*off
 if bad:print('missed the surface:',bad,'of',len(P))
 k=len(P)//3;t=np.arange(3*k).reshape(-1,3);nn=np.cross(P[t[:,1]]-P[t[:,0]],P[t[:,2]]-P[t[:,0]])@n;t[nn<0]=t[nn<0][:,::-1];return Mesh(P,t,np.tile(np.array(uv,'f8'),(k,3,1)),np.full(k,mat))
def text(s,c,right,up,h,bvh,uv,mat,**q):o,w=outline(s);return lay(affinity.translate(o,-w/2,-.5),c,right,up,h,bvh,uv,mat,**q)
