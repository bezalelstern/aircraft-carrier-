from solve import *
z=np.load('plan.npz'); G=np.linspace(0,1,13); PH=np.interp(G,np.linspace(0,1,61),z['phi']); Rs=np.array([rot(U,TH*g) for g in G]); F=np.array([R@rot(D0,x) for R,x in zip(Rs,PH)])
S2e=K+arm_R(0)@(S2-K); Ae=K+arm_R(0)@(A-K); pt=np.linspace(0,1,11)[:,None]
def segs(p,q,f): a=p+(q-p)*pt; return T+np.einsum('gij,kj->gki',f,a-T)
qk=T+D0*((z['Q']-T)@D0)
OB=[(segs(T,T+D0*.50,Rs),.135),(segs(T+D0*.74,K,F),.14),(segs(S1,S2e,F),.115),(segs(T+D0*.40,S1,F),.085),(segs(K,Ae,F),.14),(segs(qk,z['Q'],F),.07)]
iw=unit(-YA+D0*az); fw=unit(np.cross(iw,D0)); fw=fw if fw[0]>0 else -fw
PLK=z['P']+(OB[5][0][:,-1]-z['P'])[:,None]*pt[None]
def ev(p):
    a_,s,bx,by,bz,f,ps=p
    if not(.46<s<.80 and .05<bx<.77 and .30<by<.62 and 1.26<bz<1.43 and .36<f<.64): return -9,None
    W=T+D0*s+(iw*np.cos(a_)+fw*np.sin(a_))*.17; B=V(bx,by,bz); Wt=T+np.einsum('gij,j->gi',Rs,W-T); v=Wt-B; d=norm(v,axis=1); pen=0
    pen+=max(0,d[1:].max()-d[0]*.9995)*20+max(0,.16-d.min())*5+max(0,d[0]-.95)*5
    yc=W[1]+(B[1]-W[1])*(1.08-W[2])/(B[2]-W[2]); pen+=max(0,.44-yc)*3
    L=max(d[0],d.max())*1.0006; L1,L2=L*f,L*(1-f)
    if abs(L1-L2)>=d.min()-.02: return -9,None
    h=V(np.cos(ps),0,np.sin(ps)); e=v/d[:,None]; pr=h-e*(e@h)[:,None]; n=norm(pr,axis=1); pen+=max(0,.2-n.min())
    a1=(d*d+L1*L1-L2*L2)/(2*d); E=B+e*a1[:,None]+pr/n[:,None]*np.sqrt(np.maximum(L1*L1-a1*a1,0))[:,None]; pen+=max(0,1.21-E[-1,2])*3+max(0,.15-E[:,1].min())
    w_=E+(Wt-E)*.84; X=np.concatenate([B+(E-B)[:,None,:]*pt[None],E[:,None]+(w_-E)[:,None,:]*pt[None]],1)
    w0=T+D0*s; cv=np.einsum('gij,kj->gki',Rs,(w0+(W-w0)*np.linspace(.45,1.1,5)[:,None])-T)+T
    c=[norm(X[:,:,None]-o[:,None],axis=3).min()-r for o,r in OB[:5]]+[norm(X[:,:,None]-PLK[:,None],axis=3).min()-.045,norm(PLK[:,:,None]-cv[:,None],axis=3).min()-.05]
    return min(c)-pen*.2,(B,W,f,h,E[-1],np.round(c,3))
rng=np.random.default_rng(7); pool=[]
lo=np.array([-1.6,.5,.10,.34,1.27,.42,0]); hi=np.array([1.9,.76,.76,.60,1.42,.60,2*np.pi])
for it in range(25000):
    p=rng.uniform(lo,hi); m,_=ev(p); pool.append((m,p))
pool.sort(key=lambda q:-q[0]); out=[]
for m,p in pool[:14]:
    sg=1.
    for k in range(1100):
        q=p+rng.normal(0,1,7)*np.array([.12,.02,.04,.03,.02,.02,.2])*sg; m2,_=ev(q)
        if m2>m: m,p=m2,q
        elif k%70==69: sg*=.75
    out.append((m,p))
out.sort(key=lambda q:-q[0])
for m,p in out[:4]: _,r=ev(p); print(round(m,4),[np.round(x,3) for x in r])
B,W,f,h=ev(out[0][1])[1][:4]; np.savez('brace.npz',B=B,W=W,f=f,h=h)
