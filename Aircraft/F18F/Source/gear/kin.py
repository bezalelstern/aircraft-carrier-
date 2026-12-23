"""F/A-18F landing gear kinematics, fitted to the calibrated airframe. Metres, +X forward, +Y port, +Z up, parked ground Z=0."""
import numpy as np
from numpy.linalg import norm
V=lambda *a: np.array(a,float)
unit=lambda v: v/norm(v)
def rot(axis,a):
    x,y,z=unit(axis); c,s=np.cos(a),np.sin(a); C=1-c
    return np.array([[c+x*x*C,x*y*C-z*s,x*z*C+y*s],[y*x*C+z*s,c+y*y*C,y*z*C-x*s],[z*x*C-y*s,z*y*C+x*s,c+z*z*C]])
def basis(d,n):
    d=unit(d); n=unit(n-d*np.dot(n,d)); return np.column_stack([d,n,np.cross(d,n)])
def aim(d0,n0,d1,n1): return basis(d1,n1)@basis(d0,n0).T
def quat(R):
    q=np.empty(4); t=np.trace(R)
    if t>0: s=np.sqrt(t+1)*2; q[:]=[s/4,(R[2,1]-R[1,2])/s,(R[0,2]-R[2,0])/s,(R[1,0]-R[0,1])/s]
    else:
        i=int(np.argmax(np.diag(R))); j,k=(i+1)%3,(i+2)%3
        s=np.sqrt(1+R[i,i]-R[j,j]-R[k,k])*2
        q[0]=(R[k,j]-R[j,k])/s; q[1+i]=s/4; q[1+j]=(R[j,i]+R[i,j])/s; q[1+k]=(R[k,i]+R[i,k])/s
    return q/norm(q)
def smooth(qs):
    for i in range(1,len(qs)):
        if np.dot(qs[i],qs[i-1])<0: qs[i]=-qs[i]
    return qs
YA=V(0,1,0)
A=V(0,1.350,.345); WHEEL_Y=1.605        # parked axle, measured
K=V(.60,1.090,.459)                      # knee
T=V(.755,.900,1.330)                      # trunnion
_e=np.arctan2(.509,.338)-np.arctan2(.114,.60)       # arm swing, parked to extended
STATIC=.80; EXT=_e; CMP=np.radians(-3)
def arm_angle(c): return np.interp(c,[0,STATIC,1],[EXT,0,CMP])
def arm_R(c): return rot(YA,-arm_angle(c))
S1=V(.47,1.015,1.005)
S2=K+arm_R(0).T@(V(.275,1.150,.335)-K)              # modelled in the extended pose, stored parked
D0=unit(K-T); az=D0@YA
import os,json
HERE=os.path.dirname(os.path.abspath(__file__))
CFG=dict(yaw=0.,pitch=0.)
if os.path.exists(os.path.join(HERE,'stow.json')): CFG=json.load(open(os.path.join(HERE,'stow.json')))
def stow(yaw,pitch):
    d=V(-np.cos(pitch)*np.cos(yaw),np.cos(pitch)*np.sin(yaw),np.sin(pitch))
    up=unit(V(0,0,1)-d*d[2]); a=az*d+np.sqrt(1-az*az)*up       # axle as near vertical as the leg splay allows
    return d,a
D1,A1=stow(CFG['yaw'],CFG['pitch'])
RT=basis(D1,A1)@basis(D0,YA).T
b_=unit(D0-D1); e1=unit(np.cross(b_,V(0,0,1))); e2=np.cross(b_,e1)
U=max((np.cos(t)*e1+np.sin(t)*e2 for t in np.linspace(0,2*np.pi,1441)),key=lambda u:u@YA)
def th_total():
    p0=D0-U*(U@D0); p1=D1-U*(U@D1); return np.arctan2(U@np.cross(p0,p1),p0@p1)
TH=th_total(); R1=rot(U,TH); Tw=R1.T@RT
_p=unit(YA-D0*az); PHI=np.arctan2(D0@np.cross(_p,Tw@_p),(Tw@_p)@_p)
def env(yaw,pitch):
    d,a=stow(yaw,pitch); R=basis(d,a)@basis(D0,YA).T; f=lambda p:T+R@(p-T); E=lambda p:K+arm_R(0)@(p-K)
    w=f(E(V(0,WHEEL_Y,A[2]))); ax=a; r=.406; hw=.146
    ext=r*np.sqrt(1-ax**2)+hw*abs(ax); return f(K),f(E(A)),w,w-ext,w+ext
if __name__=='__main__':
    print('arm swing',np.degrees(EXT),'ext axle',(K+arm_R(0)@(A-K)).round(3),'shock',[round(norm(K+arm_R(c)@(S2-K)-S1),3) for c in(0,STATIC,1)],'S2',S2.round(3))
    for y in(-4,0,4,8,12):
        for p in(-6,-3,0,3): k,ax,w,lo,hi=env(np.radians(y),np.radians(p)); print(y,p,'knee',k.round(2),'arm end',ax.round(2),'wheel',w.round(2),'lo',lo.round(2),'hi',hi.round(2))
    print('theta',np.degrees(TH),'phi',np.degrees(PHI),'U',U.round(3))
