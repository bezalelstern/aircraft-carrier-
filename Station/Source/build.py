"""The catapult control station, outside and inside, built from code.
usage: blender-python build.py OUT.blend OUT.glb        then node pack.mjs OUT.glb ../Web/Station-01-web.glb

Metres. X forward (where the operator looks), Y port, Z up. Origin: on the deck surface in the middle of the station.
Everything below the deck has a negative height. The GLB turns this into X forward, Y up, Z starboard."""
import bpy,bmesh,sys,math
from mathutils import Vector,Matrix
OUT,GLB=sys.argv[-2:]
# ------------------------------------------------------------------------------------------------ measures
# The station of the Ford class, solved from two photos (see README). A hexagon with its points fore and aft.
A,B,C=1.60,1.00,.88                   # foot: point, half width, half length of the straight sides
LEAN=math.radians(39.5);TAN=math.tan(LEAN)
CAB=.47                               # top of the cabin under the roof
PANE=(.09,.39);POST=.10;MID=.11       # glass from and to, steel beside a fold, half of the post in the straight sides
SKIN=.05                              # from the outer to the inner skin
BEAM=(.52,.637);ROOF=.662             # black frame under the roof, top of the roof
OVER=.067                             # the roof is larger than the foot by this much on every side
GAP,PAINT=.085,.20                    # from the foot to the edge of the opening, width of the painted blocks
FLOOR=-1.03;OP=-.15                   # floor of the room, mark of the operator
DESK=FLOOR+.76;WELL=.045              # top of the console, its thickness
def ring(d,z=None):
 """corners of the hexagon, every side moved inwards by d, counter-clockwise from the front point"""
 n=Vector((B,A-C)).normalized();k=n.x*A-d;b=B-d;c=(k-n.y*b)/n.x;P=[(k/n.x,0),(c,b),(-c,b),(-k/n.x,0),(-c,-b),(c,-b)];return P if z is None else[Vector((*p,z))for p in P]
SIDE=(1,4)                            # the two straight sides, each with two panes
def outer(z):return ring(max(0,z)*TAN,z)
def inner(z):return ring(max(SKIN,z*TAN+SKIN/math.cos(LEAN)),z)
def panes():
 """corners of the eight panes on the outer skin, bottom edge first, and the normal of each"""
 lo,hi=outer(PANE[0]),outer(PANE[1]);out=[]
 for i in range(6):
  a,b,c,d=lo[i],lo[(i+1)%6],hi[(i+1)%6],hi[i];u=(b-a).normalized();n=u.cross((d+c-a-b).normalized()).normalized()
  if i in SIDE:
   m,k=(a+b)/2,(c+d)/2;out+=[([a+u*POST,m-u*MID,k-u*MID,d+u*POST],n,i),([m+u*MID,b-u*POST,c-u*POST,k+u*MID],n,i)]
  else:out.append(([a+u*POST,b-u*POST,c-u*POST,d+u*POST],n,i))
 return out
def grow(P,n,g,h=0):
 """a flat polygon made larger by g on every side and lifted by h"""
 out=[]
 for i,p in enumerate(P):
  a=(p-P[i-1]).normalized();b=(P[(i+1)%len(P)]-p).normalized();na,nb=a.cross(n),b.cross(n);out.append(p+(na+nb)*(g/(1+na.dot(nb)))+n*h)
 return out
# ------------------------------------------------------------------------------------------------ kit
MATS={}
def mat(name,col,rough=.6,metal=0,alpha=1,glow=0):
 if name in MATS:return MATS[name]
 m=bpy.data.materials.new(name);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Alpha'].default_value=alpha
 if glow:b.inputs['Emission Color'].default_value=(*col,1);b.inputs['Emission Strength'].default_value=glow
 m.use_backface_culling=alpha==1;MATS[name]=m;return m
class Part:
 """collects closed or open pieces, one material slot a piece"""
 def __init__(s,name,parent=None,at=(0,0,0)):s.name,s.b,s.m,s.at,s.parent=name,bmesh.new(),[],Vector(at),parent
 def add(s,g,m,M=None,smooth=False,fix=True,bev=0,seg=2,edges=None):
  if fix:bmesh.ops.recalc_face_normals(g,faces=list(g.faces))
  if bev:
   e=edges(g)if edges else[e for e in g.edges if len(e.link_faces)==2 and e.calc_face_angle(0)>.5];bmesh.ops.bevel(g,geom=e,offset=bev,segments=seg,profile=.5,affect='EDGES',clamp_overlap=True)
  if M is not None:g.transform(M)
  if m not in s.m:s.m.append(m)
  i=s.m.index(m)
  for f in g.faces:f.material_index=i;f.smooth=True
  me=bpy.data.meshes.new('t');g.to_mesh(me);g.free();s.b.from_mesh(me);bpy.data.meshes.remove(me)
 def box(s,m,x,y,z,bev=.004,M=None,seg=1):
  g=bmesh.new();bmesh.ops.create_cube(g,size=1);d=[b-a for a,b in(x,y,z)];g.transform(Matrix.Translation([(a+b)/2 for a,b in(x,y,z)])@Matrix.Diagonal((*d,1)));s.add(g,m,M,bev=min(bev,.24*min(d)),seg=seg)
 def lathe(s,m,prof,o=(0,0,0),d=(0,0,1),seg=24,M=None,cap=True,open=False):
  """profile (distance along d, radius) turned about the line through o"""
  g=bmesh.new();q=Vector(d).normalized().to_track_quat('Z','Y');R=[[g.verts.new(Vector(o)+q@Vector((r*math.cos(2*math.pi*i/seg),r*math.sin(2*math.pi*i/seg),u)))for i in range(seg if r>1e-6 else 1)]for u,r in prof]
  for a,b in zip(R,R[1:]):
   for i in range(seg):
    j=(i+1)%seg;v=[a[i%len(a)],a[j%len(a)],b[j%len(b)],b[i%len(b)]];v=list(dict.fromkeys(v))
    if len(v)>2:g.faces.new(v)
  if cap:
   for r in(R[0],R[-1]):
    if len(r)>2:g.faces.new(r)
  if open:                                                                                              # a profile that runs outwards along d looks away from the line
   for f in g.faces:f.normal_flip()if open<0 else None
  s.add(g,m,M,fix=not open)
 def tube(s,m,pts,r,seg=8):
  """one pipe along points, closed at both ends"""
  p=[Vector(v)for v in pts];g=bmesh.new();R=[];u=None
  for i,v in enumerate(p):
   t=((p[min(i+1,len(p)-1)]-p[max(i-1,0)])).normalized()
   u=(t.orthogonal()if u is None else u-t*u.dot(t)).normalized();w=t.cross(u);R.append([g.verts.new(v+(u*math.cos(2*math.pi*k/seg)+w*math.sin(2*math.pi*k/seg))*r)for k in range(seg)])
  for a,b in zip(R,R[1:]):
   for k in range(seg):g.faces.new((a[k],a[(k+1)%seg],b[(k+1)%seg],b[k]))
  g.faces.new(R[0][::-1]);g.faces.new(R[-1]);s.add(g,m)
 def prism(s,m,poly,z0,z1,bev=.006,seg=2,M=None):
  """a flat plate with the outline poly (x,y)"""
  g=bmesh.new();a=[g.verts.new((*p,z0))for p in poly];b=[g.verts.new((*p,z1))for p in poly];n=len(poly);g.faces.new(a);g.faces.new(b)
  for i in range(n):g.faces.new((a[i],a[(i+1)%n],b[(i+1)%n],b[i]))
  s.add(g,m,M,bev=bev,seg=seg)
 def faces(s,m,F,flip=None):
  """open skin from lists of points. Normals point away from flip, or as the points turn"""
  g=bmesh.new();V={}
  key=lambda p:tuple(round(c,5)for c in p)
  for f in F:
   v=[V.setdefault(key(p),None)or V.__setitem__(key(p),g.verts.new(p))or V[key(p)]for p in f];v=list(dict.fromkeys(v))
   if len(v)>2:
    q=g.faces.new(v);q.normal_update()
    if flip is not None and q.normal.dot(q.calc_center_median()-Vector(flip))<0:q.normal_flip()
  s.add(g,m,fix=False)
 def done(s,angle=35):
  me=bpy.data.meshes.new(s.name);s.b.transform(Matrix.Translation(-s.at));s.b.to_mesh(me);s.b.free()
  for m in s.m:me.materials.append(m)
  me.set_sharp_from_angle(angle=math.radians(angle));o=bpy.data.objects.new(s.name,me);bpy.context.scene.collection.objects.link(o);o.location=s.at
  if s.parent:o.parent=s.parent;o.matrix_parent_inverse=s.parent.matrix_world.inverted()
  w=o.modifiers.new('Normals','WEIGHTED_NORMAL');w.keep_sharp=True;w.weight=80
  print(f'{s.name:16}{sum(len(p.vertices)-2 for p in me.polygons):7} triangles');return o
def filled(outline,holes,out):
 """a flat plate with holes as triangles, seen from the side that out points to"""
 g=bmesh.new();E=[]
 for L in[outline,*holes]:v=[g.verts.new(p)for p in L];E+=[g.edges.new((v[i],v[(i+1)%len(v)]))for i in range(len(v))]
 bmesh.ops.triangle_fill(g,use_beauty=True,edges=E,normal=out);F=[[v.co.copy()for v in f.verts]for f in g.faces];g.free()
 return[f if (f[1]-f[0]).cross(f[2]-f[0]).dot(out)>0 else f[::-1]for f in F]
def rounded(d,z,r=.05,n=4):
 """the hexagon made larger by d with round corners"""
 P=ring(-d,z);out=[]
 for i,p in enumerate(P):
  a,b=(P[i-1]-p).normalized(),(P[(i+1)%6]-p).normalized();t=r/math.tan(a.angle(b)/2);m=(a+b).normalized();o=p+m*(r/math.sin(a.angle(b)/2));s,e=p+a*t-o,p+b*t-o
  for k in range(n+1):out.append(o+s.normalized().slerp(e.normalized(),k/n)*r)
 return out
bpy.ops.wm.read_factory_settings(use_empty=True)
# ------------------------------------------------------------------------------------------------ colours of the grey model
clay=mat('Shell',(.42,.43,.44),.55);plate=mat('Rim',(.25,.25,.255),.5);glass=mat('Glass',(.20,.38,.33),.04,alpha=.24);room=mat('Room',(.16,.165,.17),.8);black=mat('Frame',(.03,.032,.035),.5);roof=mat('Roof',(.085,.088,.092),.8);desk=mat('Console',(.075,.08,.085),.5);dark=mat('Screen',(.01,.012,.014),.2);steel=mat('Metal',(.32,.32,.32),.4);pad=mat('Seat',(.05,.05,.055),.7);glow=mat('Lights',(.8,.22,.03),.5,glow=.9)
# ------------------------------------------------------------------------------------------------ shell
UPZ=Vector((0,0,1));WIN=panes()
def quads(a,b,turn=False):
 f=[[a[i],a[(i+1)%len(a)],b[(i+1)%len(a)],b[i]]for i in range(len(a))];return[q[::-1]for q in f]if turn else f
S=Part('Station_Shell');LEDGE=-.13
r0,r1,r2=ring(0,LEDGE),outer(0),outer(CAB);F=quads(r0,r1)
for i in range(6):
 W=[w for w in WIN if w[2]==i];F+=filled([r1[i],r1[(i+1)%6],r2[(i+1)%6],r2[i]],[w[0]for w in W],W[0][1])
def back(w):return[v-w[1]*SKIN for v in w[0]]
for w in WIN:F+=quads(w[0],back(w))                                                               # the reveal round each pane
S.faces(clay,F);S.faces(clay,[r2])
for p,n,_ in WIN:                                                                                     # the bolted plate that holds each pane
 L=[grow(p,n,g,h)for g,h in((.070,0),(.070,.010),(.068,.012),(.003,.012),(0,.009),(0,0))]
 for a,b in zip(L,L[1:]):S.faces(clay,quads(a,b))
def beam(d,z):return ring(d,z)
Z0,Z1=BEAM;W0,W1=.13,.205                                                                              # the black frame: edge of the flanges, web
for a,b in zip([(W0,Z0),(W0,Z0+.014),(W1,Z0+.014),(W1,Z1-.012),(W0,Z1-.012)],[(W0,Z0+.014),(W1,Z0+.014),(W1,Z1-.012),(W0,Z1-.012),(W0,Z1)]):S.faces(black,quads(beam(*a),beam(*b)))
S.faces(black,quads(beam(.33,Z0),beam(W0,Z0)));S.faces(black,quads(beam(.33,Z0),beam(.33,Z1),True));S.faces(black,quads(beam(.40,CAB),beam(.36,CAB)));S.faces(black,quads(beam(.36,CAB),beam(.36,Z1)))
H=.004                                                                                                # blocks painted on the deck, edge of the opening, ledge that closes the gap
for a,b in zip([(GAP+PAINT,-.012,.10),(GAP+PAINT-.006,H,.10),(GAP+.02,H,.05),(GAP,H-.003,.05),(GAP,LEDGE,.05)],[(GAP+PAINT-.006,H,.10),(GAP+.02,H,.05),(GAP,H-.003,.05),(GAP,LEDGE,.05),None]):
 if b:S.faces(plate,quads(rounded(*a),rounded(*b)))
S.faces(black,filled(rounded(GAP,LEDGE,.05),[ring(0,LEDGE)],UPZ))
shell=S.done()
# ------------------------------------------------------------------------------------------------ roof: a piece of the flight deck that closes the opening when the station is down
T=Part('Station_Hatch',at=(0,0,ROOF))
T.faces(roof,[rounded(OVER-.003,ROOF)]);
for a,b in zip([(OVER-.006,ROOF-.025),(OVER,ROOF-.022),(OVER,ROOF-.003)],[(OVER,ROOF-.022),(OVER,ROOF-.003),(OVER-.003,ROOF)]):T.faces(clay,quads(rounded(*a),rounded(*b)))
T.faces(black,[rounded(OVER-.006,ROOF-.025)[::-1]]);T.done()
# ------------------------------------------------------------------------------------------------ glass, two faces a pane
G=Part('Station_Glass')
for p,n,_ in WIN:f=grow(p,n,.002,-.016);G.faces(glass,[f,[v-n*.018 for v in f][::-1]])
G.done()
# ------------------------------------------------------------------------------------------------ room: one skin that looks inwards
R=Part('Station_Room');i0,i1,i2=ring(SKIN,FLOOR),ring(SKIN,0),inner(CAB-SKIN);F=quads(i0,i1,True);IN=inner(0)
for i in range(6):
 W=[w for w in WIN if w[2]==i];F+=filled([IN[i],IN[(i+1)%6],i2[(i+1)%6],i2[i]],[back(w)for w in W],-W[0][1])
F+=quads(i1,IN,True);R.faces(room,F);R.faces(room,[i0,i2[::-1]]);R.done()
# ------------------------------------------------------------------------------------------------ console, seat, handset
K=Part('Station_Console')
WALL=ring(SKIN+.003)                     # the outline of the room, a hair inside
FR,BK,END=OP+.37,.62,-.55                # front edge, back edge of the desk, aft end of the wings
WI,WO=.58,.74                            # inner and outer edge of the side desks
RX,RY,RZ=.16,.11,.27                     # sloped panel: how far back ahead, how far back at the sides, how far up
TOP=DESK+RZ
U=lambda f,w,e=END:[(e,w),(f,w),(f,-w),(e,-w)]
K.prism(desk,[(END,WO+.02),(BK+.02,WO+.02),(BK+.02,-WO-.02),(END,-WO-.02),(END,-WI),(FR,-WI),(FR,WI),(END,WI)],DESK-WELL,DESK,.007)
lo,hi=[Vector((*p,DESK))for p in U(BK,WO)],[Vector((*p,TOP))for p in U(BK+RX,WO+RY)]
K.faces(desk,[[lo[i],lo[i+1],hi[i+1],hi[i]]for i in range(3)])                                    # the sloped panels
far=WALL[1][1];wall=[(END,far),WALL[1],WALL[0],WALL[5],(END,-far)]
K.faces(desk,filled([Vector((*p,TOP))for p in U(BK+RX,WO+RY)[::-1]+wall],[],UPZ))                        # shelf under the windows
E1=.06
for s in(1,-1):
 e=[Vector((END,y*s,z))for y,z in((WI+E1,DESK-WELL+.002),(WI+E1,FLOOR),(far,FLOOR),(far,TOP),(WO+RY,TOP),(WO,DESK))];K.faces(desk,[e if s<0 else e[::-1]])   # aft ends of the wings
 k=[Vector((x,(WI+E1)*s,z))for x,z in((END,FLOOR),(END,DESK-.01),(BK,DESK-.01),(BK,FLOOR))];K.faces(desk,[k if s<0 else k[::-1]])             # cabinet fronts
K.faces(desk,[[Vector((BK,y,z))for y,z in((-WI-E1,FLOOR),(-WI-E1,DESK-.01),(WI+E1,DESK-.01),(WI+E1,FLOOR))]])
slope,side=math.atan2(RZ,RX),math.atan2(RZ,RY);SL,SS=math.hypot(RX,RZ),math.hypot(RY,RZ)
def on_front(y,t=.5,lift=0):
 """frame on the front panel: local x to starboard as the operator sees it, local y up the slope, z out of it"""
 X=Vector((0,-1,0));Y=Vector((math.cos(slope),0,math.sin(slope)));Z=X.cross(Y);return Matrix((X,Y,Z)).transposed().to_4x4(),Vector((BK,y,DESK))+Y*SL*t+Z*lift
def frame(M,o):M=M.copy();M.translation=o;return M
for y in(.40,-.40):                                                                                      # two screens, tilted towards the operator
 X=Vector((0,-1,0));Y=Vector((math.sin(math.radians(20)),0,math.cos(math.radians(20))));M=frame(Matrix((X,Y,X.cross(Y))).transposed().to_4x4(),Vector((BK+.035,y,DESK+.155)))
 K.box(desk,(-.16,.16),(-.105,.105),(-.03,.02),.008,M,2);K.box(dark,(-.14,.14),(-.083,.088),(.0195,.0215),0,M);K.box(desk,(-.05,.05),(-.12,-.06),(-.07,-.02),.004,M)
for i in range(8):                                                                                       # the row of guarded switches
 M=frame(*on_front((i-3.5)*.050,.40,0));K.box(steel,(-.016,.016),(-.026,.026),(0,.004),.001,M);K.box(steel,(-.014,.014),(-.022,.018),(.006,.024),.004,M@Matrix.Rotation(.18,4,'X'))
M=frame(*on_front(-.05,.80,0));K.box(dark,(-.13,.13),(-.022,.022),(0,.004),.001,M)
def on_side(s,x,t=.5,lift=0):
 Y=Vector((0,math.cos(side)*s,math.sin(side)));Z=Vector((0,-math.sin(side)*s,math.cos(side)));X=Y.cross(Z);return Matrix((X,Y,Z)).transposed().to_4x4(),Vector((x,WO*s,DESK))+Y*SS*t+Z*lift
for s in(1,-1):
 for k,x in enumerate((-.42,-.14,.14,.42)):
  M=frame(*on_side(s,x,.5,0));K.box(desk,(-.115,.115),(-.085,.085),(0,.006),.003,M)
  if k%2:
   for j in range(4):K.lathe(steel,[(0,.012),(.016,.011),(.018,.008)],(0,0,.006),seg=12,M=M@Matrix.Translation((-.075+.05*j,-.03,0)))
  else:K.lathe(steel,[(0,.045),(.010,.045),(.012,.039)],(0,0,.006),seg=24,M=M);K.lathe(dark,[(.0125,.038),(.013,0)],(0,0,.006),seg=24,M=M,cap=False)
# the large round lamp on the right, on its stand-off
n=Vector((-.45,.80,.25)).normalized();o=Vector((.50,-.80,TOP+.02));K.lathe(steel,[(-.075,0),(-.075,.05),(-.03,.060),(-.025,.098),(.012,.100),(.020,.094),(.020,.084)],o,n,32,cap=False,open=1);K.tube(steel,[o-n*.07,o-n*.075+Vector((0,0,-.04)),Vector((.55,-.90,TOP-.02))],.018,8)
# seat on one leg
SX=OP-.06;K.prism(pad,[(SX-.23+a,b)for a,b in((.03,-.23),(.43,-.23),(.46,-.20),(.46,.20),(.43,.23),(.03,.23),(0,.20),(0,-.20))],FLOOR+.41,FLOOR+.47,.016,3)
K.lathe(steel,[(0,.17),(.012,.17),(.018,.155),(.022,.045),(.10,.04),(.40,.04),(.402,.10),(.412,.10)],(SX,0,FLOOR),seg=24)
# handset with its cord on the port wing
hs=Vector((.10,.898,TOP+.012));K.box(desk,(hs.x-.11,hs.x+.11),(hs.y-.032,hs.y+.032),(TOP,TOP+.014),.004)
K.tube(pad,[hs+Vector(v)for v in((-.085,0,.034),(-.05,0,.046),(0,0,.050),(.05,0,.046),(.085,0,.034))],.014,10)
for x in(-.088,.088):K.lathe(pad,[(0,.027),(.018,.030),(.034,.022)],hs+Vector((x,0,.006)),seg=16)
a,b=hs+Vector((-.10,-.01,.02)),Vector((-.10,.70,DESK+.012));turns,per=22,8;cord=[]
for i in range(turns*per+1):
 t=i/(turns*per);c=a.lerp(b,t)+Vector((-.10*math.sin(math.pi*t),-.02*math.sin(math.pi*t),.0));c.z=max(c.z,DESK+max(0,(c.y-WO)/RY)*RZ+.016);w=2*math.pi*i/per;cord.append(c+Vector((0,math.cos(w),math.sin(w)))*.0085)
K.tube(pad,cord,.0028,5)
con=K.done()
# ------------------------------------------------------------------------------------------------ small lamps and screens
L=Part('Station_Lights')
for i in range(6):M=frame(*on_front(-.05+(i-2.5)*.038,.80,.004));L.box(glow,(-.010,.010),(-.010,.010),(0,.004),.001,M)
L.lathe(glow,[(.016,.083),(.022,.06),(.024,0)],o,n,24,cap=False,open=1)
L.done()
# ------------------------------------------------------------------------------------------------ hole and marks
g=Part('Hole');g.faces(room,[rounded(GAP+PAINT-.02,0,.08)]);g.done()
def mark(name,at,look=None,lens=None):
 o=bpy.data.objects.new(name,None);o.empty_display_size=.1;bpy.context.scene.collection.objects.link(o);o.location=at
 if look is not None:o.rotation_euler=(Vector(look)-Vector(at)).to_track_quat('-Z','Y').to_euler()
 if lens:o['lens_mm']=lens;o['film_width_mm']=36
 return o
mark('Operator',(OP,0,FLOOR))
mark('Camera_Inside',(-1.25,0,.225),(1,0,.115),24)
mark('Camera_Outside',(-4.15,-4.35,.17),(.02,0,.33),60)
bpy.context.scene.unit_settings.system='METRIC'
bpy.ops.wm.save_as_mainfile(filepath=OUT,compress=True)
bpy.ops.export_scene.gltf(filepath=GLB,export_format='GLB',export_yup=True,export_apply=True,export_extras=True)
