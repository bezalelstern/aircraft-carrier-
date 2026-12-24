"""Wear and paint helpers that work on the 3D position of every texel, so that streaks and panel lines run over texture seams."""
import sys,ctypes,numpy as np,cv2;from pathlib import Path;from scipy import ndimage as nd
lib=ctypes.CDLL(str(Path(__file__).resolve().parent/'ras.so'))
def raster(v,t,uv,S):
    """position P, normal N and triangle index I of every texel. Triangles that use a single texel, such as lettering, are skipped"""
    e=uv[:,1]-uv[:,0];f=uv[:,2]-uv[:,0];k=np.flatnonzero(abs(e[:,0]*f[:,1]-e[:,1]*f[:,0])*S*S>.05);u=uv[k].astype('f4').copy();p=v[t[k]].astype('f4').copy();P=np.zeros((S,S,3),'f4');I=np.full((S,S),-1,'i4');c=lambda x:x.ctypes.data_as(ctypes.c_void_p);lib.ras(len(k),c(u),c(p),S,c(P),c(I))
    n=np.cross(p[:,1]-p[:,0],p[:,2]-p[:,0]);n/=np.linalg.norm(n,axis=1)[:,None]+1e-12;return P,np.where(I[...,None]>=0,n[np.maximum(I,0)],0).astype('f4'),np.where(I>=0,k[np.maximum(I,0)],-1)
_g=np.random.default_rng(7).random((48,48,48)).astype('f4')
def noise(P,f,o=3,seed=0):
    """smooth noise from 0 to 1. f: waves per metre on each axis"""
    q=[P[...,i]*f[i]+seed*7.3+100 for i in range(3)];r=0;a=1.;w=0
    for _ in range(o):r=r+a*nd.map_coordinates(_g,q,order=1,mode='grid-wrap');w+=a;a*=.5;q=[x*2.03+3.1 for x in q]
    r=r/w;return np.clip((r-.5)*1.9+.5,0,1)
def ss(x,a,b):x=np.clip((x-a)/(b-a),0,1);return x*x*(3-2*x)
def lines(c,at,w,soft):
    """distance to the nearest of the given positions as a line of width w with a soft halo: line, halo"""
    at=np.sort(np.asarray(at,'f4'));i=np.clip(np.searchsorted(at,c),1,len(at)-1);d=np.minimum(abs(c-at[i-1]),abs(c-at[i]));return np.clip(1.4-d/w,0,1),np.exp(-(d/soft)**2)
def mul(c,m,tint=(1,1,1)):
    """darken by m (0 to 1) toward a tint"""
    return c*(1-m[...,None]*(1-np.array(tint,'f4')))
def over(c,m,col):return c*(1-m[...,None])+np.array(col,'f4')*m[...,None]
