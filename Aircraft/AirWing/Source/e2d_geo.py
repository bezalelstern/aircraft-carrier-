import sys,numpy as np;from wing_lib import *
K=17.60/97.187;FY=3.78;SPAN=24.56/2
def build(path,fold=True,H=(-1.15,1.30),tilt=8.,toe=0.,verbose=True):
 a=read(path,'m',K);l,lo,hi,n=islands(a);V=a.v.copy();ctr=(lo+hi)/2;tri=lambda s:np.unique(a.t[np.isin(l,np.flatnonzero(s))])
 # propellers: published diameter 4.11 m
 bl=(lo[:,0]>2.5)&(hi[:,0]<2.76)&(n==222)
 for sd in(-1,1):
  i=tri(bl&(np.sign(ctr[:,1])==sd));c=np.array([0,sd*(abs(lo[bl][:,1]).min()+0)*0+sd*(V[i][:,1].min()+V[i][:,1].max())/2*sd,(V[i][:,2].min()+V[i][:,2].max())/2]);r=np.hypot(V[i][:,1]-c[1],V[i][:,2]-c[2]).max();g=2.057/r;V[i,1:]=c[1:]+(V[i,1:]-c[1:])*g
  if verbose:print('prop centre',c.round(3),'radius',r.round(3),'scaled by',g.round(3))
 # rotodome 7.32 m
 d=n==1672;i=tri(d&(hi[:,2]>3.5));c=(V[i].min(0)+V[i].max(0))/2;w=np.ptp(V[i][:,1]);V[i,:2]=c[:2]+(V[i,:2]-c[:2])*(7.315/w)
 # landing gear settled on the deck: everything below the wells moves up, struts shorten in between
 gz=V[:,2].min();D=.35;main=(hi[:,2]<.12)&(ctr[:,0]>-1.6)&(ctr[:,0]<.2)&(abs(ctr[:,1])>2.6)&(lo[:,2]<-.8);nose=(ctr[:,0]>4.4)&(ctr[:,0]<6.3)&(abs(ctr[:,1])<.4)&(hi[:,2]<-.3)&(lo[:,2]<-1.35)|((lo[:,0]>6.1)&(hi[:,0]<6.7)&(abs(ctr[:,1])<.2)&(hi[:,2]<-1.15)&(lo[:,2]<-1.2))|((ctr[:,0]>6.1)&(ctr[:,0]<6.3)&(abs(ctr[:,1])<.1)&(hi[:,2]<-1.2)&(lo[:,2]<-1.2))
 if verbose:
  for nm,s in(('main',main),('nose',nose)):
   print(nm,'ground',gz.round(3));[print('  ',n[j],lo[j].round(2),hi[j].round(2)) for j in np.flatnonzero(s)]
 for s,z1,z0,D in((main,-1.30,-.45,.35),(nose,-1.35,-.60,.125)):
  i=tri(s);z=V[i,2];V[i,2]=np.where(z<z1,z+D,np.where(z<z0,z0-(z0-z)*(z0-z1-D)/(z0-z1),z))
 # wing: published span, then cut at the fold and swing the outer panel
 s=abs(V[:,1])>FY;s&=(V[:,0]<2.0)&(V[:,0]>-4)&(V[:,2]>.4);tip=abs(V[s,1]).max();V[s,1]=np.sign(V[s,1])*(FY+(abs(V[s,1])-FY)*(SPAN-FY)/(tip-FY))
 a.v=V;g=V[tri(main&(n==616)),2].min();V[:,2]-=g;V[:,0]+=1.04;a.n=None;return a,l,lo,hi,n   # origin: deck level, midway between the main wheels

FD=lambda x:3.74+.17*x          # the fold runs from 3.5 m at the flap to 4.0 m at the leading edge
SEG=[]
def cut_wing(a):
 """split at the fold ribs. Returns the aircraft without outer panels, the two panels, and cap outlines"""
 import bmesh
 out=[]
 lab=np.zeros(len(a.t),int);P=a.v[a.t];w=(P[:,:,0].max(1)<3.0)&(P[:,:,0].min(1)>-3.2)&(P[:,:,2].min(1)>2.6)&(P[:,:,2].max(1)<4.2)&((abs(P[:,:,1])-FD(P[:,:,0])).max(1)>0)&(np.sign(P[:,:,1]).min(1)==np.sign(P[:,:,1]).max(1))
 V=list(map(tuple,a.v));T=[];U=[];M=[];L=[];keep=~w
 for i in np.flatnonzero(w):
  sd=np.sign(P[i,0,1]);d=P[i,:,1]*sd-FD(P[i,:,0]);q=a.t[i];u=a.uv[i]
  for side in(1,-1):
   poly=[]
   for j in range(3):
    k=(j+1)%3
    if d[j]*side>=0:poly.append((P[i,j],u[j]))
    if d[j]*d[k]<0:f=d[j]/(d[j]-d[k]);poly.append((P[i,j]+(P[i,k]-P[i,j])*f,u[j]+(u[k]-u[j])*f))
   if side>0:
    c=[r[0] for r in poly if abs(r[0][1]*sd-FD(r[0][0]))<1e-7]
    if len(c)==2:SEG.append((sd,*c))
   for j in range(1,len(poly)-1):
    b=len(V);V+=[tuple(poly[0][0]),tuple(poly[j][0]),tuple(poly[j+1][0])];T.append((b,b+1,b+2));U.append((poly[0][1],poly[j][1],poly[j+1][1]));M.append(a.m[i]);L.append((1 if sd>0 else 2) if side>0 else 0)
 b=Mesh(np.array(V),np.vstack([a.t[keep],np.array(T)]),np.concatenate([a.uv[keep],np.array(U)]),np.concatenate([a.m[keep],np.array(M)]));L=np.r_[np.zeros(keep.sum(),int),np.array(L)]
 return b.take(L==0),b.take(L==1),b.take(L==2)
def rib(sd):
 """upper and lower edge of the wing section at the fold, from the cut segments"""
 G=[(p,q) for d,p,q in SEG if d==sd];A=np.array(G);x=np.linspace(A[:,:,0].min()+.004,A[:,:,0].max()-.004,48);up=[];dn=[]
 for c in x:
  h=[p[2]+(q[2]-p[2])*(c-p[0])/(q[0]-p[0]) for p,q in G if (p[0]-c)*(q[0]-c)<=0 and abs(q[0]-p[0])>1e-9];up.append(max(h) if h else np.nan);dn.append(min(h) if h else np.nan)
 f=lambda v:np.interp(x,x[~np.isnan(v)],np.array(v)[~np.isnan(v)]);return x,f(np.array(up)),f(np.array(dn))
def cap(p,sd,uv,mat,inward):
 x,u,d=rib(sd);y=sd*FD(x);V=np.vstack([np.c_[x,y,u],np.c_[x,y,d]]);n=len(x);T=[]
 for i in range(n-1):T+=[(i,i+1,n+i+1),(i,n+i+1,n+i)]
 T=np.array(T);q=np.cross(V[T[0,1]]-V[T[0,0]],V[T[0,2]]-V[T[0,0]])[1]
 if np.sign(q)!=inward:T=T[:,::-1]
 return Mesh(V,T,np.tile(np.array(uv,float),(len(T),3,1)),np.full(len(T),mat))
def fold(p,sd,hx,hz,tilt,toe,out):
 """Sto-Wing: leading edge down, upper side outward, tip aft. sd +1 port"""
 R=np.array([[0,-1.*sd,0],[0,0,1.*sd],[-1.,0,0]])      # rows: new x, y, z
 R=rot((0,1,0),tilt)@R;R=rot((0,0,1),-toe*sd)@R;v=p.v-np.array([hx,sd*FY,hz]);return Mesh(v@R.T+np.array([hx,sd*out,hz]),p.t,p.uv,p.m)
