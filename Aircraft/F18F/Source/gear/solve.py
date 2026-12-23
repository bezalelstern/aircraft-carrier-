from kin import *
from scipy.optimize import brentq, minimize
N=61; ths=np.linspace(0,TH,N)
Rth=[rot(U,t) for t in ths]
perp=unit(YA-D0*(YA@D0)); perp2=np.cross(D0,perp)
L=norm(K-T)
def Qp(s,r,a): return T+D0*s+r*(np.cos(a)*perp+np.sin(a)*perp2)
def twist_curve(P,q,phi_end=None):
    """phi(theta) from constant link length"""
    l0=norm(q-P); out=[0.]; ph=0.
    g=np.radians(np.arange(-14,14.01,1.))
    for R in Rth[1:]:
        f=lambda p: norm(T+R@(rot(D0,p)@(q-T))-P)-l0
        v=[f(ph+x) for x in g]; best=None
        for i in range(len(g)-1):
            if v[i]*v[i+1]<=0:
                x=brentq(f,ph+g[i],ph+g[i+1]); 
                if best is None or abs(x-ph)<abs(best-ph): best=x
        if best is None: return None
        ph=best; out.append(ph)
    return np.array(out)
rng=np.random.default_rng(3); good=[]
if __name__=='__main__':
    for it in range(9000):
        P=T+np.array([rng.uniform(-.02,.11),rng.uniform(-.16,.14),rng.uniform(-.06,.10)])
        q=Qp(rng.uniform(.66,.84),rng.uniform(.13,.21),rng.uniform(0,2*np.pi))
        # quick end test
        e=norm(T+Rth[-1]@(rot(D0,PHI)@(q-T))-P)-norm(q-P)
        if abs(e)>.03: continue
        c=twist_curve(P,q)
        if c is None: continue
        err=abs(c[-1]-PHI); mono=np.max(np.abs(np.diff(c)))
        if err<np.radians(16): good.append((err+0.5*mono,P,q,c))
    good.sort(key=lambda g:g[0]); print(len(good))
    for g in good[:3]: print(np.degrees(g[0]),g[1]-T,g[2]-T,np.degrees(g[3][::10]).round(1))
    def cost(x):
        c=twist_curve(x[:3],x[3:]); 
        if c is None: return 9.
        return abs(c[-1]-PHI)*5+np.max(np.abs(np.diff(c)))
    b=None
    for g in good[:6]:
        r=minimize(cost,np.r_[g[1],g[2]],method='Nelder-Mead',options=dict(maxiter=260,xatol=1e-5,fatol=1e-6))
        if b is None or r.fun<b.fun: b=r
    P,q=b.x[:3],b.x[3:]; c=twist_curve(P,q)
    print('best',b.fun,P-T,q-T,'end',np.degrees(c[-1]-PHI),np.degrees(c[::6]).round(1),'len',norm(P-q))
    np.savez('plan.npz',P=P,Q=q,phi=c)
