"""Solve the cameras of the two VFA-213 photos from landmarks on the airframe (metres, model axes)."""
import numpy as np
from scipy.optimize import least_squares
from scipy.spatial.transform import Rotation as Ro
c=(670.5,447.5)
def proj(x,X):
    Y=np.atleast_2d(X)@Ro.from_rotvec(x[:3]).as_matrix().T+x[3:6]; return np.c_[c[0]+np.exp(x[6])*Y[:,0]/Y[:,2],c[1]+np.exp(x[6])*Y[:,1]/Y[:,2]]
def fit(X,uv,w,starts):
    best=None
    for pos,look,f in starts:
        z=np.array(look,float)-pos; z/=np.linalg.norm(z); x_=np.cross(z,[0,0,1.]); x_/=np.linalg.norm(x_); y=np.cross(z,x_); R=np.array([x_,y,z])
        r=least_squares(lambda q:((proj(q,X)-uv)*w[:,None]).ravel(),np.r_[Ro.from_matrix(R).as_rotvec(),-R@np.array(pos,float),np.log(f)],loss='soft_l1',f_scale=2,max_nfev=5000)
        if best is None or r.cost<best.cost: best=r
    return best.x
def cam(x): R=Ro.from_rotvec(x[:3]).as_matrix(); return -R.T@x[3:6],R
def ray(x,uv): o,R=cam(x); f=np.exp(x[6]); d=R.T@np.array([(uv[0]-c[0])/f,(uv[1]-c[1])/f,1]); return o,d/np.linalg.norm(d)
NT=(11.369,0,1.496); A=(.49,0,3.324)
S=dict(stbd=([(NT,(1267,462),1),((-4.47,-1.83,4.985),(297,274),1),((-3.48,-1.845,4.955),(352,271),1),((-4.47,1.83,4.985),(406,307),1),((-3.48,1.845,4.955),(453,304),1),(A,(597,367),1),((6.93,0,3.118),(972,366),1),((5.59,0,3.415),(885,348),1),((-6.9,-3.3,2.0),(137,431),.2)],
             [((3,-35,3),(2,0,2),2500),((5,-20,3),(2,0,2),1500),((3,-60,4),(2,0,2),4500)]),
       port=([(NT,(21,676),1),((-4.47,1.83,4.985),(1186,128),1),((-3.48,1.845,4.955),(1128,139),1),((-4.47,-1.83,4.985),(898,111),1),((-3.48,-1.845,4.955),(832,120),1),(A,(762,329),1)],
             [((20,15,8),(2,0,2),2500),((30,25,12),(2,0,2),4000),((14,10,6),(2,0,2),1500)]))
if __name__=='__main__':
    for k,(L,st) in S.items():
        X=np.array([l[0] for l in L],float); uv=np.array([l[1] for l in L],float); w=np.array([l[2] for l in L],float); x=fit(X,uv,w,st); np.save(k+'.npy',x); e=proj(x,X)-uv; print(k,'camera',cam(x)[0].round(2),'f',np.exp(x[6]).round(),'rms',np.sqrt((e[w>=1]**2).sum(1).mean()).round(2)); print(e.round(1).tolist())
