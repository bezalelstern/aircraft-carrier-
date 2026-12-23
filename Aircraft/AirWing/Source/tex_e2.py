import sys,ctypes,numpy as np;from pathlib import Path;from e2d_geo import *
from PIL import Image
lib=ctypes.CDLL(str(Path(__file__).resolve().parent/'ras.so'))
def raster(a,mat,S):
 s=a.m==mat;uv=a.uv[s].astype('f4').copy();p=a.v[a.t[s]].astype('f4').copy();P=np.zeros((S,S,3),'f4');I=np.full((S,S),-1,'i4');f=lambda x:x.ctypes.data_as(ctypes.c_void_p)
 print(mat,'uv',uv.reshape(-1,2).min(0),uv.reshape(-1,2).max(0));lib.ras(int(s.sum()),f(uv),f(p),S,f(P),f(I));e=p;n=np.cross(e[:,1]-e[:,0],e[:,2]-e[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;N=np.where(I[...,None]>=0,n[np.maximum(I,0)],0);return P,I,N
if __name__=='__main__':
 from scipy import ndimage as nd
 a,l,lo,hi,n=build('e2d.glb',verbose=False)
 for mat,f in(('01___Default','e2d_img0.jpeg'),('02___Default','e2d_img3.jpeg')):
  P,I,N=raster(a,mat,2048);c=np.asarray(Image.open(f).convert('RGB').resize((2048,2048),Image.BILINEAR)).astype(int);cov=I>=0;print('covered',cov.mean().round(2))
  blue=cov&(c[...,2]>c[...,0]+25)&(c[...,0]<60);dark=cov&(c.max(2)<75)&~blue;red=cov&(c[...,0]>110)&(c[...,1]<60)
  for nm,m,it in(('blue',blue,6),('dark',dark,5),('red',red,4)):
   lb,k=nd.label(nd.binary_dilation(m,iterations=it));sz=nd.sum(m,lb,range(1,k+1))
   for j in np.argsort(-sz)[:26 if nm!='red' else 14]:
    q=m&(lb==j+1);p=P[q];print(mat[:2],nm,int(sz[j]),p.min(0).round(2),p.max(0).round(2),'n',N[q].mean(0).round(1),'rgb',c[q].mean(0).astype(int))
