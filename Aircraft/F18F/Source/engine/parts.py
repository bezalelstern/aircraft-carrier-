"""Inside of the engine, both ends. Intake: white duct, guide vanes, spinner and first fan stage. Exhaust: the G06 section with fewer sides for the parked versions.
Number of vanes and blades is an estimate. Metres, port engine, mirrored for starboard."""
import sys,os,math,numpy as np;sys.path.insert(0,os.path.join(os.path.dirname(os.path.abspath(__file__)),'../lights'))
from exhaust import Part,AXIS
from mathutils import Vector
C=np.array([.705,1.89]);R=.272;XF=.40
def sections(T,xs,n):
    """duct outline by rays from its middle. The base model has a skewed four-sided duct that ends in a black wall at x 0.2"""
    cen=lambda x:(np.interp(x,[.4,.6,1.,1.6,2.],[.705,.721,.751,.803,.834]),np.interp(x,[.4,.6,1.,1.6,2.],[1.89,1.852,1.772,1.663,1.60]));out=[]
    for i,x in enumerate(xs):
        c=np.array(cen(x));L=[]
        for a in np.arange(n)*2*math.pi/n:
            h=T.ray_cast(Vector((x,*c)),Vector((0,math.cos(a),math.sin(a))),.8);r=(h[3] if h[0] else .28)*(.996 if i==0 else .97);L.append((c[0]+r*math.cos(a),c[1]+r*math.sin(a)))
        out.append(np.array(L))
    return out
def intake(T,lod=0):
    DUCT,FAN,DARK,SPIN=0,1,2,3;n=(48,36,20,12)[lod];xs=[1.55,1.25,1.0,.80,.62,.50,XF+.03] if lod<2 else [1.5,.95,.62,XF+.03];s=Part();S=sections(T,xs,n);a=np.arange(n)*2*math.pi/n;circ=np.column_stack([C[0]+R*np.cos(a),C[1]+R*np.sin(a)]);rows=[]
    for x,q in zip(xs,S):w=np.clip((1.15-x)/(1.15-XF-.03),0,1);w=w*w*(3-2*w);q=q*(1-w)+circ*w;rows.append(np.column_stack([np.full(n,x),q]))
    s.grid(np.array(rows),DUCT);pol=lambda x,r,t:(x,C[0]+r*math.cos(t),C[1]+r*math.sin(t))
    ring=lambda prof,m,k:s.grid(np.array([[pol(x,r,t) for t in np.arange(k)*2*math.pi/k] for x,r in prof]),m)
    ring([(XF+.03,R),(XF-.10,R)],FAN,n)
    ring([(XF+.10,.003),(XF+.085,.030),(XF+.03,.066),(XF-.03,.084),(XF-.09,.086)],SPIN,(28,20,12,8)[lod])
    k=(18,18,14,9)[lod]
    for i in range(k):
        t=i*2*math.pi/k;tw=.10 if lod<3 else .16
        s.grid([[pol(XF,.075,t),pol(XF-.055,.075,t+tw*1.6)],[pol(XF,R*.985,t),pol(XF-.055,R*.985,t+tw*.7)]],FAN,closed=False)
    if lod<2:
        for i in range(28):
            t=(i+.5)*2*math.pi/28;s.grid([[pol(XF-.062,.085,t),pol(XF-.085,.085,t-.16)],[pol(XF-.062,.18,t),pol(XF-.090,.18,t-.13)],[pol(XF-.066,R*.98,t),pol(XF-.085,R*.98,t-.16)]],FAN,closed=False)
        s.grid([[pol(XF+.060,.045,t) if 0 else pol(XF+.052,.052,t) for t in np.linspace(0,2.2,9)],[pol(XF+.036,.064,t) for t in np.linspace(0,2.2,9)]],DUCT,closed=False)      # white mark on the spinner
        V=np.array(s.v);V[-18:,0]+=.004;s.v=V.tolist()
    ring([(XF-.095,.02),(XF-.095,R)],DARK,(28,20,12,9)[lod]);return np.array(s.v),s.f,s.m,('Duct','Fan','FanDark','Spinner')
def intake_wear(P):return np.clip(np.interp(P[:,0],[XF-.1,XF-.06,XF,XF+.1,.9,1.5],[.16,.30,.52,.55,.60,.70]),0,1)
def exhaust(lod):
    """same stations as lights/exhaust.py, with fewer sides"""
    L,F,T=0,1,2;s=Part();n=24 if lod==2 else 14;pol=lambda x,r,a:(x,AXIS(x)[0]+r*math.cos(a),AXIS(x)[1]+r*math.sin(a))
    s.ring([(-5.40,.300),(-5.12,.360),(-4.80,.355),(-4.10,.352)],L,n=n);x=-4.52;s.ring([(x-.05,.150),(x-.05,.200)],F,n=n)
    for i in range(12):
        a=(i+.5)*math.pi/6;d=.07;s.grid([[pol(x-.05,.19,a-d*1.4),pol(x-.05,.19,a+d*1.4)],[pol(x-.01,.348,a-d*.8),pol(x-.01,.348,a+d*.8)]],F,closed=False)
    s.ring([(-4.60,.004),(-4.46,.066),(-4.12,.142)],T,n=n//2);k=20 if lod==2 else 10
    for i in range(k):a=i*2*math.pi/k;s.grid([[pol(-4.14,.14,a),pol(-4.14,.14,a+.6*2*math.pi/k)],[pol(-4.14,.352,a),pol(-4.14,.352,a+.6*2*math.pi/k)]],F if 0 else T,closed=False)
    s.ring([(-4.10,.02),(-4.10,.37)],3,n=n);return np.array(s.v),s.f,s.m,('F18_Liner','F18_Flameholder','F18_Turbine','FanDark')
def exhaust_wear(P):return np.interp(P[:,0],[-5.4,-5.1,-4.6,-4.2,-4.09],[.62,.60,.50,.42,.20])
def nozzle(lod):
    """12 outer flaps over a dark gap, 24 inner flaps with seals. For the parked versions, where reducing the original tore it apart"""
    s=Part();OUT,IN,SEAL,DARK=0,1,2,3;cy,cz=.49,2.11;pol=lambda x,r,t:(x,cy+r*math.cos(t),cz+r*math.sin(t));st=[(-5.38,.446),(-5.55,.430),(-5.80,.390),(-5.99,.338)] if lod==2 else [(-5.38,.446),(-5.70,.408),(-5.99,.338)];k=4 if lod==2 else 3
    s.grid([[pol(x,r-.012,t) for t in np.arange(24)*math.pi/12] for x,r in((-5.38,.446),(-5.70,.408),(-5.975,.340))],DARK)
    for i in range(12):
        t0=i*math.pi/6+.022;t1=(i+1)*math.pi/6-.022;s.grid([[pol(x,r+.004*(i%2),t) for t in np.linspace(t0,t1,k)] for x,r in st],OUT,closed=False)
        s.grid([[pol(-5.99,.338,t) for t in np.linspace(t0,t1,k)],[pol(-5.985,.312,t) for t in np.linspace(t0,t1,k)]],OUT,closed=False)
    for i in range(24):
        t0=i*math.pi/12;d=math.pi/12
        for a,b,m,h in((t0,t0+d*.62,IN,0.),(t0+d*.62,t0+d,SEAL,-.006)):s.grid([[pol(-5.99,.318+h,a),pol(-5.99,.318+h,b)],[pol(-5.38,.303+h,a),pol(-5.38,.303+h,b)]],m,closed=False)
    return np.array(s.v),s.f,s.m,('Petal','PetalIn','PetalSeal','FanDark')
def nozzle_wear(P):
    t=np.arctan2(P[:,2]-2.11,abs(P[:,1])-.49);r=np.hypot(P[:,2]-2.11,abs(P[:,1])-.49);return np.where(r>.325,.62+.22*np.sin(np.floor(t/(math.pi/6))*2.7)+.10*np.interp(P[:,0],[-6,-5.4],[-1,1]),np.interp(P[:,0],[-6,-5.4],[.85,.5]))
def both(v,f,m):return np.concatenate([v,v*[1,-1,1]]),[list(q) for q in f]+[[x+len(v) for x in q[::-1]] for q in f],list(m)*2
