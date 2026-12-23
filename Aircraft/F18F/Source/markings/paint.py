"""Clean the generic markings off the base color map and paint VFA-213 markings, placed in 3D on the airframe.
Run: python paint.py tri.npz basecolor.png OUT.png [number]"""
import sys,cv2,numpy as np
from glyphs import text,lion
TRI,SRC,OUT=sys.argv[1:4]; NUM=sys.argv[4] if len(sys.argv)>4 else '202'
z=np.load(TRI); P,U,OB=z['P'],z['U'],z['OB']; names=list(z['names']); base=cv2.imread(SRC); S=base.shape[0]; px=np.stack([U[...,0]*S-.5,(1-U[...,1])*S-.5],-1); K=S/1600; rng=np.random.default_rng(213)
fn=np.cross(P[:,1]-P[:,0],P[:,2]-P[:,0]); fn/=np.maximum(np.linalg.norm(fn,axis=1),1e-12)[:,None]
img=base.astype(np.float32)
# ---- remove the generic number and the dark fin caps
def rect(x0,y0,x1,y1): return np.s_[int(y0*K):int(y1*K),int(x0*K):int(x1*K)]
for r in((625,200,662,242),(698,200,732,242),(311,1348,344,1388),(1033,1346,1066,1386)):
    s=rect(*r); c=base[s]; m=((c.max(-1)<92)&(np.ptp(c.astype(int),axis=-1)<9)).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((5,5),np.uint8)); m=cv2.dilate(m,np.ones((9,9),np.uint8))
    f=cv2.inpaint(c,m,7,cv2.INPAINT_TELEA).astype(np.float32); g=c.astype(np.float32); hi=g-cv2.GaussianBlur(g,(0,0),3); src=hi[m==0]; n=src[rng.integers(0,len(src),m.shape)]; n=cv2.GaussianBlur(n,(0,0),.7)*1.3
    a=cv2.GaussianBlur(m.astype(np.float32),(0,0),1.2)[...,None]; img[s]=g*(1-a)+(f+n)*a; print('cleaned',r,int(m.sum()))
def cap(x0,y0,x1,y1,down):                                 # cover a cap with the paint next to it, mirrored at the edge
    s=rect(x0,y0,x1,y1); c=img[s].copy(); m=(base[s].max(-1)<66).astype(np.uint8); m=cv2.morphologyEx(m,cv2.MORPH_OPEN,np.ones((7,7),np.uint8)); lab,st=cv2.connectedComponentsWithStats(m)[1:3]; m=(lab==1+st[1:,4].argmax()).astype(np.uint8); m=cv2.dilate(m,np.ones((5,5),np.uint8)); H,W=m.shape; out=c.copy()
    for x in range(W):
        y=np.flatnonzero(m[:,x])
        if not len(y): continue
        e=y.max()+3 if down else y.min()-3; yy=np.clip(2*e-y,0,H-1); out[y,x]=c[yy,x]
    out=cv2.GaussianBlur(out,(0,0),.6); a=cv2.GaussianBlur(cv2.dilate(m,np.ones((3,3),np.uint8)).astype(np.float32),(0,0),1.)[...,None]; img[s]=c*(1-a)+out*a; print('cap',int(m.sum()))
cap(578,1190,802,1275,True); cap(362,1325,478,1396,False); cap(900,1325,1015,1398,False)
# ---- the insignia and NAVY are gray on the real aircraft, not black
for r in((1290,430,1338,514),(1396,430,1444,514),(228,432,304,486),(1284,955,1330,1040),(1400,955,1446,1040)):
    s=rect(*r); c=img[s]; l=c.max(-1); a=np.clip((112-l)/50,0,1)*(np.ptp(c,axis=-1)<16)*.78; img[s]=c+(np.array((104,100,97),np.float32)-c)*a[...,None]
# ---- decals: centre, reading direction, up direction (sheared when it is not square), height, outward normal
def V(*a): return np.array(a,float)
def unit(v): return v/np.linalg.norm(v)
BLACK,GREY=(44,42,41),(97,93,90)
def decal(im,wd,C,u,v,H,n,col,op,obj=None,depth=.45,cos=.3,wmul=1.):
    n=unit(n); sel=(fn@n>cos)&(np.abs((P.mean(1)-C)@n)<depth+.3)
    if obj: sel&=np.isin(OB,[names.index(o) for o in obj])
    M=np.column_stack([u,v,n]); inv=np.linalg.inv(M); w2,h2=wd*H*wmul/2,H/2; al=np.zeros((S,S),np.float32); hits=0
    q=(P-C)@inv.T; sel&=(q[...,0].min(1)<w2)&(q[...,0].max(1)>-w2)&(q[...,1].min(1)<h2)&(q[...,1].max(1)>-h2)&(np.abs(q[...,2]).min(1)<depth)
    ih,iw=im.shape; dens=[]
    for i in np.flatnonzero(sel):
        t=px[i]; lo=np.floor(t.min(0)-1.5).astype(int); hi=np.ceil(t.max(0)+2.5).astype(int); lo=np.maximum(lo,0); hi=np.minimum(hi,S)
        if (hi<=lo).any(): continue
        X,Y=np.meshgrid(np.arange(lo[0],hi[0]),np.arange(lo[1],hi[1])); e1,e2=t[1]-t[0],t[2]-t[0]; det=e1[0]*e2[1]-e1[1]*e2[0]
        if abs(det)<1e-6: continue
        dx,dy=X-t[0,0],Y-t[0,1]; a=(dx*e2[1]-dy*e2[0])/det; b=(e1[0]*dy-e1[1]*dx)/det; ex=1.2*max(np.linalg.norm(e1),np.linalg.norm(e2),np.linalg.norm(e1-e2))/abs(det); ok=(a>-ex)&(b>-ex)&(a+b<1+ex)
        if not ok.any(): continue
        sx=q[i,0,0]+a*(q[i,1,0]-q[i,0,0])+b*(q[i,2,0]-q[i,0,0]); sy=q[i,0,1]+a*(q[i,1,1]-q[i,0,1])+b*(q[i,2,1]-q[i,0,1]); f=np.sqrt(abs(det)/max(np.linalg.norm(np.cross(P[i,1]-P[i,0],P[i,2]-P[i,0])),1e-9)); dens.append(f)
        k=max(1,ih/H/f); L=cv2.GaussianBlur(im,(0,0),k*.45) if k>1.2 else im
        val=cv2.remap(L,((sx+w2)/(2*w2)*iw-.5).astype(np.float32),((h2-sy)/H*ih-.5).astype(np.float32),cv2.INTER_LINEAR,borderMode=cv2.BORDER_CONSTANT,borderValue=0).astype(np.float32)/255; val[~ok]=0
        r=np.s_[lo[1]:hi[1],lo[0]:hi[0]]; al[r]=np.maximum(al[r],val); hits+=1
    # worn paint: slightly uneven opacity
    noise=cv2.resize(rng.random((S//24,S//24)).astype(np.float32),(S,S),interpolation=cv2.INTER_CUBIC); al*=op*(.90+.14*noise); a=np.clip(al,0,1)[...,None]; img[:]=img*(1-a)+np.array(col,np.float32)*a; print('decal at',np.round(C,2),'triangles',hits,'texels per metre',int(np.median(dens)) if dens else None,'painted',int((al>.3).sum()))
num,nw=text(NUM); vfa,vw=text('VFA-213'); A,aw=text('A'); J,jw=text('J'); li,lw=lion()
for sd in(1,-1):                                            # +1 port, -1 starboard
    rd=V(-sd,0,0); Yn=V(0,sd,0); AF=['F18F_Airframe']; f=lambda x,y,z: V(x,y*sd,z)
    decal(num,nw,f(8.40,.42,2.13),rd,V(0,-sd*.25,1),.27,V(0,sd,.35),BLACK,.95,AF)
    decal(vfa,vw,f(2.36,.45,2.77),rd,V(0,-sd*.55,1)/1.0,.25,V(0,sd,.55),GREY,.62,AF)
    sl=-.44; up=lambda k: V(k,sd*.36,1)                    # letters follow the sweep of the trailing edge, on the canted fin
    fin=AF+[f'F18F_Rudder_{"L" if sd>0 else "R"}']; nf=V(0,sd,-.36)
    decal(num,nw,f(-3.93,1.80,4.845),rd,up(sl),.205,nf,BLACK,.95,fin,wmul=.94)
    decal(A,aw,f(-3.72,1.47,3.80),rd,up(sl),.46,nf,GREY,.62,fin,wmul=.80)
    decal(J,jw,f(-3.48,1.28,3.25),rd,up(sl),.46,nf,GREY,.62,fin,wmul=.80)
    decal(li if sd>0 else li[:,::-1],lw,f(-2.47,1.25,3.10),rd if sd>0 else rd,V(0,sd*.36,1),.60,nf,GREY,.72,AF)
    decal(num,nw,f(-1.72,3.86,2.26),V(0,-1,0),V(1,0,0),.40,V(0,0,1),BLACK,.93,[f'F18F_Flap_{"L" if sd>0 else "R"}'])
cv2.imwrite(OUT,np.clip(img+.5,0,255).astype(np.uint8))
