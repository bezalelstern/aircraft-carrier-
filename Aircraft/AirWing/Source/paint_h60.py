"""W02 paint of the Seahawks: own texture space for blades, fin and tailplanes, then wear, panel lines and colours from the 3D position. Used by build_h60.py.
Texture coordinates: u 0 to 1 is the old map, u 1 to 2 the new charts beside it. half() turns that into one image of 4096 x 2048.
The colours are invented, not those of a real squadron aircraft."""
from weather import *
from wing_lib import islands,Mesh
NAVY=(24,40,82);GOLD=(212,156,44);RED=(158,26,28);WHITE=(206,208,206);COAL=(38,40,46);YEL=(214,168,34)
class Shelf:
    def __init__(k,rho):k.r=rho;k.x=k.y=8;k.h=0
    def put(k,w,h):
        w=int(np.ceil(w*k.r))+10;h=int(np.ceil(h*k.r))+10
        if k.x+w>2040:k.x=8;k.y+=k.h;k.h=0
        assert k.y+h<2040,'chart space is full';p=(k.x+5,k.y+5);k.x+=w;k.h=max(k.h,h);return p
def chart(m,sel,sh,out=None,rect=None):
    """flat projection of one loose part, one rectangle for each face. out: direction that has to point along +u"""
    P=m.v[m.t[sel]];q=P.reshape(-1,3);c=q.mean(0);e=np.linalg.svd(np.unique((q-c).round(4),axis=0),full_matrices=False)[2]
    if out is not None and e[0]@out<0:e[0]*=-1
    e[2]=np.cross(e[0],e[1]);n=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0])@e[2];uv=np.zeros((len(P),3,2));R=[]
    a=(P-c)@e[0];b=(P-c)@e[1];a0,b0=a.min(),b.min()
    for i,s in enumerate((n>=0,n<0)):
        x,y=rect[i] if rect else sh.put(np.ptp(a),np.ptp(b));R.append((x,y));uv[s]=np.stack([1+(x+(a[s]-a0)*sh.r)/2048,1-(y+(b[s]-b0)*sh.r)/2048],-1)
    m.uv[sel]=uv;return R
def charts(body,blades,hub,kd):
    sh=Shelf(300);r=None
    for b in blades:
        l,lo,hi,n=islands(b,3e-4);s=np.isin(l,np.flatnonzero(n==3128));r=chart(b,s,sh,b.v[np.unique(b.t[s])].mean(0)-hub,r)
    l,lo,hi,n=islands(body,3e-4);flat=np.ptp(body.uv,axis=1).max(1)<1e-6;k=0;C=[]
    for i in np.flatnonzero(np.isin(n,(3780,2576,2392,3920,728))):
        s=l==i
        if flat[s].mean()>.9:chart(body,np.flatnonzero(s),sh);k+=1;C.append(body.v[np.unique(body.t[s])].mean(0))
    print('charts',k,'filled to row',sh.y+sh.h);return np.mean(C,0)
def half(m,A):
    m=Mesh(m.v,m.t,m.uv.copy(),m.m);s=m.m==A;m.uv[s,:,0]*=.5;return m
def paint(kd,dx,body,blades,tailrotor,hub,atl,nrm,orm,A,paintcol):
    """atl, nrm, orm: the old 2048 maps. Returns the three maps at 4096 x 2048"""
    from wing_lib import join
    m=join([body]+blades);m=m.take(m.m==A);uv=m.uv.copy();uv[...,0]*=.5;uv[...,1]=1-(1-uv[...,1])*.5;P,N,I=raster(m.v,m.t,uv,4096);P,N,I=P[:2048],N[:2048],I[:2048];cov=I>=0
    right=np.zeros((2048,2048,3),'f4')+np.array(paintcol,'f4');c=np.concatenate([atl.astype('f4'),right],1);nr=np.concatenate([nrm,np.zeros((2048,2048,3),'u1')+np.array([128,128,255],'u1')],1);om=np.concatenate([orm,np.zeros((2048,2048,3),'u1')+np.array([255,150,0],'u1')],1).astype('f4')
    X=P[...,0]-dx;ay=abs(P[...,1]);z=P[...,2];left=np.zeros_like(cov);left[:1826,:2048]=1;chart_=np.zeros_like(cov);chart_[:,2048:]=1;r=np.hypot(P[...,0]-hub[0],P[...,1]-hub[1]);bl=cov&chart_&(z>2.45)&(r<8.4)&(np.linalg.norm(P-np.array(tailrotor),axis=-1)>1.75);tb=cov&chart_&~bl;skin=cov&(left|chart_)&~bl;lum=c.max(2);gray=skin&(lum>62);G=gray.astype('f4')
    # ---- colours
    c=np.where(bl[...,None],np.array([70,74,78.]),c);rad=np.linalg.norm(P-np.array(hub),axis=-1);c=over(c,bl*np.clip((rad-7.72)/.006,0,1),YEL);c=over(c,bl*np.clip(1-abs(rad-7.52)/.05,0,1),YEL)
    c=over(c,bl*ss(noise(P,(9,9,9),2,1),.72,.95)*.35*(rad>4),(120,122,122))
    main,edge=(NAVY,GOLD) if kd=='S' else (COAL,RED);d=(-5.55-(1.95-z)*1.05)-X;t=(X<-4.9)&skin&~bl&~tb;c=over(c,t*np.clip(d/.006,0,1)*(lum>50),main);c=over(c,t*np.clip((.045-abs(d+.10))/.006,0,1)*(lum>50),edge);c=over(c,t*np.clip((.014-abs(d+.20))/.006,0,1)*(lum>50),edge)
    fin=t&(z>2.05)&(d>0);q=(z-2.05)+(X+7.)*.62      # bars across the fin and the outer thirds of the tailplane
    for a0,col in((.62,edge),(.80,WHITE),(.98,edge)):c=over(c,fin*np.clip((.055-abs(q-a0))/.006,0,1),col)
    st=t&(ay>.35)&(z<1.85)&(abs(N[...,2])>.5);c=over(c,st*np.clip((ay-1.62)/.006,0,1),edge);c=over(c,st*np.clip((.03-abs(ay-1.50))/.006,0,1),WHITE)
    q=np.linalg.norm(P-np.array(tailrotor),axis=-1);c=np.where(tb[...,None],np.array([92,97,102.]),c)      # tail rotor: red and white tips
    for a0,a1,col in((1.42,2.,RED),(1.24,1.42,WHITE),(1.06,1.24,RED)):c=over(c,(tb&(q>a0)&(q<=a1))*1.,col)
    # nose, engine and cabin accents
    side=skin&(abs(N[...,1])>.5)&left;c=over(c,side*np.clip((.035-abs(z-2.02))/.005,0,1)*(X>-4.6)*(X<2.6)*(lum>62),main);c=over(c,side*np.clip((.009-abs(z-1.965))/.004,0,1)*(X>-4.6)*(X<2.6)*(lum>62),edge)
    for x0,x1,z0,z1 in(((.64,2.26,.58,1.90),) if kd=='S' else ()):      # yellow corners on the cabin door
        w=.022;L=.16;in_=(X>x0-w)&(X<x1+w)&(z>z0-w)&(z<z1+w);ex=(np.minimum(abs(X-x0),abs(X-x1))<w);ez=(np.minimum(abs(z-z0),abs(z-z1))<w);cr=(np.minimum(abs(X-x0),abs(X-x1))<L)&(np.minimum(abs(z-z0),abs(z-z1))<L);c=over(c,(side&in_&(ex|ez)&cr&(lum>62))*.9,YEL)
    band=side&(abs(X+4.95-(z-1.4)*.0)<.055);c=over(c,band*.9,RED)      # tail rotor warning band
    top=skin&(N[...,2]>.75)&left;c=over(c,(top&(ay<.55)&(X>-3.2)&(X<2.3)&(z>2.05))*.55,(62,66,70))      # walkway on the roof
    # ---- panel lines
    L_=np.zeros(cov.shape,'f4');H_=L_.copy()
    def add(v,at,k,w=.005):
        nonlocal L_,H_
        l,h=lines(v,at,w,.03);L_=np.maximum(L_,l*k);H_=np.maximum(H_,h*k)
    add(X,[-7.6,-6.9,-6.2,-5.45,-4.7,-3.95,-3.2,-2.45,-1.7,-.95,-.2,.6,1.4,2.2,3.0,3.75,4.4,5.0],skin);add(z,[.78,1.18,1.58,2.28,2.62,2.95,3.25],skin&(abs(N[...,1])>.5));add(ay,[.32,.72],skin&(abs(N[...,2])>.6))
    dots=(np.abs((X/.045)%1-.5)<.16)&(H_>.25)&(H_<.62)&skin;c=mul(c,L_*G*.42);c=mul(c,dots*G*.16);c=mul(c,H_*G*(.05+.16*noise(P,(1.5,1.5,1.5),2,1)),(.66,.62,.56))
    # ---- wear
    m1=noise(P,(.9,.9,.9),4,2);m2=noise(P,(3.6,3.6,3.6),3,3);c=c*(1+((m1-.5)*.20*G+(m2-.5)*.09*G)[...,None]);pt=noise(P,(1.2,1.2,1.2),1,9);c=np.where((gray&(pt>.79))[...,None],c*np.array([1.07,1.07,1.06]),c);c=np.where((gray&(pt<.17))[...,None],c*np.array([.93,.935,.95]),c)
    sd=1-ss(abs(N[...,2]),.55,.9);dn=noise(P,(8,8,.6),3,4);c=mul(c,ss(dn,.58,.95)*sd*G*.36,(.50,.45,.38));fl=noise(P,(.5,7,3),3,5);c=mul(c,ss(fl,.58,.95)*(1-sd)*G*.30,(.5,.46,.40))
    c=mul(c,ss(1.05-z,0,.55)*(.22+.40*fl)*G,(.42,.36,.28))
    so=np.exp(-((ay-.95)/.42)**2)*ss(-1.35-X,0,.5)*(1-ss(-X,3.3,6.2))*ss(z,1.35,1.9);so=so*(.55+.7*noise(P,(.8,5,5),3,6));c=mul(c,np.clip(so*.80,0,.72)*skin,(.20,.18,.17))      # engine exhaust along the boom
    oil=np.exp(-(X/.8)**2)*sd*ss(dn,.35,.9)*(z>1.9)*(z<3.0);c=mul(c,oil*.35*G,(.32,.26,.20));c=mul(c,bl*ss(3.2-rad,0,2.2)*.35,(.6,.55,.5))
    ex=skin&(m2>.80)&(abs(X-3.4)<2.2)&(z<1.1);c=np.where(ex[...,None],c*.86,c)
    om[...,1]=np.where(gray,np.clip(om[...,1]*.92+40*ss(dn,.5,.95)*sd+30*(m2-.5),70,235),om[...,1])
    return np.clip(c,0,255).astype('u1'),nr,np.clip(om,0,255).astype('u1')
