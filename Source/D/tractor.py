"""A/S32A-49 shipboard tow tractor and its start unit, built from code. Used by q01.py and bake_tractor.py.

Local axes: X forward, Y to the tractor's left, Z up, origin on the deck midway between the axles (metres).
Proportions: published 3.53 x 1.86 x 1.02 m, and photos DVIDS 7868476 (side), 8063714 (front), 6560344 and 5966066 (top deck).
build(lod) returns {(part, material): mesh}. lod 'full' has bevels, bolts, links and mesh grilles. lod 'web' is the light shape
that receives a texture baked from the full one."""
import bpy,bmesh,math,numpy as np
from mathutils import Vector,Matrix
S=lambda s:1.72-s                     # s = metres behind the front face, as read from the side photo
W=.93;TOP=1.0;XF,XR=S(.80),S(2.685);RT,RR=.40,.37;YW=.70    # half width, hull top, axles, front and rear tire radius, wheel centre
def hx(h):
 c=np.array([int(h[i:i+2],16) for i in(0,2,4)])/255;return tuple(float(x) for x in np.where(c<=.04045,c/12.92,((c+.055)/1.055)**2.4))
# name: linear colour, roughness, metallic, colour under chipped paint, dirt 0..1, chips 0..1, grain (non-skid bump)
MATS={
'Tractor White':(hx('D3D3CC'),.45,0,hx('5E4634'),.75,.55,0),
'Tractor Deck':(hx('2E2B29'),.93,0,hx('6A4A36'),.65,.6,1),
'Tractor Dark':(hx('1B1D1F'),.7,0,hx('55483E'),.35,.2,0),
'Tractor Steel':(hx('8C8881'),.42,.9,hx('6B4A35'),.6,.3,0),
'Tractor Hook':(hx('242628'),.5,.35,hx('77716A'),.4,.7,0),
'Tractor Tape':(hx('E2970F'),.5,0,hx('CFCFC8'),.45,.5,0),
'Tractor Red':(hx('A5171D'),.45,0,hx('5A4A44'),.4,.6,0),
'Tractor Rim':(hx('D0D0C8'),.5,0,hx('5E4634'),.9,.4,0),
'Tractor Rubber':(hx('1C1C1D'),.88,0,hx('2A2826'),.55,0,0),
'Tractor Seat':(hx('17181A'),.75,0,hx('2C2C2C'),.3,0,0),
'Tractor Lens':(hx('1C4A3A'),.12,0,hx('1C4A3A'),.2,0,0),
'Tractor Lamp':(hx('8A1014'),.18,0,hx('8A1014'),.2,0,0),
'Tractor Stencil':(hx('161616'),.7,0,hx('161616'),0,0,0),
'Chock Orange':(hx('D8760C'),.6,0,hx('8A5A20'),.6,.35,0),
'Chock Yellow':(hx('E3AE0E'),.55,0,hx('6E5A30'),.45,.35,0),
'Chain Steel':(hx('5B4F46'),.6,.75,hx('6A4128'),.5,0,0),
}
class Kit:
 def __init__(k,lod):k.lod=lod;k.full=lod=='full';k.m={};k.tmp=[]
 def bm(k,p,m):return k.m.setdefault((p,m),bmesh.new())
 def put(k,p,m,b,M=None,bev=0,seg=2,ang=30,smooth=False):
  """bevel a temporary bmesh and append it to a part"""
  if M is not None:b.transform(M)
  bmesh.ops.recalc_face_normals(b,faces=list(b.faces))
  if bev and k.full:
   e=[x for x in b.edges if len(x.link_faces)==2 and x.calc_face_angle(0)>math.radians(ang)]
   if e:bmesh.ops.bevel(b,geom=e,offset=bev,segments=seg,profile=.6,affect='EDGES',clamp_overlap=True)
  me=bpy.data.meshes.new('t');b.to_mesh(me);b.free();k.bm(p,m).from_mesh(me);bpy.data.meshes.remove(me)
 # ---- primitives
 def prism(k,p,m,poly,ax,a,b,bev=.004,M=None):
  """polygon extruded along an axis. ax 1: poly is (x,z). ax 2: poly is (x,y). ax 0: poly is (y,z)"""
  g=bmesh.new();L=[]
  for t in(a,b):
   r=[]
   for u,v in poly:q=[u,v];q.insert(ax,t);r.append(g.verts.new(q))
   L.append(r)
  n=len(poly);g.faces.new(L[0]);g.faces.new(L[1][::-1])
  for i in range(n):g.faces.new((L[0][i],L[1][i],L[1][(i+1)%n],L[0][(i+1)%n]))
  k.put(p,m,g,M,bev)
 def box(k,p,m,x,y,z,bev=.004,M=None):
  if m=='Tractor Tape' and not k.full:return          # baked into the web texture
  k.prism(p,m,[(x[0],y[0]),(x[1],y[0]),(x[1],y[1]),(x[0],y[1])],2,z[0],z[1],bev,M)
 def lathe(k,p,m,o,d,prof,seg=24,M=None):
  """profile (distance along d, radius) spun around the axis through o. Ends close on the axis."""
  if not k.full:seg=max(6,seg//2)
  g=bmesh.new();q=Vector(d).normalized().to_track_quat('Z','Y');R=[]
  for u,r in prof:
   if r<1e-6:R.append([g.verts.new(Vector(o)+q@Vector((0,0,u)))]);continue
   R.append([g.verts.new(Vector(o)+q@Vector((r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),u))) for i in range(seg)])
  for a,b in zip(R,R[1:]):
   for i in range(seg):
    j=(i+1)%seg
    if len(a)==1:g.faces.new((a[0],b[j],b[i]))
    elif len(b)==1:g.faces.new((a[i],a[j],b[0]))
    else:g.faces.new((a[i],a[j],b[j],b[i]))
  for r in(R[0],R[-1]):
   if len(r)>1:g.faces.new(r)
  k.put(p,m,g,M)
 def ring(k,p,m,prof,seg=24):
  """closed profile (y, radius) spun around the Y axis: a hollow ring such as a tire"""
  g=bmesh.new();R=[[g.verts.new((r*math.cos(2*math.pi*i/seg),y,r*math.sin(2*math.pi*i/seg))) for i in range(seg)] for y,r in prof]
  for a,b in zip(R,R[1:]+R[:1]):
   for i in range(seg):j=(i+1)%seg;g.faces.new((a[i],a[j],b[j],b[i]))
  k.put(p,m,g)
 def cyl(k,p,m,a,b,r,seg=16,ch=.15,M=None):
  a,b=Vector(a),Vector(b);L=(b-a).length;c=min(r*ch,L/3) if k.full else 0
  k.lathe(p,m,a,b-a,[(0,r-c),(c,r),(L-c,r),(L,r-c)] if c else [(0,r),(L,r)],seg,M)
 def tube(k,p,m,pts,r,seg=8,closed=False,M=None):
  """round bar along a path"""
  if not k.full:seg=max(4,seg//2)
  P=[Vector(q) for q in pts];n=len(P);g=bmesh.new();R=[];up=None
  for i in range(n):
   a=P[(i-1)%n] if closed or i else P[0];b=P[(i+1)%n] if closed or i<n-1 else P[-1];t=(b-a).normalized()
   if up is None:up=t.orthogonal().normalized()
   up=(up-t*up.dot(t)).normalized();s=t.cross(up);R.append([g.verts.new(P[i]+(up*math.cos(2*math.pi*j/seg)+s*math.sin(2*math.pi*j/seg))*r) for j in range(seg)])
  for i in range(n if closed else n-1):
   a,b=R[i],R[(i+1)%n];o=0
   if closed and i==n-1:o=min(range(seg),key=lambda q:(b[q].co-a[0].co).length)
   for j in range(seg):g.faces.new((a[j],a[(j+1)%seg],b[(j+1+o)%seg],b[(j+o)%seg]))
  if not closed:g.faces.new(R[0][::-1]);g.faces.new(R[-1])
  k.put(p,m,g,M)
 def bolt(k,p,m,c,d,r=.011,h=.007):
  if k.full:
   d=Vector(d).normalized();c=Vector(c);k.lathe(p,m,c-d*.002,d,[(0,r*1.5),(.003,r*1.5),(.003,r),(h,r),(h+.002,r*.8)],6 if r<.02 else 12)
 def text(k,p,s,c,right,up,h,m='Tractor Stencil',off=.0012,always=False):
  """flat stencil lettering, c = centre of the text"""
  if not k.full and not always:return
  cu=bpy.data.curves.new('t','FONT');cu.body=s;cu.size=h*1.38;cu.align_x='CENTER';cu.align_y='CENTER';cu.resolution_u=2;cu.extrude=.0006 if k.full else 0
  o=bpy.data.objects.new('t',cu);bpy.context.scene.collection.objects.link(o);dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg));g=bmesh.new();g.from_mesh(me);bpy.data.objects.remove(o);bpy.data.curves.remove(cu);bpy.data.meshes.remove(me)
  bmesh.ops.remove_doubles(g,verts=list(g.verts),dist=1e-6)
  r=Vector(right).normalized();u=Vector(up).normalized();n=r.cross(u);M=Matrix((r,u,n)).transposed().to_4x4();M.translation=Vector(c)+n*off;k.put(p,m,g,M)
 # ---- booleans
 def solid(k,poly,ax,a,b):
  q=Kit('web');q.prism('a','a',poly,ax,a,b,0);return q.m[('a','a')]
 def carve(k,base,cuts):
  """exact booleans, one cutter at a time"""
  sc=bpy.context.scene;me=bpy.data.meshes.new('h');base.to_mesh(me);base.free();o=bpy.data.objects.new('h',me);sc.collection.objects.link(o)
  for c in cuts:
   cm=bpy.data.meshes.new('c');c.to_mesh(cm);c.free();q=bpy.data.objects.new('c',cm);sc.collection.objects.link(q);md=o.modifiers.new('b','BOOLEAN');md.operation='DIFFERENCE';md.object=q;md.solver='EXACT'
   bpy.context.view_layer.update();r=bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()));o.modifiers.clear();o.data=r;bpy.data.objects.remove(q)
  g=bmesh.new();g.from_mesh(o.data);bpy.data.objects.remove(o);bmesh.ops.remove_doubles(g,verts=list(g.verts),dist=1e-5);bmesh.ops.dissolve_limit(g,angle_limit=math.radians(.5),verts=list(g.verts),edges=list(g.edges));return g
def frame(c,n,up=(0,0,1)):
 """matrix with local z along n and local y along up"""
 n=Vector(n).normalized();u=Vector(up);u=(u-n*u.dot(n)).normalized();x=u.cross(n);M=Matrix((x,u,n)).transposed().to_4x4();M.translation=Vector(c);return M
def oval(cx,cz,a,b,n=20):return [(cx+a*math.cos(2*math.pi*i/n),cz+b*math.sin(2*math.pi*i/n)) for i in range(n)]
CH=((S(0),.52),(S(.34),W));CN=Vector((W-.52,.34,0)).normalized()          # front corner cut, plan view, and its outward normal on the left
def corner(t,z,off=0,side=1):
 """point on the cut front corner. t runs from the front face (0) to the side (1)"""
 p=Vector((CH[0][0]+(CH[1][0]-CH[0][0])*t,CH[0][1]+(CH[1][1]-CH[0][1])*t,z))+CN*off;return Vector((p.x,p.y*side,p.z))
def build(lod='full'):
 k=Kit(lod);F=k.full;n=20 if F else 10
 # ================= hull: one solid, cut by booleans
 plan=[(S(0),-.52),(S(0),.52),(S(.34),W),(S(3.12),W),(S(3.12),-W),(S(.34),-W)]
 hull=k.solid(plan,2,.20,TOP)
 fa=[(S(.24),.05),(S(.245),.34),(S(.28),.48),(S(.34),.60),(S(.42),.68),(S(.50),.715),(S(1.06),.715),(S(1.25),.52),(S(1.25),.05)]
 ra=[(S(2.30),.05),(S(2.30),.49),(S(2.46),.715),(S(2.90),.715),(S(3.07),.52),(S(3.07),.05)]
 ca=[(S(.30),.05),(S(.30),.86),(S(1.25),.86),(S(1.25),.05)];cb=[(S(2.30),.05),(S(2.30),.49),(S(2.36),.56),(S(2.36),.80),(S(3.07),.80),(S(3.07),.05)]   # room for the tires behind the skin
 cuts=[]
 for sd in(-1,1):
  for a,c_ in((fa,ca),(ra,cb)):cuts.append(k.solid(a,1,*sorted((sd*.80,sd*1.2))));cuts.append(k.solid(c_,1,*sorted((sd*.48,sd*.868))))
 well=[(S(1.39),1.2),(S(1.41),.87),(S(1.52),.70),(S(1.36),.46),(S(1.36),.27),(S(2.22),.27),(S(2.22),.49),(S(2.31),.61),(S(2.31),1.2)]
 cuts.append(k.solid(well,1,-.06,1.2))
 cuts.append(k.solid([(-.27,.46),(.27,.46),(.27,.955),(-.27,.955)],0,S(.075),S(-.1)))      # grille opening
 SH=[(sx,sd) for sd in(-1,1) for sx in(.69,2.66)]                                        # tie-down shackles
 for sx,sd in SH:cuts.append(k.solid([(S(sx-.085),.735),(S(sx+.085),.735),(S(sx+.085),.965),(S(sx-.085),.965)],1,*sorted((sd*(W-.055),sd*1.2))))
 if F:
  for sd in(-1,1):
   cuts.append(k.solid(oval(sd*.405,.60,.036,.058,24),0,S(.16),S(-.1)))                   # tie-down openings, front face
   cuts.append(k.solid(oval(S(1.21),.905,.034,.034,20),1,*sorted((sd*.80,sd*1.2))))
   for sx in(2.88,2.985):cuts.append(k.solid(oval(S(sx),.885,.026,.045,20),1,*sorted((sd*.86,sd*1.2))))
   for t,z,a,b,d in((.60,.60,.036,.058,.14),):
    g=bmesh.new();M=frame(corner(t,z,.05,sd),(CN.x,CN.y*sd,0));v=[[g.verts.new(M@Vector((x,y,w))) for x,y in oval(0,0,a,b,24)] for w in(0,-.05-d)];g.faces.new(v[0]);g.faces.new(v[1][::-1])
    for i in range(24):g.faces.new((v[0][i],v[1][i],v[1][(i+1)%24],v[0][(i+1)%24]))
    bmesh.ops.recalc_face_normals(g,faces=list(g.faces));cuts.append(g)
  cuts.append(k.solid([(S(1.62),.36),(S(2.14),.36),(S(2.14),.66),(S(1.62),.66)],1,-1.2,-W+.012))   # right side access door
 k.put('Body','Tractor White',k.carve(hull,cuts),None,.006,2,28)
 # dark lining of the openings
 if F:
  for sd in(-1,1):
   k.box('Body','Tractor Dark',(S(.158),S(.150)),sorted((sd*.36,sd*.45)),(.53,.67),0)
   k.box('Body','Tractor Dark',(S(1.27),S(1.15)),sorted((sd*.805,sd*.812)),(.86,.95),0)
   k.box('Body','Tractor Lens',(S(3.03),S(2.85)),sorted((sd*.866,sd*.880)),(.83,.94),0)
   M=frame(corner(.60,.60,-.135,sd),(CN.x,CN.y*sd,0));k.box('Body','Tractor Dark',(-.05,.05),(-.07,.07),(0,.008),0,M)
 # ================= grille
 k.box('Body','Tractor Dark',(S(.074),S(.066 if F else .008)),(-.268,.268),(.462,.953),0)
 fr=[((-.27,-.25),(.46,.955)),((.25,.27),(.46,.955)),((-.25,.25),(.46,.48)),((-.25,.25),(.935,.955))]
 for y,z in fr:k.box('Body','Tractor Hook',(S(.03),S(-.012)),y,z,.002)
 if F:
  for i in range(17):y=-.24+i*.03;k.box('Body','Tractor Hook',(S(.022),S(.006)),(y-.0025,y+.0025),(.48,.935),0)
  for i in range(22):z=.495+i*.02;k.box('Body','Tractor Hook',(S(.010),S(-.002)),(-.25,.25),(z-.0022,z+.0022),0)
  k.box('Body','Tractor Steel',(S(.004),S(-.008)),(-.135,.135),(.755,.825),.002)              # blank name plate
  for y in(-.12,.12):k.bolt('Body','Tractor Dark',(S(-.008),y,.79),(1,0,0),.005,.003)
 # ================= corner lights behind a perforated guard, on the cut corners
 for sd in(-1,1):
  M=frame(corner(.42,.865,0,sd),(CN.x,CN.y*sd,0));B=lambda m,x,y,z,b=.003:k.box('Body',m,x,y,z,b,M)
  for x,y in(((-.085,-.062),(-.09,.09)),((.062,.085),(-.09,.09)),((-.062,.062),(-.09,-.066)),((-.062,.062),(.066,.09))):B('Tractor Rim',x,y,(-.004,.022))
  B('Tractor Lens',(-.064,.064),(-.068,.068),(-.003,.004 if F else .012),0)
  if F:
   for i in range(-3,4):
    for q in(-1,1):   # diamond mesh, clipped to the window
     pts=[(x,q*(x-i*.036)) for x in np.linspace(-.062,.062,40) if abs(q*(x-i*.036))<=.066]
     if len(pts)>4:a,b=pts[0],pts[-1];k.tube('Body','Tractor Rim',[M@Vector((*a,.010+.003*q)),M@Vector((*b,.010+.003*q))],.0036,5)
   for x in(-.074,.074):
    for y in(-.078,.078):k.bolt('Body','Tractor Steel',M@Vector((x,y,.022)),M.to_3x3()@Vector((0,0,1)),.006,.003)
 # ================= tie-down shackles
 for sx,sd in SH:
  x=S(sx);y=sd*(W-.055)
  k.cyl('Body','Tractor White',(x-.040,y+sd*.030,.905),(x+.040,y+sd*.030,.905),.026,14)
  k.box('Body','Tractor White',(x-.028,x+.028),sorted((y-sd*.004,y+sd*.03)),(.880,.945),.003)
  arc=[(x+.052*math.cos(a),y+sd*.034,.832+.052*math.sin(a)) for a in np.linspace(math.pi,2*math.pi,n//2+1)]
  k.tube('Body','Tractor Red',[(x-.052,y+sd*.034,.860)]+arc+[(x+.052,y+sd*.034,.860)],.0165,10)
  for e in(-.052,.052):k.cyl('Body','Tractor White',(x+e,y+sd*.034,.856),(x+e,y+sd*.034,.918),.017,10)
 # ================= reflective tape
 T='Tractor Tape';t=.0012
 for sd in(-1,1):
  yy=lambda a,b:sorted((sd*a,sd*b))
  k.box('Body',T,(S(0)-.001,S(0)+t),yy(.40,.515),(.945,.994),0);k.box('Body',T,(S(0)-.001,S(0)+t),yy(.455,.515),(.86,.945),0);k.box('Body',T,(S(0)-.001,S(0)+t),yy(.36,.515),(.215,.275),0)
  M=lambda q,z:frame(corner(q,z,0,sd),(CN.x,CN.y*sd,0))
  k.box('Body',T,(-.055,.055),(-.026,.026),(-.001,t),0,M(.12,.968));k.box('Body',T,(-.03,.03),(-.05,.05),(-.001,t),0,M(.07,.90));k.box('Body',T,(-.075,.075),(-.030,.030),(-.001,t),0,M(.17,.245))
  for a,b,z0,z1 in((.80,.92,.945,.992),(1.26,1.355,.215,.27),(2.235,2.295,.215,.33),(3.073,3.115,.215,.33),(3.00,3.112,.945,.992),(3.06,3.112,.86,.945)):
   if not(sd>0 and a==1.26 and 0):k.box('Body',T,(S(b),S(a)),yy(W-.001,W+t),(z0,z1),0)
 # ================= top deck: non-skid plates with a gap, recessed latches, hinges and a filler cap
 D='Tractor Deck';z=(TOP-.002,TOP+.016)
 plates=[[(S(.03),-.50),(S(.03),-.02),(S(.68),-.02),(S(.68),-W+.03),(S(.355),-W+.03)],[(S(.03),.50),(S(.355),W-.03),(S(.68),W-.03),(S(.68),-.01),(S(.03),-.01)],
  [(S(.69),-W+.03),(S(.69),-.08),(S(1.40),-.08),(S(1.40),-W+.03)],[(S(.69),-.07),(S(.69),W-.03),(S(1.355),W-.03),(S(1.355),-.07)],
  [(S(1.41),-W+.03),(S(1.41),-.085),(S(1.93),-.085),(S(1.93),-W+.03)],[(S(1.94),-W+.03),(S(1.94),-.085),(S(2.46),-.085),(S(2.46),-W+.03)],
  [(S(2.47),-W+.03),(S(2.47),-.01),(S(3.09),-.01),(S(3.09),-W+.03)],[(S(2.35),.0),(S(2.35),W-.03),(S(3.09),W-.03),(S(3.09),.0)]]
 if F:
  LT=[(S(.36),-.30),(S(.36),.30),(S(1.05),-.62),(S(1.05),.60),(S(1.68),-.78),(S(2.20),-.78),(S(2.76),-.45),(S(2.72),.45)]
  for poly,(lx,ly) in zip(plates,LT):
   h=k.carve(k.solid(poly,2,*z),[k.solid([(lx-.075,ly-.045),(lx+.075,ly-.045),(lx+.075,ly+.045),(lx-.075,ly+.045)],2,TOP+.006,TOP+.1)]);k.put('Body',D,h,None,.003,2)
   k.cyl('Body','Tractor Hook',(lx-.045,ly,TOP+.012),(lx+.045,ly,TOP+.012),.0075,8);k.cyl('Body','Tractor Hook',(lx+.05,ly,TOP+.004),(lx+.05,ly,TOP+.013),.014,12)
   for a in(-.064,.064):
    for b in(-.034,.034):k.bolt('Body','Tractor Steel',(lx+a,ly+b,TOP+.006),(0,0,1),.005,.003)
  for a,b,y in((.12,.30,-.015),(.44,.62,-.015),(.80,.95,-.075),(1.15,1.30,-.075),(2.55,2.70,-.005),(2.85,3.0,-.005)):
   k.cyl('Body','Tractor Steel',(S(a),y,TOP+.017),(S(b),y,TOP+.017),.0085,10)
  for poly in plates:
   c=np.mean(poly,0)
   for q in poly:
    v=c-np.array(q);v=np.array(q)+v/np.linalg.norm(v)*.045;k.bolt('Body','Tractor Steel',(*v,TOP+.016),(0,0,1),.008,.004)
 else:
  for poly in plates:k.prism('Body',D,poly,2,*z)
 k.lathe('Body','Tractor Hook',(S(1.80),-.62,TOP+.012),(0,0,1),[(0,.075),(.012,.075),(.016,.068),(.016,0)],24)
 k.lathe('Body','Tractor Lens',(S(1.80),-.62,TOP+.028),(0,0,1),[(0,.058),(.014,.058),(.018,.05),(.018,0)],20)
 # ================= cockpit
 P='Body';dk='Tractor Dark'
 k.box(P,D,(S(2.215),S(1.365)),(-.055,W-.03),(.268,.282),.002)                              # floor mat
 k.box(P,'Tractor White',(S(2.212),S(1.76)),(.20,.80),(.28,.50),.008)                         # seat box
 k.box(P,dk,(S(2.12),S(1.88)),(.799,.806),(.315,.465),.002)
 if F:
  for i in range(5):k.box(P,'Tractor Hook',(S(2.11),S(1.89)),(.805,.812),(.335+i*.026,.345+i*.026),.001)
  for x in(1.80,2.175):
   for zz in(.31,.47):k.bolt(P,'Tractor Steel',(S(x),.80,zz),(0,1,0),.007,.004)
 # seat: cushion and back with padded rolls
 k.box(P,'Tractor Seat',(S(2.17),S(1.755)),(.26,.74),(.50,.575),.022);k.box(P,'Tractor Seat',(S(2.15),S(1.79)),(.31,.69),(.56,.605),.02)
 M=Matrix.Translation((S(2.185),.50,.60))@Matrix.Rotation(math.radians(-9),4,'Y');k.box(P,'Tractor Seat',(-.045,.03),(-.23,.23),(0,.46),.024,M)
 for y in(-.18,.18):k.box(P,'Tractor Seat',(.02,.055),(y-.045,y+.045),(.04,.42),.016,M)
 k.box(P,'Chock Yellow',(-.052,-.046),(-.20,.20),(.30,.42),.002,M)
 # dash, gauges, column and wheel
 k.prism(P,dk,[(S(1.395),.985),(S(1.415),.865),(S(1.50),.725),(S(1.47),.72),(S(1.38),.86),(S(1.37),.985)],1,.02,W-.06,.002)
 nd=Vector((-1,0,.60)).normalized();Md=frame((S(1.462),.50,.795),nd)
 for i,(u,r) in enumerate(((-.30,.036),(-.20,.036),(.20,.036),(.29,.028))):
  c=Md@Vector((u,0,0));k.lathe(P,'Tractor Steel',c-nd*.01,nd,[(0,r),(.022,r),(.024,r*.88),(.020,r*.86),(.020,0)],20)
  if F:k.lathe(P,'Tractor White',c+nd*.0105,nd,[(0,r*.8),(.001,r*.8),(.001,0)],16);k.box(P,'Tractor Red',(-.0012,.0012),(-.004,r*.62),(.012,.0135),0,Md@Matrix.Translation((u,0,0))@Matrix.Rotation(.7-i*.6,4,'Z'))
 if F:
  for i in range(6):c=Md@Vector((-.36+i*.03,-.055,0));k.cyl(P,'Tractor Red' if i==2 else 'Tractor Hook',c,c+nd*.022,.007,8)
 a=Vector((S(1.47),.48,.62));b=Vector((S(1.66),.48,.925));ax=(b-a).normalized();k.cyl(P,dk,a-ax*.30,b,.024,14);k.cyl(P,'Tractor Hook',a+ax*.12,a+ax*.24,.035,14)
 M=frame(b,ax,(0,1,0));R=.195;N=36 if F else 16;k.tube(P,'Tractor Seat',[M@Vector((R*math.cos(q),R*math.sin(q),.02)) for q in np.linspace(0,2*math.pi,N,endpoint=False)],.0135,10,True)
 for q in(math.pi/2,math.pi*7/6,math.pi*11/6):k.tube(P,'Tractor Hook',[M@Vector((.02*math.cos(q),.02*math.sin(q),0)),M@Vector((.10*math.cos(q),.10*math.sin(q),.004)),M@Vector((R*math.cos(q),R*math.sin(q),.02))],.009,8)
 k.lathe(P,dk,b-ax*.012,ax,[(0,.04),(.02,.042),(.034,.03),(.034,0)],18)
 # pedals, levers, rail
 for y,w in((.30,.05),(.62,.075)):
  k.box(P,'Tractor Hook',(-.006,.006),(-w/2,w/2),(0,.13),.003,Matrix.Translation((S(1.47),y,.33))@Matrix.Rotation(math.radians(-32),4,'Y'));k.tube(P,'Tractor Hook',[(S(1.47),y,.36),(S(1.40),y,.44)],.008,6)
 for y,h in((.06,.80),(.11,.74)):k.tube(P,'Tractor Steel',[(S(1.95),y,.28),(S(1.90),y,h-.14),(S(1.86),y,h)],.009,8);k.lathe(P,dk,(S(1.86),y,h-.01),(.2,0,1),[(0,.012),(.02,.022),(.04,.018),(.048,0)],14)
 k.tube(P,'Tractor Hook',[(S(1.98),.86,.30),(S(1.98),.86,.60),(S(2.01),.86,.63),(S(2.28),.86,.655),(S(2.33),.86,.665)],.013,10)
 k.lathe(P,'Tractor Red',(S(2.12),.05,.29),(0,0,1),[(0,.05),(.24,.05),(.28,.026),(.30,.026),(.30,.02),(.33,.02),(.33,0)],18)   # extinguisher
 k.tube(P,dk,[(S(2.12),.05,.60),(S(2.07),.09,.60),(S(2.06),.11,.50),(S(2.06),.11,.36)],.008,8)
 # ================= running gear under the hull
 for x,q in((XF,RT),(XR,RR)):
  k.cyl(P,dk,(x,-.60,q),(x,.60,q),.075,14);k.lathe(P,dk,(x,-.16,q),(0,1,0),[(0,.10),(.06,.17),(.26,.17),(.32,.10)],18)
 k.box(P,dk,(S(3.0),S(.3)),(-.34,.34),(.17,.21),.004)
 if F:
  for sd in(-1,1):
   k.cyl(P,'Tractor Steel',(XF-.13,sd*.40,RT+.02),(XF-.13,sd*.56,RT+.02),.018,10);k.tube(P,dk,[(XF+.10,sd*.45,RT+.30),(XF+.10,sd*.47,RT+.06)],.03,10)
   for i in range(5):k.lathe(P,'Tractor Steel',(XF+.10,sd*.455,RT+.08+i*.04),(0,0,1),[(0,.040),(.012,.044),(.024,.040)],14)
 # ================= front hook and right side door
 def pintle(p,x,zc,d):
  """plate, body, open jaw and latch. d is +1 forward or -1 aft"""
  d=d*.82;X=lambda a,b:sorted((x+d*a,x+d*b));k.box(p,'Tractor Hook',X(-.004,.022),(-.125,.125),(zc-.085,zc+.085),.005)
  if F:
   for y in(-.095,.095):
    for q in(-.055,.055):k.bolt(p,'Tractor Steel',(x+d*.022,y,zc+q),(d,0,0),.015,.014)
  k.box(p,'Tractor Hook',X(.02,.10),(-.045,.045),(zc-.05,zc+.045),.012)
  jaw=[(x+d*a,zc+b) for a,b in((.09,-.05),(.20,-.062),(.245,-.035),(.25,.035),(.215,.045),(.205,-.005),(.175,-.022),(.14,-.012),(.13,.03),(.09,.045))]
  k.prism(p,'Tractor Hook',jaw,1,-.036,.036,.006);k.prism(p,'Tractor Hook',[(x+d*a,zc+b) for a,b in((.08,.05),(.13,.085),(.21,.075),(.245,.045),(.215,.038),(.15,.05),(.10,.035))],1,-.022,.022,.005)
  k.cyl(p,'Tractor Steel',(x+d*.10,-.052,zc+.06),(x+d*.10,.052,zc+.06),.011,10)
  k.tube(p,'Tractor Hook',[(x+d*.12,0,zc+.08),(x+d*.10,0,zc+.12),(x+d*.13,0,zc+.145),(x+d*.165,0,zc+.125),(x+d*.16,0,zc+.085)],.007,8)
 pintle('Body',S(0),.30,1);pintle('Rear',S(3.12),.36,-1)
 if F:
  k.box(P,'Tractor White',(S(2.125),S(1.635)),(-W-.002,-W+.013),(.375,.645),.004)
  for x in(1.72,2.04):k.cyl(P,'Tractor Steel',(S(x)-.04,-W-.004,.652),(S(x)+.04,-W-.004,.652),.007,8)
  k.cyl(P,'Tractor Hook',(S(1.88),-W+.005,.41),(S(1.88),-W-.012,.41),.02,16)
  for i in range(7):k.box(P,'Tractor White',(-.16,.16),(-.010,.004),(-.006,.004),0,Matrix.Translation((S(1.88),-W-.002,.50+i*.017))@Matrix.Rotation(math.radians(28),4,'X'))
 # ================= rear of the short tractor: lamps and bumpers
 for sd in(-1,1):
  c=(S(3.12),sd*.72,.78);k.lathe('Rear','Tractor Hook',c,(-1,0,0),[(0,.062),(.03,.062),(.036,.055),(.028,.052),(.028,0)],22);k.lathe('Rear','Tractor Lamp',(c[0]-.02,c[1],c[2]),(-1,0,0),[(0,.05),(.012,.046),(.020,.025),(.022,0)],20)
  k.box('Rear','Tractor Rubber',(S(3.165),S(3.118)),sorted((sd*.46,sd*.60)),(.26,.52),.01)
  k.box('Rear','Tractor Tape',(S(3.1212),S(3.118)),sorted((sd*.66,sd*.915)),(.215,.265),0)
 # ================= stencils
 bl='Tractor Stencil'
 for sd in(-1,1):
  r=(-sd,0,0);up=(0,0,1);y=sd*W
  for sx in(.69,2.66):k.text(P,'TIE DOWN',(S(sx+.17),y,.775),r,up,.016)
  k.text(P,'NO STEP',(S(1.28),y,.955),r,up,.014);k.text(P,'TIRES 145 PSI',(S(1.14),y,.755),r,up,.014)
  k.text(P,'FORK LIFT',(S(1.305),y,.36),(0,0,1),(sd,0,0),.015)
  k.text(P,'TIE DOWN',corner(.60,.515,0,sd),(-CN.y*1,CN.x*sd,0) if sd>0 else (CN.y,CN.x,0),up,.014)
 k.text(P,'5 MPH',(S(0),.455 if 0 else -.42,.42),(0,1,0),(0,0,1),.026);k.text(P,'JP-5',(S(1.80),-.50,TOP+.016),(0,-1,0),(1,0,0),.03,'Tractor White')
 # ================= start unit on its L-shaped frame
 U='Start';w=.86
 h=k.solid([(S(3.125),.235),(S(3.125),.96),(S(3.86),.96),(S(3.86),.52),(S(3.97),.50),(S(3.97),.235)],1,-w,w);cc=[]
 if F:
  for sd in(-1,1):
   cc.append(k.solid([(S(3.150),.94),(S(3.150),.47),(S(3.205),.405),(S(3.78),.405),(S(3.835),.47),(S(3.835),.94)],1,*sorted((sd*(w-.008),sd*1.2))))
   cc.append(k.solid(oval(S(3.18),.335,.032,.036,20),1,*sorted((sd*(w-.05),sd*1.2))))
   cc.append(k.solid(oval(S(3.93),.41,.024,.03,16),1,*sorted((sd*(w-.05),sd*1.2))))
  cc.append(k.solid([(-.62,.60),(.02,.60),(.02,.90),(-.62,.90)],0,S(3.80),S(4.2)))
 k.put(U,'Tractor White',k.carve(h,cc) if cc else h,None,.006,2)
 if F:
  for sd in(-1,1):
   k.prism(U,'Tractor White',[(S(3.157),.932),(S(3.157),.472),(S(3.209),.412),(S(3.776),.412),(S(3.828),.472),(S(3.828),.932)],1,*sorted((sd*(w-.010),sd*(w-.001))),.003)
   k.box(U,dk,(S(3.225),S(3.135)),sorted((sd*(w-.052),sd*(w-.046))),(.29,.38),0);k.box(U,'Tractor Lamp',(S(3.96),S(3.90)),sorted((sd*(w-.045),sd*(w-.030))),(.375,.445),0)
   for x in(3.24,3.73):k.cyl(U,'Tractor Steel',(S(x)-.045,sd*w,.936),(S(x)+.045,sd*w,.936),.007,8)
   for x in(3.30,3.68):k.box(U,'Tractor Steel',(S(x)-.02,S(x)+.02),sorted((sd*(w-.002),sd*(w+.006))),(.43,.455),.002)
  for i in range(12):z0=.62+i*.023;k.prism(U,'Tractor Dark',[(S(3.802),z0),(S(3.835),z0-.012),(S(3.838),z0-.008),(S(3.805),z0+.006)],1,-.61,.01,0)
  k.box(U,dk,(S(3.803),S(3.798)),(-.62,.02),(.60,.90),0)
 for sd in(-1,1):   # lid handle
  k.tube(U,'Tractor White',[(S(3.30),sd*(w-.02),.955),(S(3.30),sd*(w+.022),.955),(S(3.32),sd*(w+.028),.955),(S(3.66),sd*(w+.028),.955),(S(3.68),sd*(w+.022),.955),(S(3.68),sd*(w-.02),.955)],.011,8)
  k.box(U,T,(S(3.62),S(3.30)),sorted((sd*(w-.035),sd*(w-.005))),(.958,.9625),0);k.box(U,T,(S(3.97)-t,S(3.968)),sorted((sd*.70,sd*.855)),(.245,.30),0)
 k.box(U,'Tractor White',(S(3.84),S(3.14)),(-w+.02,w-.02),(.955,.975),.004)                 # lid
 k.box(U,dk,(S(3.50),S(3.20)),(-.70,-.10),(.973,.982),.002)
 if F:
  for i in range(19):y=-.685+i*.0315;k.box(U,'Tractor Hook',(S(3.49),S(3.21)),(y,y+.007),(.980,.994),.0015)
  for x in(3.17,3.80):
   for y in(-.80,-.40,0,.40,.80):k.bolt(U,'Tractor Steel',(S(x),y,.975),(0,0,1),.008,.004)
 k.lathe(U,'Tractor Steel',(S(3.45),.42,.965),(0,0,1),[(0,.135),(.018,.135),(.018,.105),(.075,.105),(.085,.112),(.085,.095),(.02,.092),(.02,0)],28)   # exhaust
 if F:
  for a in range(0,360,45):q=math.radians(a);k.bolt(U,'Tractor Steel',(S(3.45)+.12*math.cos(q),.42+.12*math.sin(q),.983),(0,0,1),.007,.004)
  for i in range(-2,3):k.tube(U,dk,[(S(3.45)+math.sqrt(.092**2-(i*.03)**2),.42+i*.03,1.040),(S(3.45)-math.sqrt(.092**2-(i*.03)**2),.42+i*.03,1.040)],.004,6)
 # air hose coiled behind the left side, held by a tubular guard
 c=Vector((S(3.93),.46,.735));turns=2.6;N=int(turns*(34 if F else 12));pts=[c+Vector((.055*math.cos(0)-.035+.075*(i/N)*-1,.185*math.cos(2*math.pi*turns*i/N),.185*math.sin(2*math.pi*turns*i/N))) for i in range(N+1)]
 k.tube(U,'Tractor Rubber',pts+[pts[-1]+Vector((-.01,.06,-.06))],.036,12)
 if F:
  for i in range(0,N,1):a=pts[i];b=pts[i+1];d=(b-a).normalized();k.lathe(U,'Tractor Rubber',a,d,[(0,.036),(.005,.0415),(.010,.0415),(.015,.036)],12)
 k.lathe(U,'Tractor Steel',pts[-1]+Vector((-.01,.06,-.06)),(0,.7,-.7),[(-.01,.040),(.03,.045),(.09,.045),(.09,.035),(.05,.03),(.05,0)],16)
 g=[(S(3.86),.13,.90),(S(4.02),.13,.90),(S(4.055),.13,.87),(S(4.055),.13,.56),(S(4.03),.13,.52),(S(3.95),.13,.50)]
 for y in(.13,.80):k.tube(U,'Tractor White',[(a,y,q) for a,_,q in g],.017,10)
 for q in(.80,):k.tube(U,'Tractor White',[(S(4.055),.13,q),(S(4.055),.80,q)],.014,10)
 for sd in(-1,1):c=(S(3.97),sd*.62,.40);k.lathe(U,'Tractor Hook',c,(-1,0,0),[(0,.055),(.03,.055),(.036,.048),(.028,.045),(.028,0)],20);k.lathe(U,'Tractor Lamp',(c[0]-.02,c[1],c[2]),(-1,0,0),[(0,.044),(.012,.04),(.02,0)],18)
 k.box(U,dk,(S(3.905),S(3.858)),(-.80,-.665),(.62,.88),.006)                               # control box
 if F:
  for i in range(3):k.cyl(U,('Tractor Red','Chock Yellow','Tractor Lens')[i],(S(3.904),-.732,.84-i*.05),(S(3.922),-.732,.84-i*.05),.013,12)
 pintle(U,S(3.97),.335,-1)
 for sd in(-1,1):k.text(U,'AIR START UNIT',(S(3.485),sd*w-(0 if sd>0 else 0),.70),(-sd,0,0),(0,0,1),.030);k.text(U,'HOT EXHAUST',(S(3.485),sd*w,.61),(-sd,0,0),(0,0,1),.022,'Tractor Red')
 T_=globals()['RT']
 # ================= wheels, each around its own centre, outer face toward +Y
 def wheel(p,rear):
  hw=.150;RT=RR if rear else T_;r0=.262 if not rear else .245;sg=56 if F else 24
  if F:
   prof=[(-hw+.02,r0-.012),(-hw+.004,r0+.012),(-hw,r0+.05),(-hw+.002,RT-.055),(-hw+.012,RT-.022),(-hw+.030,RT-.004)]
   for y in(-.078,-.026,.026,.078):prof+=[(y-.0075,RT),(y-.006,RT-.013),(y+.006,RT-.013),(y+.0075,RT)]
   prof+=[(hw-.030,RT-.004),(hw-.012,RT-.022),(hw-.002,RT-.055),(hw,r0+.05),(hw-.004,r0+.012),(hw-.02,r0-.012)]
  else:prof=[(-hw+.02,r0-.012),(-hw,r0+.05),(-hw+.012,RT-.022),(-hw+.030,RT),(hw-.030,RT),(hw-.012,RT-.022),(hw,r0+.05),(hw-.02,r0-.012)]
  k.ring(p,'Tractor Rubber',prof,sg)
  R='Tractor Rim';rim=[(-.10,0),(-.10,r0-.03),(-.125,r0-.012),(-.135,r0+.010),(-.128,r0+.012),(.128,r0+.012),(.138,r0+.012),(.140,r0-.004),(.126,r0-.016),(.085,r0-.036),(.050,r0-.060),(.040,.155),(.052,.125),(.052,0)] if not rear else [(-.10,0),(-.10,r0-.03),(-.135,r0+.010),(.128,r0+.012),(.138,r0+.012),(.140,r0-.004),(.126,r0-.016),(.060,r0-.030),(.048,.19),(.048,0)]
  k.lathe(p,R,(0,0,0),(0,1,0),rim,40 if F else 24)
  if rear:
   k.lathe(p,'Tractor Hook',(0,.046,0),(0,1,0),[(0,.178),(.045,.178),(.058,.165),(.066,.12),(.080,.115),(.080,0)],36);bc,br,nb=.150,.013,10;yo=.104
  else:
   k.lathe(p,'Tractor Hook',(0,.050,0),(0,1,0),[(0,.082),(.055,.080),(.064,.070),(.064,.045),(.082,.042),(.086,.034),(.086,0)],30);bc,br,nb=.118,.014,6;yo=.050
  if F:
   for i in range(nb):a=2*math.pi*i/nb;k.lathe(p,'Tractor Steel',(bc*math.cos(a),yo-.004,bc*math.sin(a)),(0,1,0),[(0,br*1.7),(.005,br*1.7),(.005,br*1.15),(.022,br*1.15),(.024,br*.7),(.036,br*.65),(.037,0)],6)
   if not rear:
    for i in range(6):a=2*math.pi*(i+.5)/6;k.lathe(p,'Tractor Dark',(.185*math.cos(a),.0385,.185*math.sin(a)),(0,1,0),[(0,.020),(.006,.020),(.006,0)],16)
   k.tube(p,'Tractor Steel',[(0,.10,r0-.045),(0,.135,r0-.035)],.006,8)
 wheel('WheelF',False);wheel('WheelR',True)
 # ================= loose gear: chocks and a chain pile
 def chock(p,M):
  for y in(-.31,.31):
   prof=[(-.21,0),(-.21,.085),(-.17,.13),(.17,.13),(.21,.085),(.21,0)];k.prism(p,'Chock Orange',prof,1,y-.075,y+.075,.008,M)
   if F:
    for i in range(9):
     for j in range(3):k.lathe(p,'Chock Orange',M@Vector((-.15+i*.0375,y-.045+j*.045,.129)),M.to_3x3()@Vector((0,0,1)),[(0,.016),(.004,.013),(.004,0)],8)
    for s_ in(-1,1):
     for i in range(4):q=.022+i*.018;k.box(p,'Chock Orange',(s_*.213-.004,s_*.213+.004),(y-.066,y+.066),(q,q+.008),.001,M)
  k.box(p,'Chock Yellow',(-.03,.03),(-.60,.42),(.045,.105),.006,M)
  if F:
   k.box(p,dk,(-.021,.021),(-.6015,-.598),(.054,.096),0,M)
   for y in(-.225,.225):k.bolt(p,'Tractor Steel',M@Vector((0,y,.105)),(0,0,1),.011,.012)
 k.z0=TOP+.016
 chock('LoadA',Matrix.Translation((S(1.05),-.30,k.z0))@Matrix.Rotation(math.radians(6),4,'Z'));chock('LoadA',Matrix.Translation((S(1.72),-.47,k.z0+.0))@Matrix.Rotation(math.radians(91),4,'Z')@Matrix.Rotation(0,4,'X')) if 0 else None
 chock('LoadB',Matrix.Translation((S(.46),.10,k.z0))@Matrix.Rotation(math.radians(97),4,'Z'));chock('LoadB',Matrix.Translation((S(2.76),-.25,k.z0))@Matrix.Rotation(math.radians(-4),4,'Z'))
 rnd=np.random.default_rng(49);q=Vector((S(2.76),.42,k.z0+.014));path=[]
 for i in range(150):a=i*.33;path.append(Vector((S(2.76)+(.05+.11*rnd.random()**.5)*1.15*math.cos(a)+rnd.normal(0,.008),.42+(.05+.13*rnd.random()**.3)*math.sin(a),k.z0+.012+.055*(i/150)*(1-.3*math.sin(a*2)))))
 if F:chain(k,'LoadA',path[::1],.0062,.036)
 else:k.lathe('LoadA','Chain Steel',(S(2.76),.42,k.z0-.002),(0,0,1),[(0,.19),(.03,.175),(.055,.12),(.062,0)],18)
 return k
def chain(k,p,path,r=.0065,pitch=.040,m='Chain Steel'):
 """alternating stadium links along a path"""
 P=[Vector(q) for q in path];L=[0]
 for a,b in zip(P,P[1:]):L.append(L[-1]+(b-a).length)
 n=max(1,int(L[-1]/pitch));up=None
 def at(d):
  i=min(max(np.searchsorted(L,d)-1,0),len(P)-2);t=(d-L[i])/max(L[i+1]-L[i],1e-9);return P[i].lerp(P[i+1],min(max(t,0),1))
 h=pitch/2+r*1.0;w=pitch*.36
 for i in range(n):
  a=at(i*pitch);b=at((i+1)*pitch);d=(b-a)
  if d.length<1e-6:continue
  M=frame((a+b)/2,Vector((0,0,1)) if abs(d.normalized().z)<.9 else Vector((1,0,0)),d)@Matrix.Rotation(math.pi/2*(i%2),4,'Y')
  if k.full:
   e=h-w;pts=[(w*math.cos(q),e+w*math.sin(q)) for q in np.linspace(0,math.pi,5)]+[(w*math.cos(q),-e+w*math.sin(q)) for q in np.linspace(math.pi,2*math.pi,5)];k.tube(p,m,[M@Vector((x,y,0)) for x,y in pts],r,5,True)
  else:k.box(p,m,(-w-r,w+r),(-h,h),(-r*1.2,r*1.2),0,M)
def to_mesh(b,name,ang=32):
 me=bpy.data.meshes.new(name);bmesh.ops.triangulate(b,faces=[f for f in b.faces if len(f.verts)>4]);b.to_mesh(me);me.shade_smooth();me.set_sharp_from_angle(angle=math.radians(ang));return me
def tris(k):
 from collections import Counter
 c=Counter()
 for (p,m),b in k.m.items():c[p]+=sum(len(f.verts)-2 for f in b.faces)
 return dict(c)
# ---- worn paint: chips on edges, dirt in corners, streaks and blotches. Cycles nodes, no image files
def material(name):
 m=bpy.data.materials.get(name)
 if m:return m
 col,ro,me,under,dirt,chip,grain=MATS[name];m=bpy.data.materials.new(name);m.use_nodes=True;m.use_fake_user=True;m.diffuse_color=(*col,1);m.roughness=ro;m.metallic=me;t=m.node_tree;N=t.nodes;ln=t.links.new
 b=next(x for x in N if x.type=='BSDF_PRINCIPLED');b.location=(900,0)
 def nd(ty,x,y,**q):
  a=N.new('ShaderNode'+ty);a.location=(x,y)
  for u,v in q.items():setattr(a,u,v)
  return a
 def math_(op,a,c,x,y,cl=True):
  q=nd('Math',x,y,operation=op,use_clamp=cl)
  for i,v in enumerate((a,c)):
   if v is None:continue
   if isinstance(v,(int,float)):q.inputs[i].default_value=v
   else:ln(v,q.inputs[i])
  return q.outputs[0]
 def ramp(v,a,c,x,y):q=nd('MapRange',x,y,interpolation_type='SMOOTHSTEP');q.inputs[1].default_value=a;q.inputs[2].default_value=c;ln(v,q.inputs[0]);return q.outputs[0]
 co=nd('TexCoord',-1500,0);pos=co.outputs['Object']
 def noise(sc,det,x,y,stretch=None):
  v=pos
  if stretch:q=nd('Mapping',x-200,y);q.inputs['Scale'].default_value=stretch;ln(pos,q.inputs[0]);v=q.outputs[0]
  q=nd('TexNoise',x,y);q.inputs['Scale'].default_value=sc;q.inputs['Detail'].default_value=det;q.inputs['Roughness'].default_value=.62;ln(v,q.inputs['Vector']);return q.outputs['Fac']
 def mix(f,a,c,x,y):
  q=nd('Mix',x,y,data_type='RGBA')
  if isinstance(f,(int,float)):q.inputs['Factor'].default_value=f
  else:ln(f,q.inputs['Factor'])
  for i,v in((6,a),(7,c)):
   if isinstance(v,tuple):q.inputs[i].default_value=(*v,1)
   else:ln(v,q.inputs[i])
  return q.outputs[2]
 blot=ramp(noise(3.2,6,-1100,300),.42,.72,-900,300);streak=ramp(noise(1,5,-1100,0,(22,22,1.6)),.52,.78,-900,0);fine=noise(38,5,-1100,-300)
 ao=nd('AmbientOcclusion',-900,-520,samples=8);ao.inputs['Distance'].default_value=.10;occ=ramp(ao.outputs['AO'],.98,.45,-700,-520)
 c=mix(math_('MULTIPLY',blot,.5*dirt,-700,300),col,tuple(q*w_ for q,w_ in zip(col,(.60,.55,.47))),-500,300)
 gr=(.055,.042,.032);c=mix(math_('MULTIPLY',streak,.55*dirt,-700,100),c,gr,-300,300);c=mix(math_('MULTIPLY',occ,.95*dirt,-500,-400),c,gr,-100,300)
 if dirt>.5:   # road film near the deck
  s=nd('SeparateXYZ',-1100,-700);ln(pos,s.inputs[0]);low=ramp(s.outputs[2],.72,.20,-900,-700);c=mix(math_('MULTIPLY',math_('MULTIPLY',low,ramp(noise(6,8,-1100,-850),.25,.80,-700,-850),-500,-700),.90*dirt if name=='Tractor White' else 0.,-300,-700),c,gr,0,100)
 rough=ro
 if chip:
  bv=nd('Bevel',-900,-900,samples=6);bv.inputs['Radius'].default_value=.016;ge=nd('NewGeometry',-900,-1050);vm=nd('VectorMath',-700,-950,operation='DOT_PRODUCT');ln(bv.outputs[0],vm.inputs[0]);ln(ge.outputs['Normal'],vm.inputs[1]);edge=ramp(vm.outputs['Value'],.999,.965,-500,-950)
  chips=math_('MULTIPLY',edge,ramp(noise(15,7,-1100,-1150),.62-.12*chip,.65-.10*chip,-500,-1150),-300,-950);spots=ramp(noise(9,9,-1100,-1300),.700-.06*chip,.715-.05*chip,-500,-1300);k_=math_('MAXIMUM',chips,spots,-100,-950);c=mix(k_,c,under,250,200)
 ln(c,b.inputs['Base Color'])
 r=nd('MapRange',400,-250);r.inputs[3].default_value=max(.05,ro-.10);r.inputs[4].default_value=min(1,ro+.14);ln(fine,r.inputs[0]);ln(r.outputs[0],b.inputs['Roughness']);b.inputs['Metallic'].default_value=me
 if grain:
  g=nd('TexNoise',200,-600);g.inputs['Scale'].default_value=230;g.inputs['Detail'].default_value=2;ln(pos,g.inputs['Vector']);bp=nd('Bump',500,-600);bp.inputs['Strength'].default_value=.5;bp.inputs['Distance'].default_value=.0016;ln(g.outputs['Fac'],bp.inputs['Height']);ln(bp.outputs[0],b.inputs['Normal'])
 return m
