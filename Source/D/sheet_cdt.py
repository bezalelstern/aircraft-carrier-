"""Planar partition of the flight deck. Every deck-level face is cut into one shared triangulation, so
no two colours overlap. Returns vertices, triangles and one label per triangle."""
import numpy as np
from mathutils.geometry import delaunay_2d_cdt
from mathutils import Vector
RANK={'10':0,'14':0,'11':1,'12':1}
def tops(o,w,lo=19.999,hi=20.06):
 """upward faces of o at deck level, as (z, polygon)"""
 r=[]
 for p in o.data.polygons:
  if p.normal.z>.999:
   q=w[list(p.vertices)]
   if lo<q[:,2].mean()<hi:r.append((float(q[:,2].mean()),q[:,:2]))
 return r
def inside(P,poly):
 x,y=P[:,0],P[:,1];r=np.zeros(len(P),bool);a=poly;b=np.roll(poly,-1,0)
 for (x0,y0),(x1,y1) in zip(a,b):
  if y0==y1:continue
  c=(y0>y)!=(y1>y);r^=c&(x<(x1-x0)*(y-y0)/(y1-y0)+x0)
 return r
def partition(bases,paint,eps=5e-4):
 """bases: [(name,polygon)], paint: [(priority,label,polygon)] later priority wins"""
 key={};V=[];E=set()
 def vid(p):
  k=(round(p[0]*2e3),round(p[1]*2e3))
  if k not in key:key[k]=len(V);V.append(Vector((k[0]/2e3,k[1]/2e3)))
  return key[k]
 def add(poly):
  i=[vid(p) for p in poly]
  for a,b in zip(i,i[1:]+i[:1]):
   if a!=b:E.add((min(a,b),max(a,b)))
 for _,p in bases:add(p)
 for _,_,p in paint:add(p)
 v,_,t,*_=delaunay_2d_cdt(V,sorted(E),[],0,eps,False)
 v=np.array([q[:] for q in v]);t=np.array(t);c=v[t].mean(1)
 a=v[t];area=.5*((a[:,1,0]-a[:,0,0])*(a[:,2,1]-a[:,0,1])-(a[:,1,1]-a[:,0,1])*(a[:,2,0]-a[:,0,0]))
 t[area<0]=t[area<0][:,::-1];ok=abs(area)>1e-9
 base=np.full(len(t),-1);lab=np.full(len(t),-1);pr=np.full(len(t),-1e9);order=np.argsort(c[:,0]);cx=c[order,0]
 def cand(poly):return order[np.searchsorted(cx,poly[:,0].min()):np.searchsorted(cx,poly[:,0].max(),'right')]
 for i,(_,p) in enumerate(bases):
  k=cand(p);base[k[inside(c[k],p)]]=i
 for q,l,p in paint:
  k=cand(p);k=k[pr[k]<q]
  if len(k):k=k[inside(c[k],p)];pr[k]=q;lab[k]=l
 return v,t[ok],base[ok],lab[ok]
