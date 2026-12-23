import numpy as np, sys
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Ro
P=np.load('verts.npz'); A=P['airframe']; C=P['canopy']
t=A[(A[:,2]>2.96)&(A[:,1]<0)]; FR=t[t[:,0].argmin()]; FF=t[t[:,0].argmax()]
m=lambda p:np.array([p[0],-p[1],p[2]])
s=A[(A[:,0]<-6)&(A[:,1]<-3)]; ST=s[s[:,0].argmin()]
fb=A[(A[:,2]>.55)&(A[:,2]<.72)&(A[:,1]<-.9)&(A[:,1]>-1.3)&(A[:,0]<.2)&(A[:,0]>-1.2)]
an=A[(A[:,2]>1.3)&(abs(A[:,1])<.05)&(A[:,0]<3)&(A[:,0]>-3)].mean(0)
print('fin',FR.round(2),FF.round(2),'stab',ST.round(2),'finbase',np.unique(fb.round(2),axis=0)[-6:].tolist())
NT=np.array([11.72,0,-.485]); CF=np.array([8.38,0,.63]); CR=np.array([4.05,0,1.262])
def proj(x,X,c):
    R=Ro.from_rotvec(x[:3]).as_matrix(); Y=X@R.T+x[3:6]; return np.c_[c[0]+np.exp(x[6])*Y[:,0]/Y[:,2],c[1]+np.exp(x[6])*Y[:,1]/Y[:,2]]
def fit(X,uv,w,c,cams,s=None):
    best=None
    for pos,look,f in cams:
        z=np.array(look,float)-pos; d0=np.linalg.norm(z); z/=d0; x_=np.cross(z,[0,0,1.]); x_/=np.linalg.norm(x_); y=np.cross(z,x_); R=np.array([x_,y,z])
        x0=np.r_[Ro.from_matrix(R).as_rotvec(),-R@np.array(pos,float),np.log(f)]
        r=least_squares(lambda q:((proj(q,X,c)-uv)*w[:,None]).ravel(),x0,loss='soft_l1',f_scale=2,max_nfev=4000)
        if best is None or r.cost<best.cost: best=r
    return best.x
def cam(x): R=Ro.from_rotvec(x[:3]).as_matrix(); return -R.T@x[3:6],R
def ray(x,uv,c):
    o,R=cam(x); d=R.T@np.array([(uv[0]-c[0])/np.exp(x[6]),(uv[1]-c[1])/np.exp(x[6]),1]); return o,d/np.linalg.norm(d)
def at_y(x,uv,c,y): o,d=ray(x,uv,c); return o+d*((y-o[1])/d[1])
if __name__=='__main__':
    FB=fb[fb[:,0].argmax()]
    L=[('nose',NT,(1296,566),1),('fin rear',FR,(187,327.5),1),('fin front',FF,(269,328),1),('far fin front',m(FF),(322,342),1),('fin base',np.array([-.79,-1.1,.63]),(419,488.5),1),('antenna',an,(555.5,445.5),1),('canopy front',CF,(1069,491),1),('canopy rear',CR,(772,448),.7),('stab tip',ST,(28,532),.5)]
    X=np.array([l[1] for l in L]); uv=np.array([l[2] for l in L],float); w=np.array([l[3] for l in L]); c=(669.5,448.5)
    x=fit(X,uv,w,c,[((2,-60,0),(2,0,0),4000),((5,-40,0),(2,0,0),2500),((8,-30,0),(2,0,0),2000)])
    for l,r in zip(L,proj(x,X,c)-uv): print(f'{l[0]:14}',r.round(1))
    print('camera',cam(x)[0].round(2),'f',round(np.exp(x[6])))
    np.save('side.npy',x)
    for n,u,y in(('main axle stbd',(502,645),-1.72),('main bottom stbd',(502,669),-1.605),('nose axle',(912,652.5),-.30),('nose bottom',(912,669.5),-.215),('port main ctr',(537,643),1.605)): print(n,at_y(x,u,c,y).round(3))
