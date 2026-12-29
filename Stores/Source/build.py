"""Weapons carts, aircraft weapons and the catapult holdback bar, built from code.
usage: blender-python build.py OUT.blend OUT.glb      then node pack.mjs OUT.glb ../Web/Stores-Q03-web.glb

Metres. X forward, Y left, Z up. Weapons: origin on the body axis at the front hanging lug's middle point, nose to +X.
Cart: origin on the deck midway between the axles. Holdback bar: origin at the deck end, bar along +X.
Each part has a near version and a light one (name ending in _Light).
One material for everything: colour in Color, roughness and metalness in the UV map Surface, how dirty it gets and where an edge
is worn bare in the UV map Dirt.
Outside shape and paint only. Nothing inside is modelled."""
import bpy,bmesh,sys,math
from mathutils import Vector,Matrix
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'Aircraft/Tires/Source'));import tire as TIRE      # the tire of the F/A-18F
TIRE.SIZES['cart']=(.21,.056,.135);TIRE.LEVEL[2.5]=(30,0);SQUASH=.008       # radius, half width, rim. Metres that the deck presses it in, by eye
OUT,GLB=sys.argv[-2:]
def hx(h):
 r=[]
 for i in(0,2,4):
  v=int(h[i:i+2],16)/255;r.append(v/12.92 if v<=.04045 else((v+.055)/1.055)**2.4)
 return r
# name: colour, roughness, metal, dirt
P={'white':('D9D8D0',.5,0,.8),'pad':('C9930F',.62,0,.8),'rubber':('252423',.92,0,.6),'steel':('8E8A83',.38,.9,.6),'dark':('26282A',.6,.3,.4),
'coat':('8B8574',.93,0,.75),'olive':('4B4D34',.7,0,.6),'grey':('8F9599',.62,0,.35),'light':('B9BDBE',.5,0,.3),'glass':('2A2623',.12,.2,.1),
'yellow':('D9A514',.55,0,.4),'brown':('5E3B22',.6,0,.3),'orange':('D9401A',.45,0,.55),'black':('121314',.6,0,.3),'strap':('3A3E2C',.95,0,.4),'plane':('A8ABA8',.62,0,.55),'fair':('7E8584',.76,0,.42),'jdam':('6D7376',.65,0,.4)}
class Kit:
 def __init__(k,near):k.near=near;k.b=bmesh.new();k.c=k.b.loops.layers.float_color.new('Color');k.u=k.b.loops.layers.uv.new('Surface');k.w=k.b.loops.layers.uv.new('Dirt')
 def put(k,g,p,M=None,smooth=True,edge=None):
  if M is not None:g.transform(M)
  bmesh.ops.recalc_face_normals(g,faces=list(g.faces))
  c=g.loops.layers.float_color.new('Color');u=g.loops.layers.uv.new('Surface');w=g.loops.layers.uv.new('Dirt');h,r,m,d=P[p];col=(*hx(h),1)
  g.faces.index_update()
  for f in g.faces:
   f.smooth=smooth;w_=1. if edge and f in edge else 0.
   for l in f.loops:l[c]=col;l[u].uv=(r,m);l[w].uv=(d,w_)
  me=bpy.data.meshes.new('t');g.to_mesh(me);g.free();k.b.from_mesh(me);bpy.data.meshes.remove(me)
 def lathe(k,p,prof,o=(0,0,0),d=(1,0,0),seg=24,M=None,cap=True):
  """profile (distance along d, radius) turned about the line through o"""
  n=seg if k.near else max(6,seg//3);g=bmesh.new();q=Vector(d).normalized().to_track_quat('Z','Y');R=[]
  for u,r in prof:
   if r<1e-6:R.append([g.verts.new(Vector(o)+q@Vector((0,0,u)))]);continue
   R.append([g.verts.new(Vector(o)+q@Vector((r*math.cos(2*math.pi*i/n),r*math.sin(2*math.pi*i/n),u))) for i in range(n)])
  for a,b in zip(R,R[1:]):
   for i in range(n):
    j=(i+1)%n
    if len(a)==1 and len(b)==1:continue
    if len(a)==1:g.faces.new((a[0],b[j],b[i]))
    elif len(b)==1:g.faces.new((a[i],a[j],b[0]))
    else:g.faces.new((a[i],a[j],b[j],b[i]))
  if cap:
   for r in(R[0],R[-1]):
    if len(r)>1:g.faces.new(r)
  k.put(g,p,M)
 def tube(k,p,a,b,r,seg=10,M=None):
  a,b=Vector(a),Vector(b);k.lathe(p,[(0,r),((b-a).length,r)],a,b-a,seg if k.near else min(seg,12),M)
 def path(k,p,pts,r,seg=8):
  for a,b in zip(pts,pts[1:]):k.tube(p,a,b,r,seg)
 def slab(k,p,poly,t,M=None,taper=1):
  """flat polygon (x,y) with thickness t about z=0. taper < 1 thins the outline's far side in y"""
  g=bmesh.new();ys=[y for _,y in poly];y0,y1=min(ys),max(ys);L=[]
  for s in(-1,1):L.append([g.verts.new((x,y,s*t/2*(1+(taper-1)*(y-y0)/max(1e-6,y1-y0)))) for x,y in poly])
  n=len(poly);g.faces.new(L[0][::-1]);g.faces.new(L[1])
  for i in range(n):g.faces.new((L[0][i],L[0][(i+1)%n],L[1][(i+1)%n],L[1][i]))
  k.put(g,p,M,False)
 def box(k,p,x,y,z,M=None,bev=.004):
  g=bmesh.new();bmesh.ops.create_cube(g,size=1);g.transform(Matrix.Translation(((x[0]+x[1])/2,(y[0]+y[1])/2,(z[0]+z[1])/2))@Matrix.Diagonal((x[1]-x[0],y[1]-y[0],z[1]-z[0],1)))
  edge=set()
  if k.near and bev:edge=set(bmesh.ops.bevel(g,geom=list(g.edges),offset=min(bev,.2*min(x[1]-x[0],y[1]-y[0],z[1]-z[0])),segments=1,affect='EDGES')['faces'])
  k.put(g,p,M,False,edge)
 def prism(k,p,poly,h):
  """side view (x,z) with half width h, its edges rounded"""
  g=bmesh.new();L=[[g.verts.new((x,s*h,z)) for x,z in poly] for s in(-1,1)];n=len(poly);g.faces.new(L[0]);g.faces.new(L[1][::-1])
  for i in range(n):g.faces.new((L[0][i],L[1][i],L[1][(i+1)%n],L[0][(i+1)%n]))
  if k.near:bmesh.ops.bevel(g,geom=[e for e in g.edges if abs(e.verts[0].co.y-e.verts[1].co.y)<1e-6],offset=.012,segments=2,affect='EDGES')
  k.put(g,p,None,True)
 def fins(k,p,poly,t,r,n=4,roll=45,taper=.45):
  """n equal fins. poly is (x, height over the body), r the body radius"""
  for i in range(n):k.slab(p,[(x,y+r*.97) for x,y in poly],t,Matrix.Rotation(math.radians(roll+360/n*i),4,'X')@Matrix.Rotation(math.pi/2,4,'X')@Matrix.Rotation(-math.pi/2,4,'X'),taper)
 def object(k,name):
  me=bpy.data.meshes.new(name);k.b.to_mesh(me);k.b.free();me.materials.append(MAT);me.set_sharp_from_angle(angle=math.radians(38))
  o=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(o);print(f'{name:18}{sum(len(q.vertices)-2 for q in me.polygons):7} triangles   size',[round(v,3) for v in o.dimensions]);return o
def ogive(x0,x1,r,r0=0,n=8):
 """nose from x1 (body) forward to x0 (tip), as (x, radius)"""
 return [(x0+(x1-x0)*(i/n)**1.0,r0+(r-r0)*math.sin(math.pi/2*(i/n)**.78)) for i in range(n+1)]
back=lambda pr:[(-x,r) for x,r in pr]                 # profiles below run from the nose (x=0) to the tail
def turn(k,p,pr,seg=24,cap=True):k.lathe(p,pr,(0,0,0),(-1,0,0),seg,k.T,cap)
def lugs(k,r,xs):
 if not k.near:return
 for x in xs:
  k.box('steel',(x-.028,x+.028),(-.012,.012),(r-.01,r+.035),None,.003)

def aim9x(k):
 """AIM-9X: 3.02 m long, 0.127 m thick, tail fins 0.279 m across (published). Front fins from pictures"""
 k.T=Matrix.Translation((1.50,0,0));r=.0635
 turn(k,'glass',[(0,0),(.012,.022),(.034,.037),(.055,.044)],20,False);turn(k,'steel',[(.055,.047),(.075,.049)],20)
 turn(k,'grey',[(.075,.047),(.16,.055),(.30,r-.001),(.62,r)],20)
 turn(k,'light',[(.62,r),(1.02,r)],20);turn(k,'yellow',[(1.02,r+.0007),(1.07,r+.0007)],20);turn(k,'light',[(1.07,r),(1.21,r)],20);turn(k,'brown',[(1.21,r+.0007),(1.26,r+.0007)],20)
 turn(k,'light',[(1.26,r),(2.86,r)],20);turn(k,'dark',[(2.86,r-.002),(3.0,r-.004),(3.02,r-.014),(3.0,r-.022),(2.93,r-.03)],20)
 k.fins('grey',[(1.5-.42,0),(1.5-.60,.112),(1.5-.70,.112),(1.5-.70,0)],.006,r)
 k.fins('grey',[(1.5-2.66,0),(1.5-2.80,.078),(1.5-2.96,.078),(1.5-2.96,0)],.007,r)
 for x in(.45,-.35,-1.05):k.box('steel',(x-.05,x+.05),(-.02,.02),(r-.006,r+.022),None,.003)
 if k.near:
  k.box('light',(-.95,.80),(.056,.070),(-.012,.012),None,.004)
  for x in(.86,.30,-.15,-1.12):k.lathe('dark',[(0,r+.0006),(.006,r+.0006)],(x,0,0),(1,0,0),20,None,False)
def aim120(k):
 """AIM-120C: 3.66 m long, 0.178 m thick, clipped wings 0.445 m across (published)"""
 k.T=Matrix.Translation((1.85,0,0));r=.089
 turn(k,'light',ogive(0,.52,r,.006),24,False);turn(k,'steel',[(.52,r+.0006),(.535,r+.0006)],24)
 turn(k,'grey',[(.535,r),(1.18,r)],24);turn(k,'yellow',[(1.18,r+.0008),(1.23,r+.0008)],24);turn(k,'grey',[(1.23,r),(1.95,r)],24);turn(k,'brown',[(1.95,r+.0008),(2.0,r+.0008)],24)
 turn(k,'grey',[(2.0,r),(3.55,r),(3.60,r-.004)],24,False);turn(k,'dark',[(3.60,r-.006),(3.66,r-.014),(3.64,r-.026),(3.54,r-.048),(3.50,.012)],24)
 k.fins('light',[(1.85-1.62,0),(1.85-1.86,.134),(1.85-1.97,.134),(1.85-1.97,0)],.008,r)
 k.fins('light',[(1.85-3.10,0),(1.85-3.26,.135),(1.85-3.46,.135),(1.85-3.46,0)],.009,r)
 for x in(.40,-.36,-1.12):k.box('steel',(x-.045,x+.045),(-.022,.022),(r-.006,r+.026),None,.003)
 if k.near:
  k.box('grey',(-1.25,.62),(r-.010,r+.010),(-.018,.018),None,.004)
  for x in(1.02,.55,-.25,-1.18):k.lathe('dark',[(0,r+.0006),(.006,r+.0006)],(x,0,0),(1,0,0),24,None,False)
def body82(k,a,b):
 """Mk 82 class body: 0.273 m thick. Navy bombs have a rough heat coating"""
 r=.1365;turn(k,'coat',[(a,.075),(a+.10,.095),(a+.26,.119),(a+.46,.133),(a+.62,r),(a+1.02,r),(a+1.20,.131),(a+1.38,.118),(b,.100)],28)
 turn(k,'yellow',[(a+.115,.0985),(a+.185,.1115)],28,False)
 lugs(k,r,(k.T.translation.x-(a+.62),k.T.translation.x-(a+.62)-.356))
def gbu12(k):
 """GBU-12: 3.27 m long, 0.273 m thick (published). Rear wings folded, as on the cart and under the wing"""
 k.T=Matrix.Translation((1.60,0,0))
 # seeker with its ring, computer section with four steering fins
 turn(k,'glass',[(0,0),(.006,.030),(.02,.042)],18,False);turn(k,'olive',[(.02,.050),(.10,.052),(.16,.034),(.21,.034)],18)
 k.lathe('olive',[(-.115,.077),(-.115,.071),(-.185,.071),(-.185,.077),(-.115,.077)],(1.6,0,0),(1,0,0),24,None,False)
 for i in range(4):k.slab('olive',[(1.485,.045),(1.485,.074),(1.415,.074),(1.415,.04)],.004,Matrix.Rotation(math.pi/2*i,4,'X'))
 turn(k,'olive',[(.21,.040),(.27,.066),(.36,.073),(.86,.073),(.90,.080)],22)
 k.fins('olive',[(1.6-.50,0),(1.6-.58,.155),(1.6-.70,.155),(1.6-.78,0)],.010,.073)
 body82(k,.90,2.34)
 turn(k,'olive',[(2.34,.108),(2.38,.118),(2.62,.112),(3.20,.100),(3.27,.092)],24)
 k.fins('olive',[(1.6-2.42,0),(1.6-2.60,.105),(1.6-3.12,.150),(1.6-3.27,.150),(1.6-3.20,0)],.012,.108,taper=.6)
 if k.near:k.fins('dark',[(1.6-2.66,.02),(1.6-2.72,.075),(1.6-3.05,.098),(1.6-3.08,.02)],.016,.108,taper=1)
def gbu38(k):
 """GBU-38: 2.35 m long, 0.273 m body, tail 0.357 m across (published)"""
 k.T=Matrix.Translation((.98,0,0))
 turn(k,'steel',[(0,.0),(.004,.030),(.05,.045),(.11,.072)],20,False);body82(k,.10,1.60)
 turn(k,'jdam',[(1.48,.128),(1.54,.130),(1.98,.112),(2.26,.082),(2.35,.078)],24);turn(k,'dark',[(2.335,.06),(2.352,.058)],16)
 k.fins('jdam',[(.98-1.86,0),(.98-1.98,.086),(.98-2.24,.095),(.98-2.32,.0)],.010,.092,taper=.6)
 # strakes strapped to the middle of the body
 for s in(-1,1):
  for a in(20,-20):k.slab('jdam',[(.42,.128),(.24,.178),(-.28,.178),(-.40,.128)],.006,Matrix.Rotation(math.radians(a if s>0 else 180+a),4,'X'))
 for x in(.30,-.27):k.lathe('jdam',[(0,.1385),(.035,.1385)],(x,0,0),(1,0,0),28,None,False)

GAP=.030      # metres from the pylon's lower edge down to the store
def brace(k,x,s,h,foot=None):
 """One sway brace. Seen from outside it is a leaf shaped fairing at the pylon's lower edge, where
 the aircraft model has a plain stub (Ocean/twin.js takes that out). Its two rubber pads sit farther in, in the shade below the pylon. Shape from the photos of
 the SUU-79 and SUU-80. h: half width of the pylon. foot: angle of the pads round the store, its radius and the height of
 its middle"""
 # along the fairing: ahead, out, up, half width ahead and aft of that, half thickness
 P=[(-.075,h-.012,.066,.016,.050,.004),(-.045,h-.008,.054,.050,.105,.008),(-.012,h-.003,.032,.064,.135,.013),(0,h+.003,.010,.068,.110,.017),
    (.002,h+.003,-.010,.062,.072,.017),(.002,h-.008,-.022,.050,.052,.012),(.002,h-.028,-.024,.034,.034,.006)]
 V=[Vector(p[:3]) for p in P];W=[p[3:] for p in P];C=[]
 q=4 if k.near else 1
 for i in range(len(V)-1):
  p0,p1,p2,p3=V[max(0,i-1)],V[i],V[i+1],V[min(len(V)-1,i+2)]
  for j in range(q):
   t=j/q;C.append((.5*((2*p1)+(p2-p0)*t+(2*p0-5*p1+4*p2-p3)*t*t+(3*p1-p0-3*p2+p3)*t**3),*[W[i][d]+(W[i+1][d]-W[i][d])*t for d in(0,1,2)]))
 C.append((V[-1],*W[-1]));g=bmesh.new();R=[];N=20 if k.near else 8
 for i,(c,w,v_,t) in enumerate(C):
  d=C[min(i+1,len(C)-1)][0]-C[max(i-1,0)][0];u=Vector((0,-d.z,d.y)).normalized()
  if i and u.dot(last)<0:u=-u
  if not i and u.y<0:u=-u
  last=u
  ring=[]
  for a in range(N):
   a=2*math.pi*a/N;ca,sa=math.cos(a),math.sin(a);v=c+Vector((math.copysign(abs(ca)**.62,ca)*(w if ca>0 else v_),0,0))+u*math.copysign(abs(sa)**(.62 if ca>0 else .8),sa)*t
   ring.append(g.verts.new((x+v.x,s*v.y,v.z)))
  R.append(ring)
 for a,b in zip(R,R[1:]):
  for i in range(N):g.faces.new((a[i],a[(i+1)%N],b[(i+1)%N],b[i]))
 for r in(R[0],R[-1]):g.faces.new(r)
 k.put(g,'fair')
 if foot:
  a,r,c=foot;n=Vector((0,s*math.sin(a),math.cos(a)))
  for d in(-.030,.034):
   p=Vector((x+d,0,c))+n*r;k.lathe('dark',[(-.002,.019),(.003,.022),(.010,.022),(.013,.016)],p,n,14)
   if k.near:k.lathe('steel',[(.010,.009),(.045,.009)],p,(0,0,1),10)
def rack(k,r,lug):
 """What holds a bomb or a tank under a pylon: the release rack in the pylon's recess, two hooks, two pistons and four sway braces.
 Origin on the pylon's lower edge, midway between its hooks, with the pylon's own lean. r: radius of the store. lug: half the distance of its lugs"""
 k.T=None;c=-GAP-r;h=.0905
 k.box('fair',(-.42,.42),(-.064,.064),(-.016,.030),None,.006)
 if k.near:
  for x,w in((0,.10),):k.box('dark',(x-w,x+w),(-.0655,.0655),(-.012,.004),None,0)
  for x in(-.33,-.13,.13,.33):
   for s in(-1,1):k.lathe('steel',[(0,.008),(.004,.008)],(x,s*.063,-.006),(0,s,0),8)
 for x in(-lug,lug):k.box('steel',(x-.024,x+.024),(-.016,.016),(-GAP-.004,-.008),None,.004)
 a=math.radians(27 if r<.2 else 9.5)
 for x in(-.277,.277):
  k.lathe('steel',[(0,.030),(.008,.030),(.010,.019),(GAP,.019)],(x,0,-GAP-.001),(0,0,1),12)
  for s in(-1,1):brace(k,x,s,h,(a,r,c))
def fit(k,h,w,gap):
 """Fills the slit between a pylon and the launcher that the aircraft model has under it, with the same braces.
 h, w: half widths of the pylon and of the launcher. gap: metres between them"""
 k.T=None
 k.prism('fair',[(-.52,.02),(-.50,-gap-.012),(.50,-gap-.012),(.56,-gap+.004),(.56,.02)],w-.004)
 if k.near:
  for x in(-.40,-.14,.14,.40):
   for s in(-1,1):k.lathe('steel',[(0,.007),(.003,.007)],(x,s*(w-.005),-gap*.45),(0,s,0),8)
 for x in(-.277,.277):
  for s in(-1,1):brace(k,x,s,h)
def tank(k):
 """External fuel tank, 480 gallons. Length from the deck photos, about 4.7 m, thickness 0.76 m from a picture"""
 k.T=Matrix.Translation((2.35,0,0));r=.38
 turn(k,'plane',[(0,0),(.05,.040),(.25,.130),(.55,.225),(.95,.313),(1.40,.365),(1.80,r),(2.85,r),(3.30,.365),(3.75,.315),(4.15,.225),(4.45,.125),(4.64,.045),(4.70,0)],30)
 if k.near:
  for x in(.62,.18,-.62):k.lathe('dark',[(0,r+.0008),(.007,r+.0008)],(x,0,0),(1,0,0),30,None,False)
  k.lathe('steel',[(0,.045),(.004,.045)],(.35,0,r-.001),(0,0,1),14);k.lathe('orange',[(0,.03),(.004,.03)],(-.25,.20,.322),(0,.53,.85),12)
 for x in(-.161,.601):k.box('steel',(x-.03,x+.03),(-.02,.02),(r-.01,r+.03))
def stand(k):
 """Low stand for a tank on deck. Made up"""
 k.T=None
 for x in(-.85,.85):
  k.box('white',(x-.04,x+.04),(-.42,.42),(.02,.09));
  for s in(-1,1):
   k.box('white',(x-.035,x+.035),(s*.33-.03,s*.33+.03),(.08,.30));k.box('pad',(x-.055,x+.055),(-.10,.10),(-.012,.012),Matrix.Translation((0,s*.262,.215))@Matrix.Rotation(math.radians(s*42),4,'X'))
 for s in(-1,1):k.tube('white',(-.95,s*.30,.055),(.95,s*.30,.055),.028,10)
def wheel(k,x,y,steer=0):
 """The tire has the shape of the one on the F/A-18F: grooves, round shoulders, flat on the deck and bulged above it"""
 M=Matrix.Translation((x,y,.21-SQUASH))@Matrix.Rotation(steer,4,'Z');o=1 if y>0 else -1
 v,F,_,_=TIRE.tire('cart',2.5 if k.near else 3,(0,0,.21-SQUASH),0);g=bmesh.new();q=[g.verts.new((a,b,c-.21+SQUASH)) for a,b,c in v]
 for f in F:g.faces.new([q[i] for i in f])
 k.put(g,'rubber',M)
 k.lathe('white',[(-.048,.138),(-.044,.125),(-.012,.112),(-.006,.050),(.006,.050),(.012,.112),(.044,.125),(.048,.138)],(0,0,0),(0,1,0),24,M,False)
 k.lathe('white',[(-.02,.056),(-.02,.052),(.052,.044),(.060,.030),(.060,0)],(0,0,0),(0,o,0),14,M)
 if k.near:
  for i in range(5):
   a=2*math.pi*i/5;k.lathe('steel',[(0,.008),(.018,.008)],(.078*math.cos(a),0,.078*math.sin(a)),(0,o,0),6,M)
def cart(k):
 """MHU-191/M munitions transporter. Shape from Navy photos and a manual figure. No published size was found:
 wheelbase, track and wheels are measured against a bomb in photo 1139495, so give them 10 percent"""
 k.T=None;XA=.78;Y=.40;Z=.31;A=math.radians(9);box=k.box;k.box=lambda *a,bev=.007:box(*a,bev=bev)
 for s in(-1,1):
  k.tube('white',(-XA-.10,s*.17,Z),(XA+.10,s*.17,Z),.030,12)
  k.box('white',(-.66,.66),(s*.27-.022,s*.27+.022),(Z-.005,Z+.062))                               # drilled rails
  if k.near:
   for i in range(15):
    for f in(-1,1):k.lathe('black',[(0,.0095),(.0012,.0095)],(-.60+i*.0857,s*.27+f*.0215,Z+.029),(0,f,0),8)
   for i in range(15):k.lathe('black',[(0,.0095),(.0012,.0095)],(-.60+i*.0857,s*.27,Z+.0615),(0,0,1),8)
 for x in(-XA-.10,-.62,0,.62,XA+.10):k.tube('white',(x,-.27 if abs(x)<.7 else -.17,Z),(x,.27 if abs(x)<.7 else .17,Z),.024,10)
 # rear axle, fixed. Front axle on a turntable, turned a little like the parked ones in the photo
 k.box('white',(-XA-.035,-XA+.035),(-Y+.055,Y-.055),(.185,.245));k.box('white',(-XA-.05,-XA+.05),(-.21,.21),(.24,Z))
 F=Matrix.Translation((XA,0,0))@Matrix.Rotation(A,4,'Z')
 k.box('white',(-.035,.035),(-Y+.055,Y-.055),(.185,.245),F);k.lathe('steel',[(0,.13),(.028,.13)],(XA,0,.245),(0,0,1),18);k.box('white',(XA-.10,XA+.10),(-.20,.20),(.272,Z))
 for s in(-1,1):
  wheel(k,-XA,s*Y);q=F@Vector((0,s*Y,0));wheel(k,q.x,q.y,A)
 # draw bar: two drilled sections that slide into each other, a cross handle, resting on the deck
 D=F@Matrix.Translation((.05,0,.215))@Matrix.Rotation(math.radians(5.6),4,'Y')
 for s in(-1,1):k.box('white',(-.02,.16),(s*.045-.008,s*.045+.008),(-.03,.03),D)
 k.box('white',(.06,1.02),(-.032,.032),(-.024,.024),D);k.box('white',(1.0,1.78),(-.024,.024),(-.017,.017),D)
 if k.near:
  for i in range(16):
   x=.24+i*.095;t=.0245 if x<1.01 else .0175
   for f in(-1,1):k.lathe('black',[(0,.009),(.0012,.009)],(x,0,f*(t-.001)),(0,0,f),8,D)
 k.tube('white',(1.78,-.17,0),(1.78,.17,0),.016,10,D)
 for s in(-1,1):k.tube('black',(1.78,s*.09,0),(1.78,s*.175,0),.020,10,D)
 # brake lever, cable, tie-down rings, push bar at the rear
 k.path('white',[(-XA-.10,-.17,Z),(-XA-.24,-.17,Z+.05),(-XA-.24,.17,Z+.05),(-XA-.10,.17,Z)],.017,8)
 k.path('steel',[(-.42,.32,Z+.02),(-.52,.35,Z+.20)],.010,6);k.tube('orange',(-.505,.346,Z+.17),(-.535,.355,Z+.25),.015,8)
 if k.near:
  k.path('black',[(-.42,.31,Z),(-.60,.25,Z-.06),(-XA,.22,.22)],.006,6);k.path('black',[(.05,-.02,Z-.05),(-.3,.05,Z-.08),(-XA,.0,.25)],.006,6)
  for x in(-.72,.72):
   for s in(-1,1):k.path('steel',[(x,s*.20,Z-.03),(x+.03,s*.24,Z-.06),(x+.06,s*.20,Z-.03)],.006,6)
def cradle(k,pair):
 """Aero 58A type skid adapter: a cross beam with padded arms. pair: for two bombs side by side"""
 k.T=None;Z=.372
 for x in(-.36,.36):
  k.box('white',(x-.045,x+.045),(-.44,.44),(Z,Z+.045));
  for s in(-1,1):
   k.box('steel',(x-.055,x+.055),(s*.27-.03,s*.27+.03),(Z-.004,Z+.052))
   if pair:c,a=(.36,-58);o=s*.40
   else:c,a=(.2,-45);o=s*.21
   M=Matrix.Translation((x,o,Z+.045))@Matrix.Rotation(math.radians(s*(90+a)),4,'X')
   k.box('white',(-.032,.032),(-.018,.018),(-.01,.185),M);k.box('pad',(-.050,.050),(-s*.018-.014,-s*.018+.014),(.045,.180),M)
   k.tube('white',(x,o-s*.10 if not pair else o-s*.10,Z+.04),(x,o+s*.012,Z+.13),.010,8)
  if pair:
   k.slab('white',[(-.07,Z+.045),(.07,Z+.045),(.022,Z+.135),(-.022,Z+.135)],.064,Matrix.Translation((x,0,0))@Matrix(((0,0,1,0),(1,0,0,0),(0,1,0,0),(0,0,0,1))))
   for s in(-1,1):k.box('pad',(x-.05,x+.05),(-.008,.008),(-.052,.052),Matrix.Translation((0,s*.055,Z+.098))@Matrix.Rotation(math.radians(s*28),4,'X'))
def holdback(k):
 """Repeatable release holdback bar. Orange body and steel ends from photos 9485200 and a hook-up on USS John C. Stennis. Length estimated"""
 k.T=None
 k.box('steel',(-.02,.10),(-.045,.045),(-.022,.022));k.tube('steel',(.03,-.075,0),(.03,.075,0),.018,12)            # deck end
 k.lathe('steel',[(.08,.030),(.12,.026),(.16,.0225),(.90,.0225),(.93,.030),(.96,.030)],(0,0,0),(1,0,0),16)
 k.lathe('orange',[(.96,.034),(.985,.050),(1.03,.056),(1.24,.056),(1.255,.052),(1.265,.052),(1.28,.056),(1.31,.054),(1.33,.044)],(0,0,0),(1,0,0),24)
 k.lathe('yellow',[(1.10,.0566),(1.13,.0566)],(0,0,0),(1,0,0),24,None,False);k.lathe('black',[(1.13,.0566),(1.15,.0566)],(0,0,0),(1,0,0),24,None,False)
 k.lathe('steel',[(1.33,.040),(1.36,.036),(1.40,.024),(1.44,.022)],(0,0,0),(1,0,0),16)
 for s in(-1,1):k.box('steel',(1.42,1.52),(s*.019-.007,s*.019+.007),(-.024,.024))
 k.tube('steel',(1.49,-.040,0),(1.49,.040,0),.011,10)
def strap(k,x,y,z,r):k.lathe('strap',[(0,r+.004),(.045,r+.004)],(x-.0225,y,z),(1,0,0),22,None,False)

bpy.ops.wm.read_factory_settings(use_empty=True)
MAT=bpy.data.materials.new('Stores');MAT.use_nodes=True;nt=MAT.node_tree;b=nt.nodes['Principled BSDF'];vc=nt.nodes.new('ShaderNodeVertexColor');vc.layer_name='Color';nt.links.new(vc.outputs[0],b.inputs['Base Color']);b.inputs['Roughness'].default_value=.6
PARTS=dict(AIM9X=aim9x,AIM120=aim120,GBU12=gbu12,GBU38=gbu38,Cart=cart,Cradle=lambda k:cradle(k,False),CradlePair=lambda k:cradle(k,True),Holdback=holdback,Sway=lambda k:rack(k,.1365,.178),Tank=tank,TankSway=lambda k:rack(k,.38,.381),FitMid=lambda k:fit(k,.0905,.070,.021),FitOuter=lambda k:fit(k,.084,.053,.012),TankStand=stand)
for i,(n,f) in enumerate(PARTS.items()):
 for near in(True,False):
  k=Kit(near);f(k);o=k.object(n if near else n+'_Light')
bpy.ops.wm.save_as_mainfile(filepath=OUT)
bpy.ops.export_scene.gltf(filepath=GLB,export_format='GLB',export_yup=True,export_apply=False,export_vertex_color='ACTIVE',export_texcoords=True,export_tangents=False,export_cameras=False,export_lights=False,export_animations=False,export_materials='EXPORT')
