"""D07. Mast, yards, masthead and gaff rebuilt from solved photo points. T-13 to T-16, T-21, T-22."""
from pathlib import Path
exec(open(Path(__file__).resolve().parent/'lib.py').read())
IO=np.array([76.0,-28.55,20.]);OFF=Vector(IO);C='46'
arch=hidden('99G  D07 | superseded mast');group('46   D07 | mast, yards and masthead')
before={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
from collections import Counter
AY=-1.6
low=[]
for o in visible():
 if base(o).startswith('Signal line • lower'):
  w=verts(o)-IO;low.append(w[w[:,2]<w[:,2].min()+.2].mean(0))
n=0
for o in visible():
 if col(o).name[:2] in('26','28','31') and re.match(r'(Aft signal|Extension|Head|Mast|Truck|Upper yard|Yard|Signal arm|Signal line|Stage •)',o.name):retire(o,arch);n+=1
print('mast parts retired',n,'lower line feet',len(low))
def octo(x0,x1,y0,y1,c):return [(x0+c,y0),(x1-c,y0),(x1,y0+c),(x1,y1-c),(x1-c,y1),(x0+c,y1),(x0,y1-c),(x0,y0+c)]
def girder(n,S,c='C',axis=1):
 """S: (station, z top, z bottom, half width top, centre)"""
 v=[]
 for s,zt,zb,w,m in S:
  for a,z in((m-w,zt),(m+w,zt),(m+w*.8,zb),(m-w*.8,zb)):v.append((a,s,z) if axis else (s,a,z))
 k=len(S);f=[(0,1,2,3),tuple(range(4*k-4,4*k))]+[(4*j+i,4*j+(i+1)%4,4*j+4+(i+1)%4,4*j+4+i) for j in range(k-1) for i in range(4)];return hull(n,v,f,c)
# ---- column, flat sided
def sq(z,h):return (octo(1.50-h,1.50+h,AY-h,AY+h,h*.24),z)
loft('Mast | column',[sq(21.80,1.24),sq(26.1,1.13),sq(31.0,.98),sq(35.6,.85)],'A')
for z in(24.0,27.0,29.2,32.9):
 h=np.interp(z,[21.8,26.1,31,35.6],[1.24,1.13,.98,.85]);slab('Mast | column seam',octo(1.5-h-.02,1.5+h+.02,AY-h-.02,AY+h+.02,h*.24),z,.05,'B')
def circle(r,k=24):return [(1.47+r*math.cos(i*2*math.pi/k),AY+r*math.sin(i*2*math.pi/k)) for i in range(k)]
for z in(29.49,33.40):
 slab('Mast | ring plate',circle(1.90),z,.27,'C');slab('Mast | ring core',circle(1.76),z+.25,.50,'B');slab('Mast | ring lip',circle(1.86),z+.35,.05,'B');slab('Mast | ring cap',circle(1.90),z+.69,.05,'C')
 for i in range(40):
  a=i*2*math.pi/40;x,y=1.47+1.82*math.cos(a),AY+1.82*math.sin(a);bar('Mast | ring fin',(x-.09*math.cos(a),y-.09*math.sin(a),z+.555),(x+.075*math.cos(a),y+.075*math.sin(a),z+.555),.19,.33,'C')
 h=z+.86;bar('Mast | camera arm',(-.15,AY,h),(3.22,AY,h),.42,.08,'B')
 for x in(-.02,3.08):beam('Mast | camera',(x,AY,h),(x,AY,h+.30),.11,'K',10);box('Mast | camera cap',x,AY,h+.27,.30,.26,.10,'S')
# ---- the single stage between the rings
P=octo(-.97,4.56,-3.55,.40,.7);slab('Mast | stage',P,31.25,.49,'C');q=[(1.8+(x-1.8)*.975,AY+(y-AY)*.965) for x,y in P];railings('Mast | stage rail',q,31.74,.98,True,1.15)
for x in(3.2,-.2):bar('Mast | stage knee',(x,AY,31.3),(1.5+(.9 if x>1.5 else -.9),AY,30.75),.5,.16,'H',(1,0,0) if 0 else (0,0,1))
beam('Mast | stage drum',(4.0,AY-.55,32.35),(4.0,AY+.55,32.35),.42,'C',20);box('Mast | stage drum foot',4.0,AY,31.72,.5,.7,.42,'B')
box('Mast | stage cabinet',.18,AY,31.90,.62,1.0,1.15,'C');box('Mast | stage cabinet back',.05,AY,31.72,.3,.6,.3,'B')
# ---- yards: tapered box girders at the measured spans
X=1.50
L=[(-12.02,27.60,27.08,.30,X),(-8.3,27.72,26.95,.50,X),(-2.7,27.78,26.74,.74,X),(-.5,27.78,26.74,.74,X),(7.4,27.72,27.00,.50,X),(10.85,27.60,27.10,.30,X)]
girder('Yard | lower girder',L)
U=[(-11.38,35.97,35.62,.28,1.65),(-6.5,36.0,35.50,.42,1.65),(-5.0,36.0,35.44,.50,1.65),(1.8,36.0,35.44,.50,1.65),(3.1,36.0,35.50,.42,1.65),(8.27,35.97,35.64,.28,1.65)]
girder('Yard | upper girder',U)
for n,S in(('lower',L),('upper',U)):
 for a,b in zip(S,S[1:]):
  m=max(1,round((b[0]-a[0])/3.0))
  for i in range(m):
   t=(i+.5)/m;y=a[0]+(b[0]-a[0])*t;zt,zb,w=[a[k]+(b[k]-a[k])*t for k in(1,2,3)];bar('Yard | %s web rib'%n,(a[4]-w*1.02,y,(zt+zb)/2),(a[4]+w*1.02,y,(zt+zb)/2),.05,(zt-zb)*1.03,'B')
for a,b,w in(((X,-8.25,27.02),(X,-2.5,23.85),.34),((X,7.42,27.06),(X,-.55,24.05),.34),((1.65,-6.5,35.56),(1.6,-2.2,34.5),.24),((1.65,3.1,35.58),(1.6,-.9,34.5),.24)):bar('Yard | strut',a,b,w,w,'C',(1,0,0))
def yrail(n,S,y0,y1,H):
 for s in(-1,1):
  f=lambda y:(S[0][4]+s*(np.interp(y,[q[0] for q in S],[q[3] for q in S])-.05),y);z=np.interp((y0+y1)/2,[q[0] for q in S],[q[1] for q in S]);k=max(2,round((y1-y0)/1.3));p=[f(y0+(y1-y0)*i/k) for i in range(k+1)]
  zz=[np.interp(q[1],[t[0] for t in S],[t[1] for t in S]) for q in p]
  for a,h in zip(p,zz):beam(n+' post',(*a,h-.03),(*a,h+H),.03,'B',6)
  for j in(.5,1):
   for (a,h),(b,g) in zip(zip(p,zz),list(zip(p,zz))[1:]):beam(n+' rail',(*a,h+H*j),(*b,g+H*j),.024,'C',5)
yrail('Yard | lower',L,-10.7,-2.85,.93);yrail('Yard | lower',L,-.35,8.2,.93);yrail('Yard | upper',U,-9.1,-5.3,.95);yrail('Yard | upper',U,2.1,5.9,.95)
for x0,x1,y0,y1 in((-1.44,.7,-2.75,-.45),(2.3,3.55,-2.9,-.3)):
 slab('Yard | mast stage',[(x0,y0),(x1,y0),(x1,y1),(x0,y1)],27.37,.24,'C');e=x0+.07 if x0<0 else x1-.07;i=x1-.1 if x0<0 else x0+.1;railings('Yard | mast stage rail',[(i,y0+.07),(e,y0+.07),(e,y1-.07),(i,y1-.07)],27.61,.95,False,1.1)
# spheres on conical feet
for y in(-7.60,4.33):
 spin('Upper yard sphere | foot',1.62,y,35.95,[(0,.36),(.12,.36),(.30,.17),(.62,.30),(.80,.46)],'C',20);spin('Upper yard sphere',1.62,y,37.42,[(.80*math.sin(t),max(.05,.80*math.cos(t))) for t in np.linspace(-math.pi/2+.2,math.pi/2,13)],'A',28);spin('Upper yard sphere | seam',1.62,y,37.36,[(0,.815),(.05,.815)],'C',28)
def aerial(n,y,S,top,panel=None,x=None):
 zt=np.interp(y,[q[0] for q in S],[q[1] for q in S]);x=S[0][4] if x is None else x;beam(n+' | pole',(x,y,zt-.03),(x,y,top),.035,'C',6);beam(n+' | foot',(x,y,zt-.03),(x,y,zt+.12),.10,'B',8)
 if panel:
  for a in range(4):
   t=a*math.pi/2+.6;bar(n+' | panel',(x+.02*math.cos(t),y+.02*math.sin(t),panel),(x+.30*math.cos(t),y+.30*math.sin(t),panel),.05,.62,'C')
for y,t,p in((-11.1,38.2,None),(-10.3,37.7,36.95),(-9.4,37.7,None),(6.2,38.1,None),(7.0,37.9,37.05),(8.1,38.4,None)):aerial('Yard | upper aerial',y,U,t,p)
for y,t,p in((-9.5,29.6,28.95),(6.4,29.6,28.95),(-11.6,28.4,None),(9.4,28.4,None)):aerial('Yard | lower aerial',y,L,t,p)
for y in(-11.7,10.5):box('Yard | end lamp',X,y,27.58,.30,.26,.36,'K')
for y,w in((-7.33,1.8),(2.4,2.2)):
 beam('Yard | radar pedestal',(X,y,27.68),(X,y,28.85),.13,'C',12);box('Yard | radar gearbox',X,y,28.80,.36,.42,.36,'W');box('Yard | radar bar',X+.02,y,29.14,.20,w,.17,'W')
for y in list(np.linspace(-6.2,-4.2,5))+list(np.linspace(3.5,5.3,5)):
 zt=27.72;beam('Yard | lamp foot',(X+.42,y,zt-.05),(X+.42,y,zt+.30),.03,'B',6);beam('Yard | lamp',(X+.30,y,zt+.38),(X+.62,y,zt+.38),.13,'K',12);beam('Yard | lamp glass',(X+.61,y,zt+.38),(X+.64,y,zt+.38),.10,'W',12)
# ---- masthead housing
mir=lambda p:[(x,2*AY-y) for x,y in p[::-1]]
hb=[(5.47,-.75),(3.30,1.95),(-.30,1.95),(-2.60,-.53)];hb=hb+mir(hb);ht=[(5.20,-.464),(3.30,1.90),(.40,1.90),(-2.70,-1.443)];ht=ht+mir(ht)
loft('Head | housing',[(hb,35.98),(ht,37.95)],'A');rim=[(1.45+(x-1.45)*.975,AY+(y-AY)*.975) for x,y in hb];slab('Head | rim',rim,35.46,.54,'B');slab('Head | deck edge',[(1.4+(x-1.4)*1.006,AY+(y-AY)*1.006) for x,y in ht],37.92,.05,'B')
railings('Head | rail',[(1.3+(x-1.3)*.965,AY+(y-AY)*.965) for x,y in ht],37.97,.95,True,1.3)
def facepanel(i,t):
 a,b=np.array(hb[i]),np.array(hb[(i+1)%8]);c,d=np.array(ht[i]),np.array(ht[(i+1)%8]);f=(37.0-35.98)/1.97
 p=np.r_[a+(b-a)*t,35.98]*(1-f)+np.r_[c+(d-c)*t,37.95]*f;up=np.r_[c+(d-c)*t,37.95]-np.r_[a+(b-a)*t,35.98];up/=np.linalg.norm(up);r=np.r_[b-a,0];r/=np.linalg.norm(r);N_=np.cross(r,up);N_*=1 if N_[:2]@(p[:2]-np.array((1.4,AY)))>0 else -1;up=np.cross(N_,r);up*=np.sign(up[2])
 oriented('Head | panel frame',p,r,up,N_,1.16,.98,-.05,.05,'C');oriented('Head | panel',p,r,up,N_,.92,.74,-.02,.075,'W')
facepanel(0,.62);facepanel(6,.38);facepanel(2,.42);facepanel(4,.58)
h=1.74
spin('Head dome',1.43,AY,37.90,[(0,1.84),(.30,1.86),(1.30,2.05),(2.05,2.09)]+[(2.05+h*math.sin(t),max(.05,2.09*math.cos(t))) for t in np.linspace(.13,math.pi/2,10)],'A',44);spin('Head dome | seam',1.43,AY,39.92,[(0,2.105),(.06,2.105)],'C',44)
for x,y in((-1.0,1.05),(-1.0,-4.25),(3.95,1.05),(3.95,-4.25)):
 box('Head | equipment foot',x,y,37.94,1.0,.5,.38,'C');beam('Head | equipment post',(x,y,38.2),(x,y,38.7),.05,'B',6);bar('Head | equipment panel',(x-.42,y,38.95),(x+.42,y,38.95),.14,.62,'C')
beam('Head | camera post',(4.45,-2.7,37.9),(4.45,-2.7,39.75),.11,'C',10);box('Head | camera head',4.45,-2.7,39.72,.95,.34,.10,'C');beam('Head | camera',(4.75,-2.7,39.8),(4.75,-2.7,40.05),.12,'K',10)
beam('Head | whip',(5.05,-.9,37.9),(5.05,-.9,39.0),.03,'C',6)
# ---- gaff
girder('Gaff | arm',[(-2.2,37.84,37.27,.78,AY),(-4.9,37.87,37.40,.48,AY),(-9.62,37.95,37.70,.20,AY)],'C',0);bar('Gaff | strut',(-2.45,AY,35.72),(-4.95,AY,37.45),.24,.24,'C',(0,1,0))
railings('Gaff | rail',[(-2.75,AY+.70),(-5.25,AY+.42),(-5.25,AY-.42),(-2.75,AY-.70)],37.88,.92,False,1.0)
for x,t in((-6.1,39.2),(-7.25,39.05),(-9.45,39.35)):beam('Gaff | aerial',(x,AY,37.85),(x,AY,t),.035,'C',6);beam('Gaff | aerial foot',(x,AY,37.85),(x,AY,38.15),.07,'B',8)
beam('Gaff | lamp post',(-8.8,AY,37.88),(-8.8,AY,38.12),.05,'C',6);spin('Gaff | lamp dish',-8.8,AY,38.10,[(0,.12),(.08,.28),(.12,.28)],'C',16)
# ---- T-15 forward roof dome at its photo size, and base rings on the two crown domes
for o in visible():
 if col(o).name[:2] in('28','40') and re.match(r'(Bridge • small dome|Dome \| pedestal)',o.name):
  c=verts(o).mean(0)-IO
  if 7<c[0]<9 and -.6<c[1]<1.6 and c[2]>21.5:retire(o,arch)
spin('Crown | port roof dome',8.02,.57,21.88,[(0,.68),(.12,.74),(1.02,.76),(1.30,.68),(1.52,.52),(1.67,.30),(1.74,.06)],'A',28)
spin('Crown | forward dome base ring',5.62,-1.55,22.98,[(0,1.665),(.07,1.665)],'C',40)
# ---- truck mast
q0,q1=np.array((-2.82,AY,37.84)),np.array((-2.98,AY,42.8));box('Truck | base',-2.8,AY,37.84,.75,.7,.12,'C');beam('Truck | mast',q0,q1,.125,'C',12)
for t,s in((.22,1),(.36,-1),(.50,1),(.62,-1),(.72,1),(.84,-1),(.87,1)):
 p=q0+(q1-q0)*t;box('Truck | unit',p[0]+.19*s,p[1],p[2]-.24,.24,.30,.52,'C')
for y in(-.52,-.24):beam('Truck | ladder stile',(-2.80,AY+y,37.86),(-2.95,AY+y,42.7),.022,'C',6)
for i in range(15):
 z=38.15+.30*i;x=-2.80-.15*(z-37.86)/4.84;beam('Truck | ladder rung',(x,AY-.52,z),(x,AY-.24,z),.015,'C',5)
for z in(38.6,40.3,42.0):x=-2.80-.15*(z-37.86)/4.84;beam('Truck | ladder tie',(x,AY-.38,z),(x-.02,AY,z),.02,'C',5);beam('Truck | ladder tie',(x,AY-.52,z),(x,AY-.24,z),.02,'C',5)
slab('Truck | bar',[(-4.30,AY-.16),(-1.80,AY-.16),(-1.80,AY+.16),(-4.30,AY+.16)],42.78,.12,'C');slab('Truck | cross bar',[(-3.14,AY-1.28),(-2.82,AY-1.28),(-2.82,AY+1.28),(-3.14,AY+1.28)],42.80,.12,'C')
for x,y in((-4.2,AY),(-1.9,AY),(-2.98,AY+1.18),(-2.98,AY-1.18)):beam('Truck | bar lamp',(x,y,42.88),(x,y,43.06),.06,'W',8)
spin('Truck | beacon',-2.98,AY,42.86,[(0,.14),(.60,.12),(.62,.50),(1.12,.40),(1.16,.12),(1.46,.12)],'C',24);spin('Truck | cap',-2.98,AY,44.28,[(0,.34),(.06,.64),(.12,.66),(.18,.56)],'C',28)
beam('Truck | whip arm',(-2.98,AY,44.18),(-2.31,AY,44.22),.03,'C',6);beam('Truck | whip',(-2.31,AY,44.18),(-2.31,AY,45.5),.022,'C',6)
beam('Truck | halyard pole',(-3.68,AY,37.84),(-3.68,AY,42.84),.045,'C',6)
# ---- halyards
def line(a,b):beam('Signal line',a,b,.011,'C',4)
su,sl=([-11.0,-10.1,-9.2,-8.3],[8.0,7.2,6.4,5.6])
for s,ys,yl in((-1,su,[-10.2,-9.0,-7.9,-6.8]),(1,sl,[8.9,7.9,6.9,5.9])):
 for a,b in zip(ys,yl):line((1.65,a,35.7),(X+.3,b,27.70))
for s,ys in((-1,[-11.5,-10.7,-9.9,-9.1]),(1,[10.4,9.6,8.8,8.0])):
 feet=sorted([p for p in low if p[1]*s>0],key=lambda p:p[0])
 for y,p in zip(ys,feet):line((X,y,27.3),tuple(p))
for y in(-1.55,-1.72):line((-9.4,y,37.8),(-9.0,-.6+ (y+1.6),18.7))
bpy.context.view_layer.update();print('turned',repair({'46'}));m,l=reseat({'46'},.6,2);print('Reseated',len(m),sorted(m)[:30],'left',len(l),l[:20])
# ---- T-22 overlapping coplanar faces: sink the smaller part 7 mm
from shapely.geometry import Polygon as SP
def coplanar():
 F=[]
 for o in visible():
  if col(o).name[:2] not in('25','27','28','29','30','31','32','35','36','37','38','40','45','46','26'):continue
  W=verts(o)-IO
  for p in o.data.polygons:
   if p.area<.25:continue
   w=W[list(p.vertices)];n=np.cross(w[1]-w[0],w[2]-w[1]);L=np.linalg.norm(n)
   if L<1e-6:continue
   n/=L;F.append((n,float(n@w[0]),w,o.name,tuple(round(c,2) for c in o.color[:3])))
 N=np.array([f[0] for f in F]);D=np.array([f[1] for f in F]);T=set();out=[]
 order=np.argsort(D)
 for a in range(len(order)):
  i=order[a];b=a+1
  while b<len(order) and D[order[b]]-D[i]<.003:
   j=order[b];b+=1
   if F[i][3]==F[j][3] or N[i]@N[j]<.99999:continue
   u=np.cross(N[i],[0,0,1.]) if abs(N[i][2])<.9 else np.array([1.,0,0]);u/=np.linalg.norm(u);v=np.cross(N[i],u)
   try:A=SP(np.c_[F[i][2]@u,F[i][2]@v]).buffer(0).intersection(SP(np.c_[F[j][2]@u,F[j][2]@v]).buffer(0)).area
   except Exception:continue
   if A>.15:out.append((round(A,2),F[i][3],F[j][3],N[i].round(2).tolist(),round(D[i],2),F[i][4]==F[j][4]))
 return sorted(out,reverse=True)
for r in range(4):
 R_=coplanar();print('coplanar overlaps',len(R_));done=set()
 for A_,a,b,nv,d_,same in R_:
  oa,ob=bpy.data.objects[a],bpy.data.objects[b];s_=min((oa,ob),key=lambda o:float(np.prod(np.ptp(verts(o),axis=0)+.01)))
  if s_.name in done:continue
  done.add(s_.name);solo(s_);setverts(s_,verts(s_)-np.array(nv)*(.007+.003*r))
 if not R_:break
bpy.context.view_layer.update();after={o.name:sig(o) for o in sc.objects if o.type in('MESH','CAMERA')}
print('Changed',dict(Counter(col(bpy.data.objects[n]).name[:3] for n,s in before.items() if n in bpy.data.objects and after.get(n)!=s)))
save('D07','Mast, yards, masthead and gaff to solved photo points')
