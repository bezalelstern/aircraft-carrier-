"""Finds the lamp lenses that are painted on the airframe and cuts matching patches out of its surface.
Each lamp: looking direction, a sample window in 3D and a color. The unlit starboard lenses are painted blue-green. Metres, X forward, Y port, Z up. Used by build.py."""
import cv2,numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
# name, group, centre of the window, outward direction, reading direction, width, height, color. Port side; the starboard side is mirrored.
WINDOWS=[
 ('FormNose','form',(9.1,.6,1.92),(0,1,.35),(-1,0,0),1.2,.18,'yellow'),
 ('FormAft','form',(-3.0,1.6,2.17),(0,1,0),(-1,0,0),1.7,.16,'yellow'),
 ('FormFin','form',(-3.35,1.6,3.62),(0,1,-.36),(-1,0,0),.8,1.0,'yellow'),
 ('FormTipUp','form',(-.4,6.5,2.16),(0,1,.15),(-1,0,0),.6,.2,'yellow'),
 ('FormTipLow','form',(-.4,6.5,1.96),(0,1,-.15),(-1,0,0),.6,.2,'yellow'),
 ('PosLex','pos',(3.66,1.5,2.4),(0,0,1),(-1,0,0),.3,.4,'lens'),
 ('PosTipUp','pos',(-.07,6.35,2.2),(0,0,1),(-1,0,0),.3,.2,'lens'),
 ('PosTipLow','pos',(-.07,6.35,1.9),(0,0,-1),(-1,0,0),.3,.2,'lens'),
 ('PosFairing','pos',(-.62,5.08,1.95),(1,.4,-.5),(0,-1,0),.4,.35,'lens'),
 ('StrobeFin','strobe',(-3.62,1.8,4.56),(0,1,-.36),(-1,0,0),.36,.2,'strobe')]
def surface(O,names):
    V,F,U,N=[],[],[],[]
    for o in O:
        if o.name not in names: continue
        me=o.data; me.calc_loop_triangles(); uv=me.uv_layers.active.data; b=len(V); V+=[(o.matrix_world@v.co)[:] for v in me.vertices]; k=[m.name for m in me.materials].index('airframe')
        for t in me.loop_triangles:
            if t.material_index==k: F.append([b+x for x in t.vertices]); U.append([uv[l].uv[:] for l in t.loops]); N.append(o.name)
    return np.array(V),np.array(F),np.array(U),N,BVHTree.FromPolygons(V,F)
def clip(poly,hull):                                       # Sutherland-Hodgman; poly rows are (u, v, x, y, z), hull is counter clockwise
    for a,b in zip(hull,np.roll(hull,-1,0)):
        e=b-a; d=[e[0]*(p[1]-a[1])-e[1]*(p[0]-a[0]) for p in poly]; out=[]
        for i in range(len(poly)):
            j=(i+1)%len(poly)
            if d[i]>=0: out.append(poly[i])
            if (d[i]>=0)!=(d[j]>=0): out.append(poly[i]+(poly[j]-poly[i])*(d[i]/(d[i]-d[j])))
        poly=out
        if len(poly)<3: return []
    return poly
def find(img,surf,side,w,s=.0025,lift=.0025,debug=None):
    """Returns one list of polygons per lens: [(points n x 3, normal)], already lifted off the paint."""
    name,grp,C,n,u,W,H,col=w; V,F,U,N,T=surf; S=img.shape[0]; m=np.array([1,side,1.]); C,n,u=(np.array(x,float)*m for x in(C,n,u)); n/=np.linalg.norm(n); u-=n*(u@n); u/=np.linalg.norm(u); v=np.cross(n,u)*side
    if v[2]<0 and abs(n[2])<.9: v=-v
    nx,ny=round(W/s),round(H/s); im=np.zeros((ny,nx,3),int); dep=np.full((ny,nx),np.nan)
    for y in range(ny):
        for x in range(nx):
            q=T.ray_cast(Vector(C+u*((x+.5)*s-W/2)+v*((y+.5)*s-H/2)+n*.5),Vector(-n),1.2)
            if q[0] is None: continue
            f=F[q[2]]; A,B,D=V[f]; M=np.column_stack([B-A,D-A]); k=np.linalg.lstsq(M,np.array(q[0])-A,rcond=None)[0]; c=U[q[2]]; t=c[0]+k[0]*(c[1]-c[0])+k[1]*(c[2]-c[0]); im[y,x]=img[int(np.clip(t[1]*S,0,S-1)),int(np.clip(t[0]*S,0,S-1))]; dep[y,x]=(np.array(q[0])-C)@n
    r,g,b=im[...,0],im[...,1],im[...,2]
    mk={'yellow':(r-b>28)&(r>90)&(abs(r-g)<34),'strobe':(r>50)&(g<r*.45)&(b<r*.45),'lens':(r>55)&(g<r*.5)&(b<r*.5) if side>0 else (b>45)&(r<b*.62)}[col].astype('u1')
    if debug is not None: debug.append((name,side,im.astype('u1')[::-1]))
    mk=cv2.morphologyEx(mk,cv2.MORPH_CLOSE,np.ones((3,3),'u1')); cnt,lab,st,_=cv2.connectedComponentsWithStats(mk); out=[]
    for j in sorted(range(1,cnt),key=lambda j:st[j,0]):
        if st[j,4]*s*s<(4e-3 if grp=='form' else 1.2e-4): continue
        yy,xx=np.nonzero(lab==j); pts=np.column_stack([xx,yy]).astype(np.float32)
        hull=cv2.convexHull(pts)[:,0] if col=='lens' or 'Tip' in name else cv2.boxPoints(cv2.minAreaRect(pts)); hull=cv2.approxPolyDP(hull.astype(np.float32),1.6,True)[:,0]; hull=(hull+.5)*s-[W/2,H/2]
        if cv2.contourArea(hull.astype(np.float32),True)<0: hull=hull[::-1]
        d0=np.nanmedian(dep[lab==j]); P=V[F]-C; q=np.stack([P@u,P@v],-1); near=(np.abs(P@n-d0).min(1)<.12)&(q[...,0].min(1)<hull[:,0].max())&(q[...,0].max(1)>hull[:,0].min())&(q[...,1].min(1)<hull[:,1].max())&(q[...,1].max(1)>hull[:,1].min()); lens=[]
        a=np.cross(V[F[:,1]]-V[F[:,0]],V[F[:,2]]-V[F[:,0]])
        area=0
        for i in np.flatnonzero(near):
            nn=a[i]/max(np.linalg.norm(a[i]),1e-12); fc=nn@n
            if abs(fc)<.12: continue
            if fc<0: nn=-nn
            tri=np.hstack([q[i],V[F[i]]]); tri=tri if np.cross(tri[1,:2]-tri[0,:2],tri[2,:2]-tri[0,:2])>0 else tri[::-1]; r_=clip(list(tri),hull)
            if len(r_)>=3:
                c=np.array(r_); 
                if abs((c[:,2:]-C)@n-d0).max()<.12: lens.append((c[:,2:]+nn*lift,nn)); area+=cv2.contourArea(c[:,:2].astype(np.float32))
        if lens: out.append(lens); print(f'{name} {"L" if side>0 else "R"}: {area*1e4:.0f} cm2, {len(lens)} faces, centre',np.concatenate([l[0] for l in lens]).mean(0).round(2))
    return out
