"""Parked MH-60R and MH-60S from the two mgg8 models: markings off, rotor turned or folded, tail folded."""
from wing_lib import *
from scipy.spatial import ConvexHull
OFF={'R':0.,'S':.74}   # the UH-60 file sits 0.74 m further forward
def colour(a):
 p=np.array(['Palette' in m for m in a.m]);return np.where(p,(a.uv[:,:,0].mean(1)*32).astype(int),-1)
def cut(a,x0):
 """split at x=x0, returns the part in front, the part behind and the points of the edge"""
 v=a.v[a.t];d=v[:,:,0]-x0;F=(d>=0).all(1);B=(d<0).all(1);S=np.flatnonzero(~F&~B);out=[[],[]];E=[]
 for i in S:
  for side,sg in((0,1),(1,-1)):
   P=[]
   for j in range(3):
    k=(j+1)%3;dj,dk=sg*d[i,j],sg*d[i,k];q=lambda f,s:(v[i,j]*(1-f)+v[i,k]*f,a.uv[i,j]*(1-f)+a.uv[i,k]*f)
    if dj>=0:P.append((v[i,j],a.uv[i,j]))
    if (dj>=0)!=(dk>=0):e=q(dj/(dj-dk),0);P.append(e);side or E.append(e[0])
   for n in range(1,len(P)-1):out[side].append((P[0],P[n],P[n+1],a.m[i]))
 def mk(sel,o):
  b=a.take(sel);b.n=None
  if not o:return b
  V=np.array([[p[0] for p in t[:3]] for t in o]).reshape(-1,3);U=np.array([[p[1] for p in t[:3]] for t in o]);return join([b,Mesh(V,np.arange(len(V)).reshape(-1,3),U,np.array([t[3] for t in o]))])
 return mk(F,out[0]),mk(B,out[1]),np.array(E)
def lid(E,uv,mat,sg):
 h=ConvexHull(E[:,1:]);P=E[h.vertices];n=len(P);t=np.array([(0,i,i+1) for i in range(1,n-1)]);
 if sg<0:t=t[:,::-1]
 return Mesh(P,t,np.tile(np.array(uv,'f8'),(len(t),3,1)),np.full(len(t),mat))
def turn(m,c,R):return Mesh((m.v-c)@R.T+c,m.t,m.uv,m.m)
def tube(p,q,r,uv,mat,n=8):
 p,q=np.array(p,float),np.array(q,float);d=(q-p)/np.linalg.norm(q-p);e=np.cross(d,(0,0,1) if abs(d[2])<.9 else (1,0,0));e/=np.linalg.norm(e);f=np.cross(d,e)
 A=np.arange(n)*2*np.pi/n;R=r*(np.cos(A)[:,None]*e+np.sin(A)[:,None]*f);V=np.vstack([p+R,q+R]);T=[]
 for i in range(n):j=(i+1)%n;T+=[(i,j,n+j),(i,n+j,n+i)]
 T+=[(0,i+1,i) for i in range(1,n-1)]+[(n,n+i,n+i+1) for i in range(1,n-1)];T=np.array(T);return Mesh(V,T,np.tile(np.array(uv,'f8'),(len(T),3,1)),np.full(len(T),mat))
class Helo:
 def __init__(k,path,kind):
  a=read(path,'m');a.n=None;k.kind=kind;l,lo,hi,n=islands(a,3e-4);c=np.zeros(len(n),int);c[l]=colour(a);ce,sz=(lo+hi)/2,hi-lo;X=ce[:,0]-OFF[kind]
  k.a,k.l,k.lo,k.hi,k.n,k.c,k.ce,k.sz,k.X=a,l,lo,hi,n,c,ce,sz,X
  if kind=='R':
   flat=(c==1)&(sz[:,1]<.09)&(sz[:,2]<.62)&(sz[:,0]<.55)&(n<1700)
   k.old=flat&(X<-1.2)|(c==1)&(X>4.55)&(X<5.12)&(lo[:,2]<.6)&(hi[:,2]<.9)&(sz[:,0]<.2);k.star=np.isin(c,(15,2))|(c==3)&(X<.5);k.badge=(c==3)&(X>.5)
  else:k.old=np.isin(c,(8,9))|(c==4)&(X<-1.5)&(sz[:,1]<.12);k.star=k.badge=np.zeros(len(n),bool)
  blade=n==3128;k.blade=np.flatnonzero(blade);T=a.v[np.unique(a.t[np.isin(l,k.blade)])]
  # rotor axis from the four blades: circle through the root cuffs, plane through the blades
  C=ce[k.blade];r=[a.v[np.unique(a.t[l==i])] for i in k.blade];m=C.mean(0)
  for _ in range(20):
   R=[q[np.linalg.norm(q[:,:2]-m[:2],axis=1).argsort()[:40]].mean(0) for q in r];m=np.mean(R,0)
  k.hub=m;nn=np.linalg.svd(np.array(R)-m)[2][2];k.axis=nn*np.sign(nn[2]);k.root=np.array(R);k.az=[np.degrees(np.arctan2(*(q-m)[1::-1])) for q in R]
  d=ce-m;hd=np.linalg.norm(d[:,:2],axis=1);k.rot=~blade&(ce[:,2]>2.8)&(lo[:,2]>2.6)&(hd<1.15)&(sz.max(1)<1.7)&(n<3000)
  cf=(n==108)&(hd>=1.05)&(hd<1.7)&(ce[:,2]>3.1);k.rot&=~cf;k.cuff=[[j for j in np.flatnonzero(cf) if abs((np.degrees(np.arctan2(*(ce[j]-m)[1::-1]))-z+180)%360-180)<30] for z in k.az];print('cuffs',k.cuff)
 def ids(k,i):return k.a.take(np.isin(k.l,i if np.ndim(i) else [i]))
if __name__=='__main__':
 for f,kd in(('mh60r_d.glb','R'),('uh60_d.glb','S')):
  h=Helo(f,kd);print(kd,'hub',h.hub.round(3),'axis',h.axis.round(3),'az',np.round(h.az,1),'root r',np.linalg.norm(h.root-h.hub,axis=1).round(3),'rotor parts',h.rot.sum(),h.n[h.rot].sum(),'tips',[np.linalg.norm(h.a.v[np.unique(h.a.t[h.l==i])]-h.hub,axis=1).max().round(2) for i in h.blade])
  for nm in('old','star','badge'):
   s=np.flatnonzero(getattr(h,nm));print(nm,len(s),h.n[s].sum())
   if nm=='old':
    from collections import defaultdict
    K=defaultdict(list)
    for j in s:K[tuple((h.ce[j]/np.array([1.,1.2,.7])).round().astype(int))].append(j)
    for v in K.values():print('  ',len(v),h.lo[v].min(0).round(2),h.hi[v].max(0).round(2),set(h.c[v]))
  if kd=='R':
   s=np.flatnonzero((h.c==1)&~h.old);[print('  kept',h.n[j],h.lo[j].round(2),h.hi[j].round(2)) for j in s]
