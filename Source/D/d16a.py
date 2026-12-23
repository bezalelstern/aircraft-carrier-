"""D16, part 1. Forward 40 m of the topsides rebuilt as one fair surface with a straight, sharp bow knuckle (R-07). Anchors and hoods from photo 17 (R-08)."""
from scipy.interpolate import RBFInterpolator,PchipInterpolator
C='49';group('49   D15 | review corrections');arch=hidden('95   D16 | replaced parts');X0=296.;ZK=16.93;ZA=8.5;YT=12.55
hull_=bpy.data.objects['Hull • topsides and flared bow'];bm=bmesh.new();bm.from_mesh(hull_.data);bm.transform(hull_.matrix_world);OLD=BVHTree.FromBMesh(bm);bm.free()
S=[]
for z in np.r_[2.32,2.6,3:16.8:.4]:
 for x in np.arange(284,335,1.):
  r=[OLD.ray_cast(Vector((x,s*40,z)),Vector((0,-s,0))) for s in(-1,1)]
  if all(h[0] and s*h[1].y>.35 for h,s in zip(r,(-1,1))):S.append((x,z,(abs(r[0][0].y)+abs(r[1][0].y))/2))
for x in np.arange(284,335,1.):S.append((x,17.,abs(OLD.ray_cast(Vector((x,-40,18.6)),Vector((0,1,0)))[0].y)))
zz=np.r_[2.32,3,4,5,6,7,8,9,11,13,15,16.8];stem=[OLD.ray_cast(Vector((400,0.05,z)),Vector((-1,0,0)))[0].x for z in zz];XS=PchipInterpolator(np.r_[zz,17.,19.],np.r_[stem,335.45,335.45])
yc=lambda z:np.maximum(.2,YT*(np.minimum(z,ZK)-ZA)/(ZK-ZA))
S=np.array(S);ed=S[:,2]>yc(S[:,1])+.35;S=S[ed|(S[:,1]<8.5)];zc=np.linspace(2.32,17,60);cr=np.column_stack((XS(zc),zc,yc(zc)))
Q=np.vstack((S,cr));sm=np.r_[np.where(S[:,0]<300,1e-4,.25),np.full(len(cr),1e-4)]
fit=RBFInterpolator(Q[:,:2]*[1,1.6],Q[:,2],smoothing=sm,kernel='thin_plate_spline',neighbors=None)
print('fit residual rms',np.sqrt(np.mean((fit(S[:,:2]*[1,1.6])-S[:,2])**2)).round(3),'max',np.abs(fit(S[:,:2]*[1,1.6])-S[:,2]).max().round(3))
# keep the aft part, cap it, add the new shell to the same object
bm=bmesh.new();bm.from_mesh(hull_.data);bm.transform(hull_.matrix_world);bmesh.ops.bisect_plane(bm,geom=list(bm.verts)+list(bm.edges)+list(bm.faces),plane_co=(X0,0,0),plane_no=(-1,0,0),clear_inner=True,dist=1e-5)
rim=[e for e in bm.edges if e.is_boundary]
secz=sorted({round(v.co.z,4) for e in rim for v in e.verts});bmesh.ops.holes_fill(bm,edges=rim,sides=0)
for f in bm.faces:
 if all(abs(v.co.x-X0)<1e-3 for v in f.verts):
  for e in f.edges:e.smooth=False
  f.smooth=False
Z=np.r_[2.3,np.linspace(2.9,8.5,12),np.linspace(9,ZK,18),18.82];NU,NF=56,12
u=np.linspace(0,1,NU+1);u=1-(1-u)**1.35
def row(z,s):
 zq=min(max(z,2.32),17.);x1=float(XS(zq));x=X0+(x1-X0)*u;y=fit(np.column_stack((x,np.full(NU+1,zq)))*[1,1.6]);y[-1]=yc(zq);y=np.maximum(y,y[-1]*np.ones_like(y))
 return [bm.verts.new((a,s*b,z)) for a,b in zip(x,y)]
P_=[row(z,1) for z in Z];S_=[row(z,-1) for z in Z];F_=[]
for i,z in enumerate(Z):
 a,b=P_[i][-1],S_[i][-1];F_.append([a]+[bm.verts.new(a.co.lerp(b.co,k/NF)) for k in range(1,NF)]+[b])
new=[]
def quad(g):
 for r,q in zip(g,g[1:]):
  for k in range(len(r)-1):f=bm.faces.new((r[k],r[k+1],q[k+1],q[k]));f.smooth=True;new.append(f)
quad(P_);quad(S_);quad(F_);caps=[]
for r in(0,-1):caps.append(bm.faces.new(P_[r]+F_[r][1:-1]+S_[r][::-1]))
aft=[p[0] for p in P_]+[p[0] for p in S_][::-1];caps.append(bm.faces.new(aft))
for f in caps:
 f.smooth=False
 for e in f.edges:e.smooth=False
for G_ in(P_,S_):
 for a,b in zip(G_,G_[1:]):e=bm.edges.get((a[-1],b[-1]));e.smooth=False
kr=int(np.argmin(abs(Z-ZK)))
for a,b in zip(F_[kr],F_[kr][1:]):bm.edges.get((a,b)).smooth=False
bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces));bm.transform(hull_.matrix_world.inverted());solo(hull_);bm.to_mesh(hull_.data);bm.free();hull_.data.update()
def fair(w,pn,pl,lv):
 c=np.array([w[list(p.vertices)].mean(0) for p in hull_.data.polygons]);m=c[:,0]>X0+.05;fr=m&(np.abs(c[:,1])<yc(np.clip(c[:,2],2.3,17))-.02);q=pn.copy();q[m]=np.column_stack((np.zeros(m.sum()),np.sign(c[m,1]),np.zeros(m.sum())));q[fr]=(1,0,0);return q
paint(hull_,'Haze Gray Hull',fair)
bm=bmesh.new();bm.from_mesh(hull_.data);print('hull volume',round(bm.calc_volume(signed=True)),'open',sum(not e.is_manifold for e in bm.edges),'polys',len(bm.faces));bm.transform(hull_.matrix_world);NEW=BVHTree.FromBMesh(bm);bm.free()
# fittings follow the new surface
mv=0;rims=[]
for o in visible():
 if o==hull_ or col(o).name[:2] in('02','44') or 'boot-top' in o.name:continue
 w=verts(o);a,b=w.min(0),w.max(0)
 if a[0]<296.5 or np.ptp(w,0).max()>1.7 or b[2]>17.2:continue
 c=(a+b)/2;h=OLD.find_nearest(Vector(c))
 if h[3]>.5:continue
 k=NEW.find_nearest(h[0]);d=np.array(k[0]-h[0]);solo(o);setverts(o,w+d);mv+=1
 if re.search('rim|rolled lip|bullnose|hawse|fairlead',o.name,re.I) and len(w)>100:rims.append((o,c+d,np.array(k[1])))
print('fittings',sorted({base(r[0]) for r in rims}));print('fittings moved',mv,'rims',len(rims))
def frame(n,up=(0,0,1)):
 n=Vector(n).normalized();r=Vector(up).cross(n).normalized();return r,n.cross(r),n
def ringmesh(n,loops,closed_ends=True):
 """loops: list of equally long point loops -> closed tube"""
 k=len(loops[0]);v=[tuple(p) for l in loops for p in l];f=[]
 for j in range(len(loops)-1):f+=[(j*k+i,j*k+(i+1)%k,(j+1)*k+(i+1)%k,(j+1)*k+i) for i in range(k)]
 if closed_ends:f+=[tuple(range(k))[::-1],tuple(range(len(v)-k,len(v)))]
 else:j=len(loops)-1;f+=[(j*k+i,j*k+(i+1)%k,(i+1)%k,i) for i in range(k)]
 return make(n,v,f,C)
def disc(n,c,nrm,r,t,k=28):
 a,b,m=frame(nrm);return ringmesh(n,[[Vector(c)+m*q+(a*math.cos(i*2*math.pi/k)+b*math.sin(i*2*math.pi/k))*r for i in range(k)] for q in(-.12,t)])
with track('Dark Interior'):
 for o,c,n in rims:
  w=verts(o);d=np.linalg.norm(np.cross(w-c,n),axis=1);disc('Hawse | opening',NEW.find_nearest(Vector(c))[0],n,(d.min()+.03),.012)
# anchors
for o in visible():
 if o.name.startswith('Anchor'):retire(o,arch)
for s in(-1,1):
 x,z=321.9,12.0;h=NEW.ray_cast(Vector((x,s*40,z)),Vector((0,-s,0)));n=h[1].normalized();p=h[0];f=Vector((1,0,0));f=(f-n*f.dot(n)).normalized();up=n.cross(f).normalized()
 if up.z<0:up=-up
 K=44;A,B_=1.75,1.35
 def lp(k,top,q=1.,flat=None):
  L=[]
  for i in range(K):
   t=i*2*math.pi/K;e=1-.10*max(0,top/2)
   d=(.18+(1+math.sin(t))/2*2.0)*top if flat is None else flat
   L.append(p+f*A*k*math.cos(t)*e+up*(B_*k*math.sin(t)*e+.12*d)+n*d)
  return L
 with track('Haze Gray Hull') as T_:
  h_=ringmesh('Anchor | hood',[lp(1.06,0,flat=-.55),lp(1.0,.5),lp(.96,.93),lp(.9,1.),lp(.84,.94),lp(.84,0,flat=.02),lp(.84,0,flat=-.55)],closed_ends=False)
  for q in h_.data.polygons:q.use_smooth=True
 with track('Dark Interior'):ringmesh('Anchor | hawse recess',[lp(.86,0,flat=-.5),lp(.86,0,flat=.05)])
 def ob(nm,c,R_,U_,N_,dx,dy,dz):
  v=[c+R_*(a*dx/2)+U_*(b*dy/2)+N_*(e*dz/2) for e in(-1,1) for a,b in((-1,-1),(1,-1),(1,1),(-1,1))];return make(nm,[tuple(q) for q in v],[(0,1,2,3),(4,5,6,7)]+[(k,(k+1)%4,4+(k+1)%4,4+k) for k in range(4)],C)
 g=(up*.94-f*.34).normalized();g2=n.cross(g).normalized();c=p+n*1.28-up*.30   # stock leans aft at its upper end
 with track('Anchor Gold') as T_:
  tube('Anchor | stock',c-g*2.15,c+g*2.05,.165,C,14)
  for e in(-2.15,2.05):tube('Anchor | stock end',c+g*(e-.03),c+g*(e+.05),.195,C,14)
  ob('Anchor | crown',c-n*.05,g2,g,n,1.0,.92,.86)
  ob('Anchor | shank',c-n*.95,g2,g,n,.42,.46,1.5)
  for q in(-1,1):
   b0=c+g2*q*.92-n*.12;v=[]
   for d,wd,th in((.15,.62,.55),(-1.15,.50,.34),(-1.75,.10,.16)):
    m=b0+n*d+g2*q*(.12 if d>0 else 0);v.append([m+g*a*wd/2+g2*b*th/2 for a,b in((-1,-1),(1,-1),(1,1),(-1,1))])
   ringmesh('Anchor | fluke',v);ob('Anchor | tripping palm',c+g2*q*.62-n*.02,g2,g,n,.5,.6,.5)
