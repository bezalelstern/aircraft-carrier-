"""Afterburner section seen through the nozzle: liner, flame holder, turbine and tail cone, plus the convergent flaps.
The count of gutters, blades and liner rings is an estimate. Metres, port engine; build.py mirrors it. Used by build.py."""
import math,numpy as np
AXIS=lambda x: np.array([.490+.035*np.clip((x+5.40)/1.10,0,1),2.110])     # the duct drifts outboard toward the turbine
class Part:
    def __init__(s): s.v,s.f,s.m=[],[],[]
    def grid(s,P,mat,closed=True):                        # P: rows x columns x 3
        P=np.asarray(P,float); r,c=P.shape[:2]; b=len(s.v); s.v+=P.reshape(-1,3).tolist()
        for i in range(r-1):
            for j in range(c if closed else c-1): k=(j+1)%c; s.f.append((b+i*c+j,b+i*c+k,b+i*c+c+k,b+i*c+c+j)); s.m.append(mat)
    def ring(s,prof,mat,n=48,wave=0,waves=24):             # surface of revolution from (x, radius)
        R=[]
        for x,r in prof:
            a=np.arange(n)*2*math.pi/n; q=r+wave*np.cos(a*waves); cy,cz=AXIS(x); R.append(np.column_stack([np.full(n,x),cy+q*np.cos(a),cz+q*np.sin(a)]))
        s.grid(np.array(R),mat)
    def bar(s,p,q,w,d,mat,vee=True):                       # V-gutter from p to q, open side downstream (-X)
        p,q=np.array(p,float),np.array(q,float); u=q-p; u/=np.linalg.norm(u); t=np.cross(u,[1,0,0]); t/=np.linalg.norm(t); e=np.array([1.,0,0])
        prof=[-t*w/2-e*d,e*0,t*w/2-e*d,t*w*.28-e*d*.8,-e*d*.35,-t*w*.28-e*d*.8]; s.grid([[p+o for o in prof],[q+o for o in prof]],mat)
def port():
    L,F,T=0,1,2; s=Part(); X0,X1=-5.12,-4.10
    prof=[]                                                # liner with shallow rings, each ring steps like overlapping cooling bands
    n=9
    for i in range(n):
        a=X0+(X1-X0)*i/n; b=X0+(X1-X0)*(i+1)/n; prof+=[(a,.366),(b-.012,.352),(b-.002,.351)]
    s.ring(prof,L,n=48,wave=.0022)
    pol=lambda x,r,a: (x,AXIS(x)[0]+r*math.cos(a),AXIS(x)[1]+r*math.sin(a))
    x=-4.52                                                # radial flame holder with one ring
    s.ring([(x-.052,.158),(x,.176),(x-.052,.194),(x-.040,.186),(x-.018,.176),(x-.040,.166),(x-.052,.158)],F,n=48)
    for k in range(12): a=(k+.5)*math.pi/6; s.bar(pol(x+.004,.186,a),pol(x+.05,.345,a),.046,.055,F)
    for k in range(6): a=k*math.pi/3; s.bar(pol(x+.004,.168,a),pol(x+.045,.075,a),.036,.045,F)
    s.ring([(-4.60,.004),(-4.57,.030),(-4.46,.066),(-4.30,.112),(-4.14,.142),(-4.09,.146)],T,n=32)       # tail cone
    for k in range(40):                                    # last turbine stage
        a=k*math.pi/20; b=a+.09; s.grid([[pol(-4.10,.14,a),pol(-4.165,.14,b)],[pol(-4.10,.352,a),pol(-4.175,.352,b)]],T,closed=False)
    s.ring([(-4.085,.02),(-4.085,.37)],T,n=32)
    return np.array(s.v),s.f,s.m
def convergent():                                          # 24 flaps from the liner to the throat; the second row moves with the nozzle
    R=[]
    for x,r in((-5.11,.362),(-5.25,.334),(-5.385,.296)):
        a=np.arange(48)*math.pi/24+math.pi/48; q=r+np.where(np.arange(48)%2,.0035,0); cy,cz=AXIS(x); R.append(np.column_stack([np.full(48,x),cy+q*np.cos(a),cz+q*np.sin(a)]))
    s=Part(); s.grid(np.array(R),0); return np.array(s.v),s.f
def shift(kind,x,open_):
    """Change of radius at station x. kind: outer flaps, inner flaps or convergent flaps. Estimated from the usual throat area range of this engine class."""
    if kind=='conv': t=np.clip((-5.11-x)/.27,0,1); return (.036 if open_ else -.060)*t
    t=np.clip((-5.385-x)/.61,0,1)
    if kind=='outer': return (.062 if open_ else -.075)*t
    return (.036+.040*t) if open_ else (-.060-.006*t)
