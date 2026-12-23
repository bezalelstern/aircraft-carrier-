import sys,json
import kin; from kin import *
from scipy.optimize import brentq
def setup(yaw,pitch):
    global RT,U,TH,PHI,Rg,TT
    d,a=stow(yaw,pitch); RT=basis(d,a)@basis(D0,YA).T; b_=unit(D0-d); e1=unit(np.cross(b_,V(0,0,1))); e2=np.cross(b_,e1)
    U=max((np.cos(t)*e1+np.sin(t)*e2 for t in np.linspace(0,2*np.pi,1441)),key=lambda u:u@YA)
    p0=D0-U*(U@D0); p1=d-U*(U@d); TH=np.arctan2(U@np.cross(p0,p1),p0@p1); Tw=rot(U,TH).T@RT; _p=unit(YA-D0*az); PHI=np.arctan2(D0@np.cross(_p,Tw@_p),(Tw@_p)@_p)
    TT=np.linspace(0,TH,25); Rg=np.array([rot(U,t) for t in TT])
yaw,pitch=np.radians(float(sys.argv[1])),np.radians(float(sys.argv[2])); setup(yaw,pitch); print('TH',np.degrees(TH),'PHI',np.degrees(PHI))
ph=np.radians(np.arange(12,-125,-1.)); Rp=np.array([rot(D0,p) for p in ph])
E=lambda p:K+arm_R(0)@(p-K); wc=E(V(0,WHEEL_Y,A[2])); an=np.linspace(0,2*np.pi,20,endpoint=False)
WP=np.array([wc+V(r*np.cos(t),y,r*np.sin(t)) for r in(.40,.22) for y in(-.142,.142) for t in an]); KP=np.array([K+V(.09*np.cos(t),y,.09*np.sin(t)) for y in(-.14,.14) for t in an[::3]]+[E(V(.0,1.35,.345))+V(.09*np.cos(t),0,.09*np.sin(t)) for t in an[::3]]); AP=np.r_[WP,KP]
def reg(p,c):
    x,y,z=p[...,0],p[...,1],p[...,2]; m=c
    return (x<-.285+m)&(x>-1.32)&(y>1.03+.45*(1.07-z)-m)&(y<1.25)&(z>.555-m)&(z<1.10) | (x>-1.25)&(x<.86)&(y>1.05-m)&(y<1.4)&(z>1.05-m)&(z<1.9) | (x>-.43)&(x<1.)&(y>0)&(y<.293+.15*x-.35*(1.1-z)+.03+m)&(z>.38)&(z<1.10) | (y<.16+m)&(z>1.15) | (x<-1.275+m)&(z>1.10)
# clearance table over theta, phi
CT=np.zeros((25,len(ph)))
for i,R in enumerate(Rg):
    for j,Q_ in enumerate(Rp): CT[i,j]=reg(T+(AP-T)@(R@Q_).T,.008).sum()
_f=T+(AP-T)@(Rg[-1]@rot(D0,PHI)).T; _b=reg(_f,.012); print('final violations',_b[:80].sum(),_b[80:].sum(),_f[_b].round(2).tolist()[:8],'wheel',_f[:80].min(0).round(2),_f[:80].max(0).round(2))
print('free twist window by theta (deg)')
for i in range(0,25,2):
    ok=ph[CT[i]==0]; print(round(np.degrees(TT[i])),(round(np.degrees(ok.min())),round(np.degrees(ok.max()))) if len(ok) else 'none',end='; ')
print()
rng=np.random.default_rng(int(sys.argv[3]) if len(sys.argv)>3 else 1); perp=unit(YA-D0*az); perp2=np.cross(D0,perp); best=[]
def curve(P,q):
    l0=norm(q-P); v=np.einsum('jab,b->ja',Rp,q-T); w=T+np.einsum('iab,jb->ija',Rg,v); f=norm(w-P,axis=2)-l0; out=[0.]; cur=12.
    for i in range(1,25):
        s=np.where(f[i,:-1]*f[i,1:]<=0)[0]
        if not len(s): return None
        z=s-f[i,s]/(f[i,s+1]-f[i,s]+1e-12); k=np.argmin(abs(z-cur))
        if abs(z[k]-cur)>16: return None
        cur=z[k]; out.append(np.radians(12-cur))
    return np.array(out)
def score(P,q):
    c=curve(P,q)
    if c is None: return None
    ix=np.clip(12-np.degrees(c),0,len(ph)-1).round().astype(int); clash=CT[np.arange(25),ix].sum()
    return linkpen(P,q,c)+clash+abs(np.degrees(c[-1]-PHI))*4+max(0,np.degrees(np.abs(np.diff(c)).max())-9)*1.5,c,clash
S2e=E(S2); lt=np.linspace(.04,.96,9)[:,None]; tt=np.linspace(0,1,9)[:,None]
def linkpen(P,q,c):
    F=np.einsum('iab,ibc->iac',Rg[::3],np.array([rot(D0,x) for x in c[::3]])); Q_=T+np.einsum('iab,b->ia',F,q-T); L=P+(Q_-P)[:,None]*lt[None]
    pen=0
    for a,b,r in((T,T+D0*.86,.117),(S1,S2e,.092),(T+D0*.42,S1,.062)):
        o=T+np.einsum('iab,kb->ika',F,a+(b-a)*tt-T); d=norm(L[:,:,None]-o[:,None],axis=3).min(); pen+=max(0,r-d)*600
    return pen
def samp():
    P=T+np.array([rng.uniform(-.15,.05),rng.uniform(-.20,.20),rng.uniform(-.08,.10)]); a=rng.uniform(0,2*np.pi); r=rng.uniform(.12,.22); q=T+D0*rng.uniform(.62,.86)+r*(np.cos(a)*perp+np.sin(a)*perp2); return P,q
for it in range(40000):
    P,q=samp()
    if q[0]>.80: continue
    e=norm(T+Rg[-1]@(rot(D0,PHI)@(q-T))-P)-norm(q-P)
    if abs(e)>.05: continue
    s=score(P,q)
    if s: best.append((s[0],P,q))
best.sort(key=lambda b:b[0]); print(len(best),[round(b[0],1) for b in best[:5]])
res=[]
for b in best[:12]:
    cur=b; sg=.02
    for k in range(900):
        P=cur[1]+rng.normal(0,sg,3); q=cur[2]+rng.normal(0,sg,3)
        if abs(P-T).max()>.21 or P[0]>T[0]+.05 or q[0]>.80 or norm((q-T)-D0*((q-T)@D0))<.11 or norm((q-T)-D0*((q-T)@D0))>.23 or not .60<(q-T)@D0<.88: continue
        s=score(P,q)
        if s and s[0]<cur[0]: cur=(s[0],P,q)
        elif k%60==59: sg=max(sg*.75,.0008)
    res.append(cur)
res.sort(key=lambda b:b[0]); 
for r in res[:3]: s=score(r[1],r[2]); print(round(r[0],2),'clash',s[2],'P-T',(r[1]-T).round(3),'Q-T',(r[2]-T).round(3),np.degrees(s[1][::3]).round(0))
r=res[0]; c=score(r[1],r[2])[1]
json.dump(dict(cost=float(r[0]),clash=float(score(r[1],r[2])[2]),P=r[1].tolist(),Q=r[2].tolist(),yaw=yaw,pitch=pitch),open(f'cand_{sys.argv[1]}_{sys.argv[2]}.json','w'))
